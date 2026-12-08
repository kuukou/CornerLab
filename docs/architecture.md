# Arquitetura

## Objetivos que guiam as decisões

Na ordem de prioridade do projeto: excelência visual, segurança, confiabilidade, performance, inteligência, autonomia e custo zero de infraestrutura. Quando dois objetivos conflitam, vence o de cima — exceto segurança, que nunca é trocada por design.

## Visão geral

```
                       ┌──────────────────────── GitHub ────────────────────────┐
                       │                                                        │
  UFCStats (HTTP) ◄────┤  data-refresh.yml                                      │
  host na allowlist    │   ├─ job collect   (contents: read, acessa internet)   │
                       │   │    SafeClient → parsers → pydantic → métricas      │
                       │   │    → guardas vs. snapshot anterior → staging        │
                       │   │    → artefato `snapshot` (sha256 por arquivo)      │
                       │   └─ job publish   (contents: write, sem internet)     │
                       │        verifica integridade → commit no branch `data`  │
                       │                                                        │
                       │  deploy.yml  (environment: production)                 │
                       │   checkout main + snapshot do branch `data`            │
                       │   → verify --forbid-fixture → vite build → wrangler    │
                       └───────────────────────────┬────────────────────────────┘
                                                   ▼
                                     Cloudflare Pages (estático)
                                     _headers: CSP, HSTS, nosniff…
                                     /data/*.json somente leitura
```

### Por que estático na fase 1

- **Superfície de ataque mínima**: não há API de escrita, sessão, login ou banco acessível pelo navegador. Um visitante não tem como alterar conteúdo oficial porque não existe caminho de escrita a partir da web.
- **Custo**: Cloudflare Pages e GitHub Actions cobrem o volume esperado no plano gratuito.
- **Performance**: JSON pré-calculado servido por CDN; nenhuma consulta custosa em tempo de requisição.
- **Rastreabilidade**: cada snapshot é um commit no branch `data`. Restaurar uma versão é um `git checkout`.

O Supabase entra como camada de persistência histórica e reprocessamento (fase 3), já com RLS e testes prontos em `supabase/`. O frontend continua consumindo visões somente leitura ou snapshots — nunca tabelas internas. Ver [ADR 0002](adr/0002-static-snapshots.md).

## Módulos

| Módulo | Onde | Responsabilidade |
| --- | --- | --- |
| Interface pública | `apps/web/src/pages`, `components` | Telas, navegação, interações |
| Design system | `apps/web/src/design-system`, `components/ui` | Tokens, tipografia, componentes base |
| Camada de dados (web) | `apps/web/src/data` | Fetch, validação zod, cache |
| Coletores | `pipeline/cornerlab_pipeline/http.py`, `sources/` | Acesso seguro à fonte e parsing estático |
| Validação | `models.py`, `publish.py` | Contrato, validação cruzada, guardas, quarentena |
| Motor analítico | `metrics.py`, `apps/web/src/lib/metrics.ts` | Indicadores descritivos documentados |
| Modelos preditivos | — (fase 5) | Só após critérios de [methodology.md](methodology.md) |
| Administração | Painéis do GitHub / Cloudflare / Supabase | Sem painel próprio na fase 1 ([ADR 0003](adr/0003-no-admin-panel-yet.md)) |
| Testes | `apps/web/src/**/*.test.ts`, `pipeline/tests`, `supabase/tests` | Unidade, contrato, segurança |
| Infraestrutura | `.github/workflows`, `apps/web/public/_headers` | CI/CD, cabeçalhos, agendamentos |

## Contrato de dados

O pipeline publica:

```
published/
  manifest.json          versão do contrato, contagens, sha256 de cada arquivo, quarentena, is_fixture
  events.json            eventos (futuros e concluídos) com as lutas
  fighters/index.json    resumo de todos os lutadores (diretório, busca, prévias)
  fighters/<id>.json     perfil completo: medidas, carreira, histórico, derivados, proveniência
```

O mesmo contrato existe em `pipeline/cornerlab_pipeline/models.py` (pydantic, `extra="forbid"`) e `apps/web/src/data/schema.ts` (zod). Um teste no frontend valida os fixtures gerados pelo pipeline contra o schema da web, então qualquer divergência quebra o CI.

## Fluxo de dados

1. **Coleta** — lista de eventos futuros + N concluídos recentes; para cada evento, o card; para cada lutador do card, o perfil completo. Requisições com intervalo mínimo de 1,5 s.
2. **Validação** — cada página passa por parser estrito. Estrutura inesperada gera `ParseError` e o item vai para a quarentena, sem dado parcial.
3. **Normalização** — unidades métricas, frações em [0, 1], datas ISO, `None` para ausência. Estreantes têm médias convertidas para `None`.
4. **Staging** — `run.jsonl` com cada decisão (e HTML bruto com `--save-raw`) para auditoria.
5. **Publicação** — validação cruzada (referências, duplicidades), guardas contra o snapshot anterior (queda de volume bloqueia; regressão de cartel mantém a versão anterior), escrita atômica e manifest com hashes.

