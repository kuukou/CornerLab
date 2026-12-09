# CornerLab Live — integração de provedor (PR #23: critérios de prontidão)

> Estado em 2026-12-08: **nenhum feed contratado, validado ou conectado**. Este documento não autoriza a ativação. A produção deve continuar com `/live/status.json` em `mode: "disabled"`.

## Restrição do projeto: custo zero (decisão de 2026-12-08)

O CornerLab é um projeto pessoal de entusiasta. **Não contratar APIs, não exigir cartão, não criar infraestrutura recorrente paga e não ativar testes gratuitos que passem a cobrar.** A documentação abaixo descreve a arquitetura *somente* para uma fonte futura comprovadamente gratuita e com uso permitido; não é recomendação de compra. Se não houver fonte elegível, manter a funcionalidade live desativada. Veja [levantamento de fontes gratuitas](live-free-sources.md).

## O que já existe e o que falta

A PR #22 introduziu um leitor frontend *somente leitura* de `/live/status.json` e `/live/events/{event_id}.json`, contrato Zod estrito, proteção de identidade e expiração, e atualização de 15 segundos apenas no modo ativo. Histórico publicado e seus hashes continuam independentes. Ainda **não existe** ingestor server-side, autenticação de origem, contrato comercial ou autorização de redistribuição de dados ao vivo.

### Responsabilidades e fronteiras de segurança

1. **Fornecedor autorizado:** disponibiliza observações documentadas, identificáveis, com termos permitindo explicitamente exibição pública, cache e redistribuição do conjunto específico de campos. Acesso a dados históricos **não** implica direitos de live.
2. **Ingestor server-side (futuro):** mantém credenciais em segredo gerenciado; valida payload, assinatura/autenticidade quando disponível, IDs e timestamps; aplica controle de taxa, orçamento, retries limitados e circuito de falha. Nunca envia tokens ao repositório, build ou navegador.
3. **Mapeamento determinístico (futuro):** tabela versionada e auditável liga os IDs do provedor aos IDs CornerLab de 16 hex; requer pareamento inequívoco de evento, luta e ambos os atletas. Nome aproximado não é identidade. Trocas de última hora exigem reconciliação explícita.
4. **Publicador restrito (futuro):** publica **apenas** JSON de observação aprovado em rotas same-origin `/live/*`, `Cache-Control: no-store`; limita tamanho e taxa; grava `received_at`, sequência monotônica por evento, proveniência e estado de licença. Não possui permissão de escrita em `/data/*`, banco histórico ou manifest assinado.
5. **Frontend existente:** rejeita payload inválido ou com identidade incoerente, exibe dados apenas frescos e oficiais; se a conexão falhar, mostra indisponibilidade sem transformar ausência em zero e sem modificar resultado consolidado.

Arquitetura desejada:

```text
API autorizada --TLS/autenticação--> coletor server-side --validar/reconciliar-->
  publicação restrita /live/{status,events/*}.json --same-origin--> navegador
  (segredos privados)                           (sem escrita em /data/*)
```

## Critérios eliminatórios para qualquer provedor

| Gate | Evidência exigida | Resultado sem evidência |
| --- | --- | --- |
| Direitos | Contrato/termos permitem publicação pública dos campos exatos por uma aplicação independente, com atribuição e retenção permitidas | Rejeitar |
| Cobertura | Cards, preliminares, cancelamentos, substituições e identificadores testados em eventos reais | Não ativar |
| Granularidade | Definição por round e por luta, contadores, clock, status e oficialidade claramente documentados | Mostrar somente métricas comprovadas |
| Latência | Medição real de atraso e limites do SLA; detectar >90 s de antiguidade e não exibir como live | Indisponível |
| Integridade | Identidade dos dois atletas, sequência, timestamps em UTC/offset, comportamento de replay e correções documentados | Rejeitar |
| Segurança | Autenticação server-side, rate limits, quotas, revogação e isolamento de ambientes | Rejeitar |
| Custo | Preço, limites, overages e mecanismo de desligamento por orçamento documentados | Rejeitar |
| Operação | Uptime, termos de suporte, interrupções, atribuição e incidentes testáveis | Não ativar |

