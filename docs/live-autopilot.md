# CornerLab Live — funcionamento automático e limites operacionais

## O que funciona sem clicar

1. `.github/workflows/live-auto-readiness.yml` inicia sozinho de sexta a segunda (07 e 37 minutos de cada hora UTC). Confere o calendário público do CornerLab. Fora de uma janela de 1 dia de evento, NÃO consulta ESPN. Mesmo dentro da janela consulta somente o próprio calendário público e a matriz local de permissões; **não faz requisições à ESPN ou à API-Sports**. Publica o estado no GitHub Actions Job Summary. Não publica os dados da ESPN nem ativa uma transmissão.
2. A página aberta de um card futuro consulta `/api/live/status` imediatamente e a cada **60 segundos** mesmo que o serviço esteja inicialmente desativado, e reconsulta ao voltar para a aba ou recuperar a conexão. Quando a fonte licenciada ficar ativa, o navegador passa automaticamente a consultar `/api/live/events/<id>` a cada **15 segundos**, sem recarregar o site.
3. Os dados recebidos passam pelas validações de esquema, identidade do confronto/corners, sequência crescente, provider esperado, idade máxima de **90 segundos** e exigência de oficialidade. Qualquer incompatibilidade/atraso desliga a apresentação desses números. Estatísticas históricas nunca são sobrescritas.
4. O calendário geral continua com o `data-refresh.yml` (atualizações às 09:17 e 21:17 UTC) e o deploy Git/Cloudflare. **Essas cargas não são em tempo real.** O novo monitor de fontes também não publica resultados.

## Faixa global automática nos dias de evento

O `LiveEventSpotlight` é montado pelo `AppShell` em todas as páginas, logo abaixo do cabeçalho. A janela do card relevante abre automaticamente 36 horas antes do início anunciado e termina 18 horas depois (para eventos sem horário cadastrado, o cálculo usa uma referência temporal apenas para exibição, jamais divulgada como horário oficial). O componente atualiza a janela a cada 30 segundos, inclusive ao voltar à aba, sem recarregar o site.

A faixa informa **PRÓXIMO UFC**, **DIA DE UFC** ou **RESULTADOS** conforme a situação. O título **AO VIVO** só aparece quando `useLiveEvent` confirmar observação oficial, fresca, com IDs de evento, luta e corners corretos e status de round/intervalo. O usuário tem acesso direto a `/eventos/<id>#noite-de-luta`, abre um painel contextual ao passar o mouse no desktop ou tocar no botão no celular, e vê apenas estatísticas que realmente vierem do feed.

**Destaque automático do card não equivale a dados de luta ao vivo.** Se `/api/live/status` estiver desativado, o site mantém o destaque da programação, mas não inventa cronômetro, status em andamento ou placar. A UI já faz descoberta e atualização automática caso uma fonte autorizada seja ativada no servidor.

## Ativação automática em produção requer fonte autorizada — ainda não ativada

A integração agora possui um **gateway do Cloudflare Pages Functions**, `/api/live/status` e `/api/live/events/<id>`. Ele só consulta um servidor de dados pré-configurado. Sem fonte, responde `mode: disabled`, sem simular qualquer evento. Não use o endpoint não documentado da ESPN diretamente como fonte autorizada sem verificar a permissão de uso/redistribuição.

Configure **uma única vez**, somente depois de obter uma fonte cuja licença permita exibição pública e que entregue o contrato CornerLab Live:

| Cloudflare Pages variável | Exemplo/finalidade |
| --- | --- |
| `CORNERLAB_LIVE_ENABLED` | `true` — interruptor operacional |
| `CORNERLAB_LIVE_PERMISSION_CONFIRMED` | `true` — só após conferir autorização do provedor |
| `CORNERLAB_LIVE_ALLOWED_HOST` | Domínio exato da fonte autorizada, sem esquema/caminho |
| `CORNERLAB_LIVE_SOURCE_URL` | URL base HTTPS no host aprovado, sem parâmetros |
| `CORNERLAB_LIVE_PROVIDER` | Nome de fornecedor estável, 2–48 caracteres, alfanumérico, `_` ou `-` |
| `CORNERLAB_LIVE_SOURCE_TOKEN` | **Secret** do fornecedor; mínimo 16 caracteres; nunca commitá-lo |

O gateway faz requisições **server-to-server** e envia o token somente à origem HTTPS fixada; nunca fornece segredo ao browser. Bloqueia redirects, corpo excessivo, dados inválidos e respostas desatualizadas. A API upstream deve publicar JSON em:
- `GET <SOURCE_URL>/status.json` no formato exato de `apps/web/src/data/liveSchema.ts` (`mode: active`, provider coerente e data atualizada).
- `GET <SOURCE_URL>/events/<cornerlab_event_id>.json` no formato `LiveEventSchema`. O fornecedor/adaptador contratado deve reconciliar IDs exatos dos confrontos e dois lutadores CornerLab, mantendo status/round/clock e contagens como números reais ou `null` para indisponíveis.

