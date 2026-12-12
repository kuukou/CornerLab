# API-Sports MMA → CornerLab Live: ponte técnica e operação

**Estado em 12/12/2026:** adaptador **implementado e testado offline**; leitura segura do segredo Cloudflare adicionada nesta PR, **sem conexão com fornecedor nem Live ativado em produção**. Esta etapa reaproveita o laboratório/API key já configurado no GitHub, sem pedir outra chave e sem fazer uma nova chamada à API.

## Verificação da credencial Cloudflare (12/12/2026)

A auditoria descobriu que `apps/web/public/_routes.json` incluía somente `/api/auth/*`, portanto os endpoints `/api/live/*` não seriam executados como Pages Functions. O patch inclui **ambos os padrões**, preserva Firebase e acrescenta teste automatizado de roteamento. Isso é pré-requisito para qualquer gateway Live futuro; não ativa fonte externa.

O responsável já inseriu a chave no Cloudflare Pages **Produção** como segredo `APISPORTS_MMA_KEY`. Não solicitar recadastro. Esta PR acrescenta `GET /api/live/provider-readiness`, endpoint de **diagnóstico da configuração do servidor, não da API externa**, e um indicador discreto na home.

**O que o endpoint verifica:** presença sintática da credencial no ambiente da Function. A resposta nunca inclui bytes da chave, IDs de atletas ou dados esportivos. **Não faz nenhum HTTP para API-Sports, nem para uma fonte externa, mesmo se milhares de visitantes acessarem a home**. Portanto não drena a cota Free. A home apresenta status de configuração e link para os **resultados já verificados** no CornerLab, rotulados separadamente; não exibe `AO VIVO` com base na chave.

**O que NÃO verifica:** validade da chave por autenticação com o fornecedor; acesso à temporada vigente; latência, rounds ou dados reais durante UFC; licença de publicação. O suporte esclareceu que o Free tem 100 consultas/dia, temporadas **Y-4 a Y-2**, janela por data **D-1/D/D+1** e não garantiu um feed dedicado de rounds live. As fontes de dados históricos do CornerLab não foram modificadas.

**Operação:** o código é implantado pelo deploy Git da Cloudflare. O próprio Pages Function lê `env.APISPORTS_MMA_KEY`, sem duplicar segredos em frontend ou GitHub e sem novas configurações do usuário. O teste de CI garante que nenhuma chamada de rede parta desse endpoint. Se o Pages não fornecer a Function (ex.: hospedagem estática), o indicador não é apresentado. O status responde com `Cache-Control: no-store` e não guarda histórico.

**Ensaio privado pontual de hoje:** o workflow [API-Sports MMA one-time private test — 2026-12-12](../.github/workflows/api-sports-mma-one-time-20261212.yml) dispara apenas se seu arquivo for integrado à `main` **em 12/12/2026 UTC**. Executa **no máximo um GET** com o segredo **já cadastrado no GitHub Actions**, e somente o diagnóstico agregado sai no Job Summary; sem exposição de nomes, IDs ou dados esportivos. O código permite **zero chamadas** fora dessa data, não agenda sondagens e não publica nada no site. Este é um teste da conta API-Sports via **GitHub**, não uma autenticação da credencial Cloudflare. Verificar resultado antes de afirmar compatibilidade.

**Verificação de sucesso após o deploy:** `https://cornerlab-9op.pages.dev/api/live/provider-readiness` deve retornar um JSON com `credentials: "server_configured"`, `verification: "not_tested"` e `publication: "disabled"`. Isso comprova apenas que a configuração da Function foi lida. Para verificar autenticação e dados históricos reais, continuar usando o workflow privado com uma chamada manual autorizada e conferir sua saída sanitizada; a coleta pública exige verificação independente de direitos e cobertura.

## O que estava faltando

