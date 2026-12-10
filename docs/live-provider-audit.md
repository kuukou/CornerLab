# CornerLab Live 2.0 — auditoria de provedores (etapa 1)

**Data da verificação documental:** 10/12/2026. **Decisão:** nenhum dos serviços auditados está aprovado ou operacionalmente conectado para publicar estatísticas ao vivo no CornerLab. **Não ativar** `/live/status.json` nem alegar acompanhamento de rounds enquanto não houver contrato/termos, dados de evento real, qualidade temporal e mapeamento de identidade verificados. A avaliação foi documental e do código existente; **não** foi um teste de latência durante evento ao vivo.

## Três níveis de cobertura: não confundir

| Nível | Conteúdo | Status no CornerLab |
| --- | --- | --- |
| **Histórico e agenda** | Calendário, cards anunciados, resultados registrados e estatísticas históricas | **Operacional**, a partir do snapshot verificado e espelho UFCStats. Atualização automática em horas/dias, não tempo real. |
| **Andamento do card** | Luta iniciada/finalizada, vencedor, round de término, mudanças na ordem | **Sem feed ativo autorizado**. Varia por provedor, licença e plano. |
| **Telemetria ao vivo** | Relógio de luta, golpes conectados/tentados, quedas, tentativas de finalização **por round** | **Sem feed ativo autorizado**. Apenas documentação da Sportradar detalha cobertura UFC por round e interface Live para este estudo; isso não demonstra disponibilidade contratual para o projeto. |

Uma API que retorna HTTP 200, um feed com dados passados ou um campo `LIVE` em enum **não comprova** atualização dentro do combate, redistribuição permitida ou disponibilidade consistente de golpes/round.

## Matriz de fontes e decisão

| Fonte | Agenda / resultados | Andamento ou livescore | Golpes, quedas e rounds em tempo real | Uso/limites | Veredito |
| --- | --- | --- | --- | --- | --- |
| **CornerLab: Wikipédia + confirmações + espelho UFCStats** | Já operacional | Não garantido | Não | Rotina atual sem novas credenciais; o espelho pode atrasar dias | **Manter para histórico e cards; nunca exibir como Live** |
| **ESPN, endpoint interno não documentado** | Endpoint relatado publicamente | Não verificado em luta real | Não verificado | Não há API pública de desenvolvimento/redistribuição autorizada para esta aplicação. Termos Disney restringem acesso/extração automatizada | **Não integrar / não automatizar** |
| **TheSportsDB v1 gratuita** | API de agenda/resultados documentada | Livescore descrito como parte da oferta premium/v2; cobertura UFC não comprovada na gratuita | Não comprovado | Gratuita com limitações; confirmar direitos de republicação antes de uso | **Alternativa a validar para cards/resultados; não para rounds Live** |
| **API-Sports MMA** | API MMA documentada | Estados de lutas incluem `LIVE`; latência UFC não medida | Não comprovado | Plano gratuito **100 requisições/dia**, exige conta/chave; termos e repasse precisam ser revisados | **Melhor candidato de custo zero para teste controlado de status/resultados após autorização** |
| **SportsAPI MMA** | UFC consta do catálogo | `/v2/livescores?sport=mma` anunciado | Não comprovado | Gratuidade anunciada como **trial de 3 dias** (500 req/dia); não serve como origem gratuita permanente | **Descartar para operação contínua grátis** |
| **Sportradar MMA** | Cobertura UFC documentada | Live summaries e resultados documentados | **Round-by-round e totals documentados para eventos principais** | API licenciada, contrato e credenciais necessários; alcance por luta e latência a conferir | **Referência para verdadeiro Live; dependerá de contrato/uso autorizado** |

### Fontes primárias consultadas

