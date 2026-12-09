# Fontes gratuitas para CornerLab Live — levantamento inicial

Data: 2026-12-08. Restrição: **R$ 0, sem assinatura ou infraestrutura paga**. Esta investigação não ativa coleta automática, scraping ou republicação.

## Evidência verificada

| Fonte | Evidência técnica | Gratuidade | Permissão e limitação | Decisão |
| --- | --- | --- | --- | --- |
| ESPN (endpoint não documentado) | `https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard` respondeu JSON com calendário UFC e IDs de eventos em consulta pontual | Sem chave e sem cobrança observada na consulta | **Não é API pública suportada/licenciada**; acesso automatizado e republicação não estão autorizados por termos específicos verificados. Status durante luta e golpes por round **não testados** | Pesquisa apenas; **não conectar polling** |
| UFCalendar Free | API REST documentada para cards, históricos e resultados | Free: **100 chamadas/mês** para contas novas, sem cartão | Termos permitem exibir fatos no próprio produto, mas fonte é não oficial; **live e WebSocket exigem Pro/Business** | Pode complementar histórico, **não serve para live grátis** |
| CornerLab / UFC Stats | Pipeline histórico existente com snapshot assinado | Sem nova despesa | Dados consolidados; não afirmar atualização golpe a golpe | **Manter como base de verdade histórica** |

### Fontes públicas consultadas

- ESPN: endpoint https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard e documentação **comunitária e não oficial** https://github.com/jlstewart12/Public-ESPN-API-Fork
- UFCalendar: https://www.ufcalendar.com/developers/terms e https://www.ufcalendar.com/blog/live-fight-data-websocket-api
- Documentação interna: `docs/operations.md`, `docs/live-provider-readiness.md`, `apps/web/src/data/liveSchema.ts`.

## O que é fato versus hipótese

- **Confirmado:** a resposta pontual da ESPN contém calendário e identificadores; isso não prova cobertura de relógio ou estatísticas live.
- **Não confirmado:** frequência dos updates, cobertura de preliminares, consistência de IDs, latência, suporte e autorização para incorporação em site público.
- **Negado para o plano grátis:** o feed live UFCalendar retorna `tier_required` para Free/Hobby, segundo o fornecedor.
- **Sem fornecedor elegível comprovado:** manter `apps/web/public/live/status.json` em `mode: disabled` e não publicar métricas como oficiais.

## Critérios para eventual experimento

1. Obter permissão de coleta/republicação ou identificar uma fonte com licença clara; uma URL acessível sem autenticação **não é** autorização de uso.
2. Com permissão, fazer **uma única consulta controlada**, sem execução periódica, registrar amostra anonimizada e avaliar estrutura de evento, luta, atletas, status, timestamps e ausência de campos.
3. Só considerar polling quando limites de uso e termos permitirem; respeitar `429`, `Retry-After`, timeout, cache e possibilidade de suspensão imediata; não contornar bloqueios.
4. Validar os IDs contra o histórico CornerLab **sem aproximação por nome** e sem mutar dados existentes.
5. Especificar UI com estado `fonte indisponível` e rotulagem correta de dados não oficiais antes de qualquer integração.
6. Exigir regressão completa de CI, segurança, snapshots e monitor pós-merge. Nenhuma ativação automática.

## Próxima decisão

Priorizar contato/termos de utilização da ESPN ou buscar outra fonte *realmente* aberta com licença explícita. Se não houver autorização ou métricas suficientemente detalhadas, continuar oferecendo cards, análises pré-luta e resultados verificados sem simular uma experiência ao vivo.

Nenhuma API paga é necessária para manter o CornerLab atual funcionando.