1. O segredo `APISPORTS_MMA_KEY` está no **GitHub Actions**, usado apenas no workflow manual de diagnóstico. Segredos de Actions não são automaticamente transferidos à Cloudflare Pages. O workflow nunca gravou dados da API em `/live/*`.
2. O site fala o contrato **CornerLab LiveEvent**, com IDs próprios de evento/luta/corners, proveniência, TTL e estados verificados. A API-Sports fala JSON próprio de MMA, com IDs distintos. Não podemos juntar lutadores usando apenas nomes parecidos.
3. O contrato anterior exigia número do round para indicar luta ativa. API-Sports pode fornecer status `LIVE` sem comprovar o round/relógio. O Live 3.0 agora entende **`in_progress`**, que **não aceita** round ou relógio não informados; métricas desconhecidas ficam `null`.
4. A fonte anuncia [100 requisições/dia no plano Free](https://api-sports.io/sports/mma). Polling da API **por navegador** (a cada 15 segundos) excederia essa cota em minutos. Será necessário um **coletor centralizado** com cache, quotas globais e janelas de evento; o frontend continuará consultando apenas o servidor do CornerLab.
5. Os [termos da API-Sports](https://api-sports.io/terms) **não concedem automaticamente licença de publicação** dos dados UFC. Diagnóstico privado já autorizado ≠ autorização de retransmissão pública. Não ativar a rota pública até que este ponto seja documentado.

## Implementado nesta PR

- `apps/web/api-sports-bridge.js`: adaptador puro, sem HTTP e sem acesso a credenciais. Converte apenas status **documentados** `NS` → `scheduled`, `LIVE` → `in_progress`, `FT` → `final`. Estados `IN`, `PF`, `EOR`, `WO`, cancelamentos e desconhecidos **não são inferidos**; resultado `final` não equivale a vencedor registrado.
- Requer explicitamente mapeamento inequívoco do ID da luta e dos IDs de **ambos** os lutadores no provedor para IDs CornerLab. Rejeita lado invertido, IDs ausentes, duplicados, resultados contraditórios, erros de fornecedor, timestamps envelhecidos ou fora de ordem.
- Não publica um único golpe, relógio, round, knockdown ou vencedor que o status básico não traz. Todos os contadores ficam `null` e o resultado histórico continua inalterado.
- O adaptador rejeita conversão para publicação sem **três evidências explícitas** fornecidas por um backend autenticado: permissão de exibição, origem autenticada e timestamp real do **provedor** (não apenas hora da última consulta). A data fornecida pelo adaptador deve respeitar o TTL de 90 segundos. Não se deve criar esse timestamp artificialmente durante polling.
- Contrato frontend, Event Center, faixa global, guardas e gateway recebem o status `in_progress` apenas quando vem de fonte aprovada; testes offline cobrem esses cenários.

## Para tornar o Live automático de verdade

| Etapa | Critério de aceitação | Situação |
| --- | --- | --- |
| Integração privada/API key | Chave presente e diagnóstico autenticado executado no GitHub | **Feito** (run 48868742871, 11/12) |
| Status sem inventar round | Adaptador com mapeamento explícito, novos contratos e testes | **Implementado offline nesta PR** |
| Cobertura/identidades UFC | Amostra real autorizada com ambos os IDs de lutador, evento, bout e atualização verificável; conferir status `LIVE` durante luta | **Não validado ainda** |
| Licença | Permissão para exibir publicamente dados UFC provenientes do provedor | **Não documentada** |
| Transporte centralizado | Coletor backend sem segredo no cliente, cache e orçamento global 100/dia, circuito de falha, reconciliação versionada | **Não implantado** |
| Produção | Gate de direitos e saúde aprovado, status ativo no gateway, observações reais passando TTL, monitor e rollback | **Não ativada** |

**Sequência correta:** reutilizar o segredo existente para **diagnóstico privado** (sem repetir cadastro); identificar o formato/cobertura real dentro do plano e direitos; montar tabela de IDs verificados; implementar coletor central com orçamento seguro, sem polling por visitante; ativar sob condições comprovadas; rodar CI, visual QA e monitor em evento real. O gateway atual permanece em `disabled` até lá.

### Segurança e custo

- Nunca copiar a chave para o frontend, `VITE_*`, artefatos ou commits.
- Não configurar um cron novo que dispare chamadas ao provedor sem uma política de permissão e cota aprovada.
- Não usar o GitHub Actions como feed com latência de segundos; agendamentos podem atrasar.
- Não copiar o segredo do GitHub para Cloudflare sem verificar se existe um backend adequado; isso seria outra configuração, não um dado já conectado.
- Se não houver direitos de exibição, manter o Live público em modo indisponível, com card/histórico/resultado verificados funcionando.

A decisão de **não ativar publicação** é uma proteção dos dados, não uma falha de instalação da chave.