## Atualizações durante eventos — arquitetura proposta (PR #22)

**Estado atual, confirmado:** o pipeline do CornerLab publica dados estáticos via GitHub Actions duas vezes por dia. Isso **não é atualização de luta em tempo real**, mesmo que o navegador faça polling contínuo. A integração histórica UFCStats por CSV também não garante publicação durante o combate.

Para implementar o modo live verdadeiro, o plano é criar um **ingestor separado do histórico** que receba um feed contratado de eventos, com autenticação **somente no servidor**, e publique snapshots efêmeros e pequenos de eventos ativos. Provedores que documentam essa capacidade incluem Sportradar MMA/UFC (live summaries e streaming) e UFCalendar Live API (Pro+ com WebSocket). É necessário confirmar permissão/licenciamento, custo, qualidade e cobertura reais do plano utilizado antes de consumir ou redistribuir o feed; a documentação pública não confere autorização automática.

Contrato pretendido: `event_id`, `bout_id`, `fighter_ids` verificados, `provider`, `updated_at`, `received_at`, `status` (pregame/round/break/final), `official`, `round`, `clock`, contadores dos dois corners com `null` para ausência, e versão monotônica. As IDs do provedor precisam ser reconciliadas explicitamente com as IDs oficiais do CornerLab. Um mapeamento ambíguo **não atualiza o card**.

Comportamento seguro da UI: somente mostra selo **AO VIVO** quando há evento ativo, dado recente dentro de TTL comprovado e indicador `official` apropriado; caso contrário, mostrar `Aguardando fonte`, `Atualização atrasada` ou `Resultado não oficial`. Reconexão com limites, não usar chave da API no navegador, rate limits, corte automático fora da janela de evento e rollback para o snapshot estático conhecido. A informação oficial de resultado publicada posteriormente consolida o histórico, sem sobrescrever o dado já assinado com um número não oficial.

**Não ativar ou simular esse modo sem uma fonte operacional verificada.** Os feeds documentados podem exigir plano pago ou acordo de uso. A implementação pode ser configurada para desabilitado por padrão até a conexão autorizada.

### PR #22 — interface live segura e desligada por padrão

O frontend agora possui contratos Zod (`apps/web/src/data/liveSchema.ts`), verificação de correspondência exata com os bouts e corners do snapshot oficial (`apps/web/src/lib/liveGuards.ts`), leitura HTTPS somente do mesmo domínio (`liveApi.ts`), polling limitado a **15 segundos** exclusivamente quando um feed ativo for anunciado (`useLiveEvent.ts`) e exposição opcional nos cards futuros.

O arquivo publicado `/live/status.json` declara **`mode: "disabled"`** por padrão; nesse modo o navegador lê somente o status e não consulta dados de lutas ao vivo nem agenda polling. Não existem credenciais embutidas, worker, endpoint de escrita ou integração com provedor pagos nesta etapa.

Contrato de ativação futura: um **serviço server-side autenticado, com licença de redistribuição**, deverá publicar `/live/status.json` com `mode: "active"` e observações `/live/events/<event_id>.json` com contadores oficiais, eventos e lutadores mapeados a IDs CornerLab exatos, timestamp de observação/recepção, sequência e status. O frontend rejeita update de outra luta, corners trocados, resultados já consolidados, fonte divergente e dados com idade maior que **90 segundos**. Se o fetch falhar, se a sequência regredir ou se o feed não declarar `official: true`, os números não são apresentados como live.

O relógio exibido é **um valor da fonte**, jamais cronometrado localmente; a UI não altera o resultado oficial nem sobrescreve `/data/`. Mesmo quando houver feed ativo, a declaração de oficialidade precisará ser verificada contratualmente, não apenas confiada ao campo JSON.

**Próximo passo:** adaptar e testar uma fonte contratada no backend isolado (worker/ingestor), com chave em segredo server-side, publicação atômica, monitoramento, expiração e desativação sem deploy. Não habilitar o status pelo simples fato de a página estar aberta.

## Decisões técnicas

| Decisão | Motivo |
| --- | --- |
| React 19 + TypeScript estrito | Ecossistema maduro, tipagem forte do contrato até a UI |
| Vite 8 | Build rápido, code splitting nativo |
| Tailwind 4 com `@theme` | Tokens do design system viram utilitários; impede valores soltos |
| ECharts (core + SVG renderer, lazy) | Gráficos ricos; o chunk só carrega em páginas com gráfico |
| Archivo variável, self-hosted | Eixo de largura dá identidade sem segunda família; sem CDN externo na CSP |
| zod no cliente | Snapshot fora do contrato não chega aos componentes |
| Python + httpx + selectolax + pydantic | Parsing estático rápido, sem execução de JS remoto; validação declarativa |
| Branch `data` em vez de commit em `main` | Separa código de dados; `main` pode ter proteção sem bloquear a automação |

Decisões registradas em [docs/adr](adr).
