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