**Não há ainda adaptador de ESPN → CornerLab ou garantia de dados ao vivo de golpes por round.** A ESPN foi confirmada somente para dados de programação. O código está pronto para detectar automaticamente um feed **quando ele for configurado**, não para criar estatísticas sem fonte.

## Ensaio e verificação

- Executar `node --test functions/api/live/live.check.mjs` em `apps/web` para as regras de servidor.
- Executar `python -m unittest discover -s scripts -p 'test_live_auto_preflight.py' -v` no repositório para a rotina de calendário.
- Abrir `/eventos/<id>` antes da ativação: a tela deve permanecer segura e exibir fonte não conectada.
- Ao ativar fonte homologada, aguardar até 60 segundos com a aba aberta: o componente deve entrar automaticamente em modo de consulta (intervalo 15 s). Se o upstream falhar ou houver mismatch, ocultar contagens, não exibir falso Live.
- Não depender do GitHub Actions para atualização de segundos; workflows programados podem atrasar, por isso a transmissão, quando habilitada, ocorre via Pages Function.
- Consultar cotas/limites do plano gratuito Cloudflare e do fornecedor antes de aumentar o tráfego.

## Faixa complementar ESPN — experimento de card UFC (12/12/2026)

Além do gateway **licenciado e desligado** de `/api/live/status`, existe um placar público complementar `/api/live/espn` hospedado na Cloudflare Pages. A Function consulta o endpoint não documentado ESPN UFC scoreboard sob demanda, com timeout e limite de resposta, filtra somente nomes, identidades públicas, estados, round/relógio informados e possível vencedor **provisório**; não entrega conteúdo bruto da ESPN, não busca links arbitrários, não lê segredos, e não importa dados para o histórico assinado.

A consulta acontece **somente durante a janela de eventos próximos** (36h antes até 24h depois), com intervalo do navegador de 30 s enquanto a aba estiver visível, cache de borda de 20 s, recuo de 90 s em falhas, desativação administrativa por `CORNERLAB_ESPN_DISABLED=true` e indicação explícita de ESPN como fonte complementar não oficial. A hora de obtenção pelo servidor **não significa** que a ESPN atualizou os dados nesse instante. Entradas no octógono não significam que um round começou; vencedor não é tratado como resultado oficial. A navegação entre fontes exige nomes exatos e não ambíguos, não associa estatística a IDs incompatíveis.

**Ressalva:** a acessibilidade pública de um endpoint não implica autorização de coleta/republicação. Os termos de uso/licenciamento ESPN não foram homologados, então o recurso é experimental e sujeito a desativação até haver uso permitido. Se a ESPN bloquear, retornar erro ou parar de fornecer status, a UI mantém o card histórico e mostra indisponibilidade em vez de inventar telemetria. O feed licenciado tem contrato e controles separados e permanece desativado.

## Fallback CORS independente do edge (12/12/2026)

Verificada uma falha de transporte na Pages Function (HTTP 503), enquanto `https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard` respondeu HTTP 200 e publicou CORS `Access-Control-Allow-Origin: *`. O navegador usa primeiro `/api/live/espn`; em erro, tenta diretamente o endpoint ESPN fixo, autorizado tecnicamente pela política CORS. O mesmo sanitizador de dados e as mesmas verificações de origem, frescor de obtenção, identidades e tipo continuam obrigatórios. O host é autorizado especificamente na CSP; nenhum token é enviado, e `credentials` não é incluído. A API de fallback pode também falhar por restrição de rede da ESPN e não tem contrato de disponibilidade ou direitos de redistribuição comprovados.

## Espelho GitHub automático do placar ESPN — contingência (12/12/2026)

Após constatar que ESPN no Cloudflare retornava 503 e o navegador real tinha bloqueio CORS, foi implantada uma contingência **sem credenciais do usuário**: workflow `ESPN UFC card mirror`, em fins de semana a cada 5 minutos, coleta dados ESPN em GitHub Actions, preserva apenas os campos minimizados aceitos pelo mesmo sanitizador e grava no branch público `data/live/espn.json` usando `GITHUB_TOKEN`. A publicação do espelho não dispara build Cloudflare a cada atualização. O site faz polling a cada 30s durante a janela do evento, tenta edge / direct e recorre à URL fixa raw.githubusercontent.com com CSP restrita e validação Zod. O espelho é considerado utilizável por no máximo 15min; não equivale a telemetria instantânea nem garante a fonte ESPN se atualizar a cada ciclo. UI informa o modo de entrega e a idade da coleta.

Com dados presentes, destaque global apresenta status, round, relógio e progresso; o painel detalhado lista cartel, país, divisão, rounds previstos, resultados **provisórios**, últimas e próximas lutas, link para análise e eventos do relato ESPN em disclosure. Não expor dados ausentes: nenhuma dedução de golpes significativos ou quedas a partir do número de eventos, nem inferência de ordem exata de transmissão. Estatísticas verificadas do provedor licenciado continuam separadas e indisponíveis até licença e cobertura confirmadas.
