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


## Etapa 2 — laboratório privado API-Sports MMA (PR #59, 10/12/2026)

A documentação oficial identifica o host fixo `https://v1.mma.api-sports.io`, o header `x-apisports-key` e os endpoints `GET /fights?date=YYYY-MM-DD` e `GET /fights/results?date=YYYY-MM-DD`. Define os estados `NS`, `IN`, `PF`, `WO`, `LIVE`, `EOR`, `FT`, `CANC`, `PST`. A documentação também apresenta `/fights/statistics/fighters` e anuncia uma **cadência nominal de atualização de 30 segundos**. Isso **não comprova** atualização durante confrontos UFC reais nem qualidade e disponibilidade de estatísticas por round. [Referência da API](https://api-sports.io/documentation/mma/v1).

**Limitação legal determinante:** os [termos atuais da API-Sports](https://api-sports.io/terms) dizem explicitamente que **o fornecedor não concede por si só licença de uso/publicação dos dados esportivos em aplicações** e que os direitos necessários devem ser obtidos junto aos titulares das competições. Permitir criar websites com a API não significa autorização automática de retransmissão de dados do UFC. Por isso o CornerLab não publica esses conteúdos e a avaliação técnica fica separada do app.

### O que foi implementado

- `scripts/api_sports_mma_lab.py`: adaptador de **compatibilidade**, somente leitura, que por padrão analisa fixture sintética em `scripts/fixtures/api_sports_mma_sample.json`. Recusa payloads malformados, status inesperado, IDs duplicados e mais de 200 entradas; nunca adivinha vínculo com um atleta do CornerLab. Seu resumo apresenta **apenas contagens e estados**, sem nomes, IDs, fotos, estatísticas individuais ou dados esportivos.
- `scripts/test_api_sports_mma_lab.py`: testes offline de limites, status desconhecido, ausência de permissões e sigilo da chave.
- `.github/workflows/api-sports-mma-lab.yml`: **workflow somente manual**. O modo padrão é `offline`, sem requisição externa nem segredo. O modo `one_private_request` exige **dois consentimentos explícitos** e o segredo de Actions `APISPORTS_MMA_KEY`. Realiza **no máximo um GET** para host, rota e data fixados; rejeita redirecionamentos e limita a resposta a 1 MB. Não faz retries, não guarda payload bruto e não altera a branch `data`, o site ou o feed `/live/`.
- CI principal executa os testes do adaptador sem credencial. **Nenhuma coleta automatizada em evento está ativada**.

### Executar sem chave (recomendado, já funciona)

```bash
python scripts/api_sports_mma_lab.py
python -m unittest discover -s scripts -p 'test_api_sports_mma_lab.py' -v
```

No GitHub, também é possível abrir **Actions → API-Sports MMA private compatibility lab → Run workflow → mode: offline**.

### Uma consulta privada opcional (somente após revisar os termos)

1. Crie uma conta e obtenha a chave da API MMA no painel oficial da API-Sports. Revise a autorização de uso **para diagnóstico privado** e as condições do plano gratuito, evitando múltiplas contas para contornar cotas.
2. Cadastre-a em **Settings → Secrets and variables → Actions → New repository secret** com o nome **`APISPORTS_MMA_KEY`**. **Nunca** envie a chave por chat, commit, issue, screenshot ou variável `VITE_*`.
3. Execute o workflow manual em `mode: one_private_request`, escolha a **data UTC YYYY-MM-DD** de um evento e marque ambas as confirmações. O relatório do Actions trará apenas o número de registros, estados detectados, inconsistências e cota restante informada pela API. Se a chave estiver ausente, data inválida ou termos não confirmados, **não há consulta**.
4. Antes de considerar qualquer integração pública, confira cobertura UFC durante um evento, identificação de dois atletas, direitos de redistribuição, atrasos e qualidade real dos campos de round. O diagnóstico **não prova nada disso sozinho**.

**Orçamento:** limite grátis anunciado de 100 chamadas/dia, diagnóstico restrito a **uma chamada por execução manual**. Não existe agendamento ou coleta contínua neste PR. Para transporte frequente, o sistema precisaria de um backend centralizado, cache, limites globais e uma licença adequada; agendadores GitHub Actions não são um substituto confiável de streaming.

**Estado de produção:** `apps/web/public/live/status.json` continua exatamente `disabled`. Nenhuma das saídas do laboratório pode ser aplicada automaticamente a essa rota.


### Diagnóstico de falhas sem exposição de dados (ajuste posterior)

Uma consulta privada em 10/12/2026 reconheceu o segredo `APISPORTS_MMA_KEY` (a etapa de validação da presença do segredo passou), mas falhou na interpretação da resposta com `ValueError`. A mensagem original foi deliberadamente omitida; **não é possível afirmar apenas desse log se houve erro de credencial, cota, parâmetro ou contrato de dados**. A chamada pode ter consumido uma unidade de cota.

O laboratório agora fornece categorias locais estáveis em caso de erro de contrato, como `provider_reported_errors`, `invalid_response_envelope`, `duplicate_fight_id`, `oversized_response_bytes` e `unexpected_content_type`, sem expor detalhes retornados pelo provedor, identificadores pessoais ou a chave. Esse código é apenas diagnóstico e não ativa Live. Uma nova execução privada precisa de autorização explícita e consome no máximo outra consulta.


### Observação do painel e correção de cabeçalhos (10/12/2026)

Na inspeção da página **MMA → Requests** da conta, o painel mostrava **100 requisições restantes** e **nenhuma entrada no histórico**. O teste privado do Actions #48604152266 passou pela checagem da presença do segredo, mas a API retornou `provider_reported_errors`. Esses fatos **não provam** a causa da rejeição ou que nenhuma solicitação alcançou o fornecedor: métricas de dashboard podem atrasar, excluir erros ou refletir escopos específicos.

A [documentação oficial API-MMA](https://api-sports.io/documentation/mma/v1), na seção *Authentication / Requests headers & CORS*, diz que só permite solicitações GET e o cabeçalho `x-apisports-key`, podendo rejeitar cabeçalhos adicionais. O adaptador anterior enviava `Accept` e `User-Agent` além da chave. Além disso, `urllib.request` adiciona `User-Agent` padrão quando o opener não é configurado.

**Correção:** envio apenas do cabeçalho de autenticação, com `opener.addheaders = []` para não inserir o `User-Agent` implícito; teste offline garante que cabeçalhos extras não voltem a aparecer. **A hipótese precisa de nova validação privada autorizada**. Ainda não é possível afirmar que a API está autenticando ou que a cobertura do UFC está disponível. Nenhuma requisição de diagnóstico foi disparada por essa correção; o Live público continua desabilitado.


### Janela observada no plano Free (10/12/2026)

O tester autenticado retornou `errors.plan` para `GET /fights?date=2026-12-12` e informou que o plano gratuito permitia apenas datas de **09 a 11/12/2026** naquele momento. A janela pode mudar: não tratá-la como garantia contratual nem como liberação para republicação.

O diagnóstico manual usa `--free-window-preflight` para **evitar a requisição** quando a data estiver fora da janela conservadora de ontem, hoje e amanhã (UTC). O Summary mostra `diagnostic_skipped` e `provider_request_sent: false`, sem falha artificial nem consumo intencional de cota. Dentro da janela, a resposta da API continua sendo a autoridade, podendo rejeitar o pedido por plano, limite ou outros motivos. O teste continua manual, com **uma chamada por execução autorizada**, sem cron, armazenamento de payload ou publicação em `/live/*`.

**Não foi implantado agendamento automático**: 100 chamadas/dia não garantem status por round, e os termos do provedor não concedem automaticamente direitos para publicação de dados do UFC. Eventuais rotinas automáticas exigirão autorização de uso, controle de orçamento de chamadas centralizado e validação de dados reais.