- [Disney Terms of Use (2024, seção 2.B.x)](https://disneytermsofuse.com/english/) — restrições a coleta automatizada.
- [API-Sports MMA — plano gratuito, 100 requisições/dia](https://api-sports.io/sports/mma) e [documentação MMA](https://api-sports.io/documentation/mma/v1), [termos](https://api-sports.io/terms).
- [TheSportsDB — documentação oficial](https://www.thesportsdb.com/docs/api), seção *Free vs Premium*, `v2 Livescores`, horários/resultados.
- [SportsAPI MMA — cobertura e limites](https://sportsapi.app/sports/mma).
- [Sportradar MMA — cobertura](https://developer.sportradar.com/mma/reference/mma-overview) e [Live Summaries](https://developer.sportradar.com/mma/reference/mma-live-summaries), incluindo atributos `sport_event_status`, `totals` e `periods`.
- [CornerLab — fontes e operações atuais](data-sources.md), [operações](operations.md).

Dados de terceiros, limites e termos podem mudar. O catálogo em [`data/live/provider-audit.json`](../data/live/provider-audit.json) separa **documentado**, **não verificado** e **rejeitado** para evitar transformar suposições em recursos do site.

## Por que o plano grátis não resolve sozinho?

O contrato Live atual no navegador faz polling de **15 segundos** quando ativado. Só isso equivale a **240 leituras por hora**, **1.200 em cinco horas** para um único feed, excluídos autenticação, testes, falhas, dados de cards e outros consumidores. Um limite de **100 requisições por dia** não sustenta esse ritmo; além disso não há confirmação de golpes/round por esse provedor. Ao integrar uma API contratada, o coletor deve ser **centralizado no backend** e publicar um snapshot verificado a todos os clientes — nunca chamar a origem uma vez por visitante.

O calendário atual não dá horário real por luta e não deve disparar estado `in_progress` só por previsão de horário. GitHub Actions pode atrasar; crons a cada 30 minutos são diagnósticos, **não transporte para golpes por segundo**.

## Alteração preventiva nesta etapa

O workflow `Live source automatic readiness` **não consulta mais o endpoint não documentado da ESPN**. Ele lê apenas o calendário público do próprio CornerLab e a matriz de provedores versionada, apresentando o resultado no Actions Summary. Nenhum JSON de fornecedor é gravado ou republicado e o feed de produção permanece `disabled`.

O gate em [`scripts/live_source_policy.py`](../scripts/live_source_policy.py), com testes no CI, exige permissão explícita de republicação e capacidade documentada antes de permitir que o catálogo marque um provedor como elegível para Live; provedores restritos não podem ser sondados por cron. **Mesmo uma marcação futura não ativa automaticamente o site:** exige implantação operacional específica e segura.

## Condições obrigatórias para o passo 2

1. **Permissão e custo:** plano/termos confirmando consumo automatizado, redistribuição pública e limites de acesso. Credencial (se houver) exclusiva de backend, armazenada em secrets, com orçamento de requisições.
2. **Cobertura medida num evento real:** amostras com horários do provedor e captura, eventos/confrontos identificáveis, porcentagem de lutas cobertas, latência e frequência observada, incluindo variações após cada round. Dados devem ser coletados apenas quando o contrato permitir.
3. **Correspondência de identidades:** mapeamento preciso de ID do evento e de **ambos** os lutadores, trocas/cancelamentos, sem inferência por nome ambíguo.
4. **Integridade de rounds:** não confundir totais da luta com valores de um round. Validar monotonicidade dos totais, golpes conectados ≤ tentados, resultados finais confirmados, revisão/rollback e proteção contra replay.
5. **Degradação segura:** TTL ≤ 90s para observação Live, timestamps reais, histórico separado, suporte a stale/indisponível, sem UI indicando ao vivo quando a fonte cair.
6. **Arquitetura:** coletor backend com rate limits/backoff, cache, snapshots assinados/verificados por mesmo domínio, monitoramento e sem API key no browser.

**Próxima opção prática:** avaliar a conta gratuita da API-Sports em uma janela de evento com **credencial providenciada pelo usuário**, somente após revisar termos de uso e redistribuição, focando primeiro no **status dos confrontos**. Para **estatísticas de rounds em tempo real**, solicitar acesso de avaliação/licença à Sportradar ou fornecedor equivalente. Não habilitar a UI Live antes dessas validações.