**Nenhum fornecedor foi aprovado ou comparado por preço nesta PR.** Exigir documentação oficial e proposta de licença antes de criar integração; não confundir web scraping, widgets de placar, endpoints internos ou feeds de betting com permissão de republicação.

## Contrato existente e exigências do adaptador

Fonte de verdade do esquema: `apps/web/src/data/liveSchema.ts` e guardas em `apps/web/src/lib/liveGuards.ts`. Não duplicar o esquema em arquivos paralelos sem teste de compatibilidade.

- `/live/status.json` inicia com `{"schema_version":1,"mode":"disabled","provider":null,"updated_at":null}`.
- Em modo ativo, `provider` é um identificador público não secreto e `updated_at` tem offset válido.
- `events/{event_id}.json`: `schema_version: 1`, `event_id` de 16 hex, `provider`, `sequence` inteiro positivo crescente, `observed_at`, `received_at`, `official`, `bouts`.
- Cada luta: `bout_id` de 16 hex, `a.fighter_id` e `b.fighter_id` distintos, `status` entre `scheduled|round|break|final`, `round`, `clock`, `result` e contadores opcionais em forma de **null**, nunca zeros presumidos.
- Preservar semântica: golpes significativos, quedas, knockdowns e tentativas de finalização só são publicados quando a metodologia do provedor corresponde ao campo. Cronômetro é observação do provedor, nunca interpolação local.
- Não escrever resultado **histórico** a partir de observação live; encerramento confirmado deve seguir o pipeline assinado e a fonte histórica existente.

## Plano de testes antes da primeira ativação

1. Usar fixtures **offline e claramente sintéticas**, sem publicá-las em produção; testar credenciais ausentes, licença suspensa, timeout, 429, 500, payload excessivo, content-type inesperado, JSON corrompido e relógio divergente.
2. Reproduzir eventos gravados **com direitos de uso**: golpes nulos, correções de contadores, mudança de esquina, substituição, mesma luta duplicada, luta cancelada, interrupção, finalização e decisão.
3. Testar replay e ordem invertida de sequência; timestamp futuro e >90 s; evento ou lutador de outro card; `official=false`; divergência entre provider do status e do evento.
4. Com a origem indisponível, confirmar fallback de UI e **ausência total de alteração** em `/data/manifest.json`, hashes, perfis e resultados assinados.
5. Testar staging isolado: limites de requisições, custo, CSP, `no-store`, não exposição de chaves em logs, bundles, artefatos, URLs e respostas HTTP.
6. Validar desktop e mobile durante um evento real autorizado, coletar evidências de latência e consistência sem depender de previsão de placar.
7. Criar monitor específico para disponibilidade/staleness de live, separado do monitor de snapshots; alertar sem transformar falha da fonte em falha do histórico.

## Procedimento de ativação (exige aprovação operacional)

- [ ] Provedor e licença aprovados; atribuição/legal revisados.
- [ ] Adaptador isolado implementado e revisado; credenciais privadas com rotação.
- [ ] Mapeamento exato de IDs e substituições auditado.
- [ ] Testes offline, regressão, segurança e ensaio com feed real verdes.
- [ ] Limites de custo, circuito de falha, observabilidade e resposta a incidentes prontos.
- [ ] Rollback testado: desligar o ingestor e retornar `/live/status.json` a `disabled` sem tocar `/data/*`.
- [ ] Aprovação explícita para ligar modo ativo somente depois de deploy e verificação da origem.

**Kill switch:** `mode: "disabled"` deve interromper consultas aos eventos no frontend; em emergência, também bloquear a publicação na origem. Nunca manter um `status.json` ativo se o ingestor não estiver saudável.

## Próxima implementação condicionada

Somente quando um provedor passar os gates, criar PR separada para coletor/adapter, mapeamento, testes e monitor. A PR #23 documenta a arquitetura e os controles, mas **não afirma que o CornerLab acompanha golpes em tempo real hoje**.
