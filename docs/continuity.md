# CornerLab — registro de continuidade entre conversas

**Última conferência: 12/12/2026.** Registro criado para impedir perda de contexto quando uma conversa atinge o limite ou começa outra. Leia este documento antes de executar qualquer tarefa e **confirme fatos mutáveis com o GitHub/Actions**. Nunca use este documento como prova de que uma API está disponível neste instante.

## Projeto e acordos de execução

- Repositório: [kuukou/CornerLab](https://github.com/kuukou/CornerLab).
- Site publicado: [cornerlab-9op.pages.dev](https://cornerlab-9op.pages.dev/).
- Objetivo: plataforma UFC/MMA de histórico, eventos, luta em destaque, comparações e experiência de noite de luta, com interface fluida, limpa, interativa, acessível e responsiva (mobile/tablet/desktop; claro/escuro).
- Preferência do responsável: execução técnica autônoma; **não pedir novamente autorizações ou configurações já dadas**; auditar, implementar, corrigir falhas, executar testes e **só fazer merge quando TODOS os checks necessários estiverem verdes**. Informar o que foi confirmado e o que não foi.
- Preservar todas as funcionalidades já entregues, credenciais e dados; não inventar números ou status em tempo real; não expor segredo algum.
- Um erro antigo num workflow ou PR já substituído não significa defeito atual. Avaliar estado atual e evitar reverter PRs aprovados.

## Entregas existentes — não começar do zero

- Eventos, calendário e cards, resultados publicados, perfis e fotos de lutadores, favoritos/conta, busca, Fight IQ, simulador **experimental e não calibrado como probabilidade**, Data Lab, evolução de lutadores, análises por confronto e componentes de navegação.
- **CornerLab Live 3.0:** PR [#101](https://github.com/kuukou/CornerLab/pull/101), merge em `27827bad9c067a37ccc1e8f841739d9c73b2ee99` em 12/12/2026. Navegação mobile compacta, confronto por URL, botão para seguir a luta verificada, progresso por resultados **do snapshot publicado**, revalidação do card a cada 3 minutos perto da data do evento e verificação de identidade/freshness do feed. **11/11 checks antes e após o merge passaram**, incluindo visual em cinco larguras × dois temas, CI, segurança e monitor de produção.
- PR [#98](https://github.com/kuukou/CornerLab/pull/98): corrigiu botão Detalhes e destaque de análise Fight IQ na home; integrado após testes. PR [#100](https://github.com/kuukou/CornerLab/pull/100): substituiu PR #8 antigo e atualizou Actions; integrado após testes. Estes fatos são históricos, não um pedido de repetição.

## API-Sports MMA — integração já configurada e ensaiada

**NÃO dizer que o usuário não integrou a API.** Foram feitos cadastro, inserção do segredo no GitHub, correções e execuções manuais. Não pedir que a pessoa crie outra chave, volte ao GitHub para cadastrá-la ou repita um teste já comprovado.

- Workflow: [API-Sports MMA private compatibility lab](../.github/workflows/api-sports-mma-lab.yml), endpoint fixo `https://v1.mma.api-sports.io/fights`; autenticação backend pelo segredo `APISPORTS_MMA_KEY` via header `x-apisports-key`.
- [Execução manual de **11/12/2026**, run **48868742871**](https://github.com/kuukou/CornerLab/actions/runs/48868742871): **dois jobs aprovados**, sendo testes offline e **consulta privada opcional**. A etapa de checagem de presença do segredo passou. O modo foi `one_private_request` com data UTC **2026-12-12**. Foram executados 12 testes offline (aprovados). Esse resultado comprova a execução técnica do diagnóstico, **não** cobertura UFC, dados de rounds ou publicação no site. O relatório da chamada privada não aparece integralmente no log consultado; não afirmar número de lutas retornadas sem ler o Summary/artefato autorizado.
- Histórico de correções e limites em [live-provider-audit.md](live-provider-audit.md): em 10/12 houve retorno `errors.plan` para consulta na data de 12/12; a janela Free observada então era limitada a 09–11/12. Ajustou-se o cabeçalho para enviar apenas `x-apisports-key`, removendo `User-Agent` e `Accept` adicionais. Essa janela varia; não afirmar que o limite de 10/12 persiste para sempre.
- O modo privado **não publica payloads da API**, não habilita ingestão contínua e não grava `/live/*`. O secret não deve ser lido ou exposto. Repetir chamadas só com necessidade técnica, respeito ao orçamento e às autorizações específicas do diagnóstico; nada de chamadas automáticas sem permissão.
- **Distinção essencial:** API-Sports **configurada e testada** ≠ API-Sports **já alimentando telemetria pública**. A rota estática `apps/web/public/live/status.json` tem `mode: "disabled"`. O gateway Cloudflare Pages Functions em `apps/web/functions/api/live/` existe, mas requer fornecedor/adapter autorizado e configuração compatível; não consome diretamente a API-Sports do laboratório. A descoberta frontend a cada 60s e polling a cada 15s só operam como Live quando o gateway apresenta origem válida; TTL de 90s.
- **Bloqueio real para publicar dados do fornecedor:** verificar direitos de exibição pública/redistribuição e plano, compatibilidade do formato, mapeamento exato de evento/luta/ambos atletas, cobertura efetiva e latência em evento real. Os termos da API-Sports foram documentados como **não concedendo automaticamente direitos de publicação de conteúdo UFC**. Não ligar o feed em produção por conta de uma consulta diagnóstica bem-sucedida.
- O workflow [Live source automatic readiness](../.github/workflows/live-auto-readiness.yml) consulta o calendário e auditoria de fontes sem chamar API-Sports; sua conclusão verde **não comprova** obtenção de dados esportivos live.

## Em andamento — ponte de status API-Sports (12/12/2026)

- Foi identificado o bloqueio concreto entre o **segredo GitHub Actions** do laboratório privado e o **backend Cloudflare Pages**; nenhuma transferência automática existe. Isso **não significa que seja necessário recadastrar a chave**. O teste privado de 11/12 permanece válido e não foi repetido.
- [Guia da ponte para produção](api-sports-production-bridge.md) e o módulo `apps/web/api-sports-bridge.js` introduzem adaptação **offline** conservadora de `LIVE` → `in_progress`, sem fabricar round/relógio, com identidades explícitas e exigência de direitos/atualização do provedor. O contrato e os componentes do Live 3.0 passam a compreender `in_progress` sem alterar resultados históricos.
- **Sem ativação pública nesta etapa**: direitos de publicação dos dados UFC, cobertura real, IDs específicos, proveniência de timestamps e coletor centralizado com quota global ainda não comprovados. Nunca apresentar testes offline como conexão da API em produção.
- Antes de iniciar trabalho futuro, conferir se a PR correspondente foi integrada e se os checks passaram, pois o registro é atualizado no branch da própria PR.

## Ensaio de configuração da Cloudflare — 12/12/2026

- **Usuário inseriu** o segredo `APISPORTS_MMA_KEY` no projeto Cloudflare Pages `cornerlab`, ambiente Production; na conferência do painel aparecia tipo `Segredo`, valor `Valor criptografado`. **Não pedir novamente a chave.**
- O suporte API-Sports informou neste chat que o Free oferece **100 requisições por dia**, restringe temporadas a **Y-4 até Y-2** e parâmetros de data a **D-1/D/D+1**; a atualização nominal de estatísticas dos atletas a cada 30 segundos **não comprova feed de rounds UFC no evento atual**; direitos para publicação de UFC precisam ser esclarecidos com os titulares quando aplicável.
- A [nova etapa Cloudflare readiness](api-sports-production-bridge.md) adiciona endpoint **sem requisições externas** que detecta apenas a presença da credencial no backend e indicador discreto na home. A detecção **não valida a chave, não consome cota, não testa cobertura e não ativa dados ao vivo**. Os testes em CI simulam os dois estados, falhas de rede e segredos não expostos. Conferir no GitHub/Actions se a PR foi integrada e o deploy validado, antes de afirmar publicação.
- Um **teste privado automático e pontual** foi acrescentado em `.github/workflows/api-sports-mma-one-time-20261212.yml` para rodar **uma única requisição ao provedor** quando esse arquivo for integrado na `main` em 12/12/2026 UTC. O resultado vai exclusivamente para o Summary do GitHub Actions, com contagens e categorias sanitizadas; sem dados UFC, payloads, credenciais, crons ou publicação. Essa autorização foi expressa no chat para experimentar a mesma API hoje. Em qualquer outro dia, a execução faz **zero chamadas**. Verificar resultado real, nunca presumir sucesso.
- **Defeito encontrado na implantação:** `apps/web/public/_routes.json` tinha apenas `/api/auth/*` na lista de Pages Functions; `/api/live/*` não seria executado pela Cloudflare. Esta PR adiciona a rota Live **preservando Auth**, e teste de regressão verifica ambas. Com `live/status` desativado por política, isso **não liga** feed externo, apenas faz o gateway existente responder no backend.
- O coletor real e o acesso à temporada UFC vigente **continuam pendentes**; não tratar esse indicador de prontidão como ingestão concluída.

## Monitoramento em produção da integração (12/12/2026)

- O PR de monitoramento adiciona dois checks à auditoria pública de produção: `/api/live/provider-readiness` (presença sintática da chave Cloudflare no runtime, **não autenticação real**) e `/api/live/status` (Pages Function realmente atendendo o endpoint, sem Live inventado). Nenhuma dessas leituras faz chamadas à API-Sports e o monitor não recebe a credencial.
- A primeira consulta real isolada disparada via GitHub Actions em **12/12/2026** concluiu com sucesso: [run 49008198472](https://github.com/kuukou/CornerLab/actions/runs/49008198472). Isso comprova uma chamada privada aprovada, **não** cobertura UFC atual. A resposta agregada está no Actions Summary; não inferir quantidades.
- Manter indicadores separados: chave detectada na Cloudflare, consulta privada autenticada via GitHub, feed público de UFC **não ativo**. Checar todos os testes do novo PR antes de alegar monitor implantado.

## Correção de layout da simulação Fight IQ — 12/12/2026

- A expansão embutida de `InlineFightIQ` nas lutas destacadas distorcia a altura **de toda a linha de cards** e apertava os percentuais em colunas estreitas. O problema era compartilhado pelos modos `hero`, `card` e `row`.
- O componente passa a abrir **painel isolado via portal**: diálogo centralizado no desktop, **painel inferior rolável no mobile**; os botões permanecem nos cards, sem expansão interna. Esc, botão de fechar, clique no fundo, foco restaurado e bloqueio de rolagem do fundo; dados são buscados somente ao abrir e preservam os limites do índice experimental.
- Percentuais têm áreas independentes em duas colunas sem texto `VS` sobreposto; grid da home usa 2 colunas em tablets e 3 apenas em desktop largo.
- Testes cobrindo abertura, fechamento, backdrop, Escape, foco, indisponibilidade dos dados e não expansão dos cards. **Verificar PR, checks e produção** antes de informar que o ajuste está publicado.

## Como continuar sem refazer trabalho

1. Ler `AGENTS.md` e este arquivo. Identificar qual parte do roadmap o usuário está retomando.
2. Verificar PRs abertos, `main`, últimos checks e os workflows **específicos** da funcionalidade (não só CI genérico).
3. Consultar implementação existente antes de propor novas integrações; preservar segredo já configurado, conta e testes anteriores.
4. Se precisar da cobertura exata de um teste privado, verificar Job Summary da execução original. **Não inventar número ou resultado e não disparar nova chamada para substituir uma inspeção de log.**
5. Implementar o que estiver efetivamente faltando numa branch isolada; incluir testes de segurança, estados ausentes, mobile e regressão; merge somente com todos os checks concluídos e aprovados. Confirmar deploy/monitor pós-merge quando houver.
6. Atualizar este documento **no mesmo PR** quando o estado do produto ou da integração mudar, anotando data, PR e evidências. Não salvar secrets nem dados pessoais.

## Fontes primárias para consulta rápida

- [Live 3.0 — comportamento](live-3-experience.md)
- [Live autopilot — arquitetura e limites](live-autopilot.md)
- [API-Sports — ensaios e direitos](live-provider-audit.md)
- [API-Sports — roteiro de compatibilidade](../scripts/api_sports_mma_lab.py)
- [Contrato frontend Live](../apps/web/src/data/liveSchema.ts)
- [Client Live](../apps/web/src/data/useLiveEvent.ts)
- [Gateway Live Cloudflare](../apps/web/live-source.js)
- [Metodologia Fight IQ](methodology.md)
- [GitHub Actions — histórico de execuções](https://github.com/kuukou/CornerLab/actions)

## Regra de honestidade

Esta documentação consolida decisões e evidências até **12/12/2026**. Não significa que o assistente tenha acesso integral automático a todas as conversas passadas. **Quando houver lacuna, consultar repositório e registros; não fazer o usuário repetir informações que já constam lá.** Distinguir confirmado, inferido e pendente.

## ESPN UFC 335 — painel complementar em implementação (12/12/2026)

- Relato recebido: o modo AO VIVO não apareceu porque `/api/live/status` continua `disabled` sem provedor licenciado conectado; presença do segredo API-Sports e jobs privados **não são ingestão/publicação de lutas**.
- Branch de correção `feat/espn-ufc335-live-scoreboard-20261212`: fonte ESPN `https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard` consultada **apenas pelo servidor** por Pages Function `/api/live/espn`, minimização de JSON, cache edge 20s, atualização do cliente a cada 30s durante o evento e desativação por `CORNERLAB_ESPN_DISABLED=true`. Sem segredo, sem consumo de API-Sports, sem modificar resultados históricos assinados.
- A faixa superior identifica a fase de combate informada pela ESPN (incluindo entradas no octógono) como **ESPN · informação provisória**, e o Event Night Center oferece trilha do card, status e navegação a confrontos. IDs ESPN e CornerLab **não são iguais**; só vincular navegação por dupla de nomes idênticos e não ambíguos. Não mesclar dados de vencedor/round com a fonte oficial. Sem round/cronômetro ou estatística quando fonte não trouxer.
- **Limites e direitos**: o endpoint ESPN não é API licenciada/documentada para redistribuição; autorização de coleta/republicação não foi comprovada. Este acesso pode ser interrompido, alterado ou proibido pela ESPN. Não declarar feed oficial, não oferecer vídeo, não afirmar telemetria em tempo real garantida ou status licenciados. Reavaliar o uso em produção quanto aos termos/direitos, com kill switch imediato.
- A ESPN descreve o status do evento observado em 12/12 como `STATUS_FIGHTERS_WALKING`/Walkouts em Roque Conceição × Nilson Rojas; não confundir com round já iniciado. Conferir PR, testes de segurança, responsividade, merge e monitor de produção antes de afirmar que a publicação foi concluída.

## Monitoramento do placar complementar ESPN (12/12/2026)

- PR de correção [#107](https://github.com/kuukou/CornerLab/pull/107) aprovado em 11/11 checks, merge squash `399107120d2ff97d8a70660ad73f802e7b178bc0`. **Merge confirmado, deploy e funcionalidade publicada exigem monitor separado**.
- Um novo check no monitor de produção somente consulta `/api/live/espn` quando existir evento futuro na janela do dia (±1 dia). Contrato, timestamps e eventos do mesmo card são verificados; falha temporária da ESPN gera WARN, não é falsamente apresentada como sucesso nem derruba o snapshot histórico. Fora da janela, nenhuma requisição é feita à ESPN.
- Não confundir status de consulta do edge com direitos de exibição ESPN ou timestamp originário do dado ESPN. O relatório de monitor apenas comprova contrato do gateway e retorno recebido, sem garantir que a fonte se atualiza golpe a golpe.

## Recuperação ESPN quando o edge Cloudflare falha (12/12/2026)

- Diagnóstico de produção pós-merge #108: `/api/live/espn` devolveu HTTP 503 na Cloudflare; no mesmo horário a URL pública da ESPN respondeu HTTP 200, 13 confrontos, JSON válido. O parser `fetchEspnScoreboard` passou com o payload real em Node/GitHub Actions. A origem ESPN declarou `Access-Control-Allow-Origin: *` para `Origin: https://cornerlab-9op.pages.dev`.
- Correção atual: tentar primeiro `/api/live/espn` (mesma origem, cache 20 s); se indisponível/fora do contrato/desatualizado, consulta direta **CORS permitida** do navegador ao host fixo `https://site.api.espn.com` com o MESMO sanitizador do backend e validação Zod, somente na janela do evento, polling de 30s. CSP `connect-src` acrescenta exclusivamente esse host.
- Não incluir código de diagnóstico temporário no deploy. O monitor do edge pode informar WARN enquanto o site consegue consultar pelo fallback; esse alerta indica falha do edge, não necessariamente do placar no navegador. Se tanto edge quanto CORS falharem, UI deve mostrar indisponibilidade sem inventar status.
- A disponibilidade técnica e os cabeçalhos CORS **não** comprovam autorização contratual de republicação. Fonte suplementar continua não oficial. Após CI e merge, verificar o bundle Cloudflare e a resposta da fonte CORS; não afirmar que o edge foi consertado se ele continuar HTTP 503.

## CornerLab Live ESPN Mirror + painel rico (12/12/2026) — trilha atual

- Foram executados testes no Chromium real na URL publicada: Cloudflare `/api/live/espn` respondia HTTP 503 e navegador bloqueava acesso direto à ESPN por CORS (`net::ERR_FAILED`), mesmo com o header de CORS aparente em teste de curl. Portanto PRs #107–#109 eram implementações parciais até corrigir o transporte; não afirmar Live operacional com base no merge.
- Recuperação criada em `feat/espn-live-mirror-rich-card-20261212`: workflow `.github/workflows/espn-live-mirror.yml` consulta o placar ESPN via GitHub Actions de leitura, sanitiza usando `apps/web/espn-scoreboard.js`, valida janela do evento e publica **somente** `live/espn.json` no branch `data` (sem reescrever snapshot de lutadores ou resultados oficiais). Sábado/domingo a cada 5 min UTC e ao atualizar workflow/parser na `main`. Primeiro espelho público `data/live/espn.json` já foi gravado com sucesso e contém 13 confrontos UFC 335 em 12/12/2026.
- Frontend usa prioridade: Function same-origin, ESPN direta quando permitida, **espelho estático no GitHub Raw** quando as duas primeiras falham. CSP específica inclui `raw.githubusercontent.com`. Coletas vindas do espelho têm TTL de 15 minutos (não promessa de dados instantâneos); interface indica data da coleta e modalidade `ESPN · espelho periódico`. A fonte não informa necessariamente golpes/estatísticas por round: não inventar.
- Placar enriquecido: nacionalidade/record ESPN quando existem, duração regulamentar 3/5 rounds, fase, round e relógio quando fornecidos, vencedor marcado como provisório, atividades `details.type.text` quando disponíveis (não total de golpes), transmissão da ESPN com aviso de mercado EUA; Event Center e faixa global têm digest compacto, resultados anteriores, próximas lutas e detalhes sob demanda. Não replicar listas gigantes indiscriminadamente.
- Contrato ESPN é não documentado/não homologado para redistribuição; cabeçalhos CORS não significam direitos de reutilização, e fonte pode falhar. Agendamento do GitHub pode sofrer atraso; quando mirror >15min, o site deve indicar indisponibilidade e manter os dados históricos. Verificar PR, CI e smoke test real antes de dizer que a tela funciona.
