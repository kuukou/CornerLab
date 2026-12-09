# PR #32 — Login pessoal opcional (somente usuário e senha)

## Finalidade e isolamento

O CornerLab continua **inteiramente público**: agenda, estatísticas, snapshots históricos, Data Lab e fotos não são protegidos nem alterados por esta funcionalidade. O login dá acesso **apenas a uma sessão pessoal identificada por apelido**, sem privilégios administrativos, gravação de perfil, acesso ao pipeline ou sincronização da Watchlist. Não há cadastro público, recuperação por e-mail, banco de dados, telefone, OAuth ou rastreamento.

É um **login de dono único**, não um sistema de múltiplas contas. Sem os três segredos do login, `/api/auth/status` responde `configured:false` e `/entrar` mostra um aviso. Nunca há senha padrão ou credenciais publicadas.

## Proteção anti-bot com Turnstile (PR #33)

**Obrigatório antes do login:** esta versão somente libera `/api/auth/login` quando também estiverem definidos `CORNERLAB_TURNSTILE_SITE_KEY` e `CORNERLAB_TURNSTILE_SECRET`. Sem qualquer um deles, a rota de login fica **desativada (503)**, mas todo o CornerLab público permanece disponível. Os três segredos da PR #32 continuam válidos, sem rotação necessária.

Para ativar:

1. Acesse **Cloudflare → Turnstile → Adicionar widget**. Crie `CornerLab Login`, região **Rest of World**, modo **Managed**, hostname `cornerlab-9op.pages.dev` (sem `https://` nem barra). A opção de widget **Free** atende ao caso de uso; consulte limites do plano.
2. Copie a **Site Key** (identificador público) e a **Secret Key** (privada) sem enviá-las por chat. No projeto Cloudflare Pages `cornerlab`, ambiente **Production**, vá em **Settings → Variables and Secrets**.
3. Cadastre `CORNERLAB_TURNSTILE_SITE_KEY` com a Site Key como variável **Text** (pública, mas só exposta no endpoint de status quando a configuração está completa). Cadastre `CORNERLAB_TURNSTILE_SECRET` com a Secret Key como **Secret** (criptografado).
4. Faça um **redeploy de Production** e abra `https://cornerlab-9op.pages.dev/entrar`. A verificação deve aparecer no formulário. Ela deve ser concluída para liberar o botão **Entrar**. Teste o login, o botão Sair, e verifique se token ausente ou inválido nunca autentica.
5. Para desativar o login rapidamente, remova `CORNERLAB_TURNSTILE_SECRET` e faça redeploy (ou remova um dos segredos do login). **Não** altere o branch de dados nem o conteúdo público.

**Como funciona:** React carrega o script do Turnstile **somente na página de login**, com renderização explícita e `action=cornerlab_login`. A função `/api/auth/login` envia o token para **Siteverify** no servidor (timeout 5 s) e valida `success`, `action` e o `hostname` exato da solicitação, antes de conferir senha. Erros de rede, tokens ausentes ou expirados e respostas de outro hostname falham sem gerar cookie. Após cada tentativa, o widget pede um token novo. A CSP só libera o script e frame de `challenges.cloudflare.com`.

**Limitação:** Turnstile dificulta bots, mas **não é um rate limit**. Ataques humanos, bots especializados e tentativas distribuídas ainda são possíveis. Para limitação rígida por conta/IP, é necessário adicionar controle com estado consistente (por exemplo, Durable Objects e Worker separado) ou uma regra WAF disponível em domínio sob sua gestão. O domínio `pages.dev` não herda regras WAF de uma zona personalizada. Não afirme proteção contra brute force absoluta com Turnstile sozinho.

## Ativação (exige ação manual do proprietário)

**A proteção Turnstile passa a ser obrigatória para habilitar o login.** Ela não implementa contador distribuído nem bloqueio rígido de tentativas; para requisitos mais fortes, adicione uma camada de rate limiting real conforme descrito acima.

1. No computador local, com Node 22+, execute `cd apps/web && node scripts/generate-login-secrets.mjs meuusuario`. O script gera uma senha aleatória forte e um hash derivado com PBKDF2-SHA256 (120.000 iterações, salt aleatório). **Nunca cole a saída nesta conversa, em issues, logs públicos ou no GitHub**. Salve a senha em gerenciador de senhas.
2. Abra o painel da Cloudflare **Workers & Pages → projeto CornerLab → Settings → Variables and Secrets**, ambiente **Production**, e cadastre os três valores gerados como **secrets/encrypted**, jamais como variáveis públicas `VITE_*`: `CORNERLAB_LOGIN_USER`, `CORNERLAB_PASSWORD_HASH`, `CORNERLAB_SESSION_KEY`.
3. Publique novamente pela integração Git da Cloudflare. Confira em `/api/auth/status` que `configured` ficou `true`; depois teste `/entrar` e `/api/auth/logout` com um navegador sem sessão.
4. Nunca compartilhe o nome e a senha juntos em chats ou repositórios. Para trocar a senha ou encerrar **todas** as sessões, gere e atualize os segredos e faça redeploy. Alterar `CORNERLAB_SESSION_KEY` invalida cookies já emitidos.

**Importante:** o login exige Cloudflare Pages Functions. Vite local e GitHub Pages não executam essa API, portanto exibem o modo desativado. A pasta de funções precisa permanecer no root do projeto Pages (`apps/web/functions`), e o arquivo `public/_routes.json` limita as invocações a `/api/auth/*`, mantendo o site estático fora das Functions.

## Segurança e limites

- A senha é processada exclusivamente pela Function, comparada ao hash PBKDF2 com salt aleatório e **não salva no navegador ou em logs do código**. O hash também é tratado como secret.
- Sessão HMAC-SHA256 de **12 horas**, cookie `__Host-*` com `HttpOnly; Secure; SameSite=Strict; Path=/`, impedindo acesso por JavaScript e restringindo envio cross-site. API usa `Cache-Control: no-store`, sem CORS habilitado e verifica `Origin` em POST.
- A sessão é **sem estado no servidor**: clicar em sair apaga o cookie local, mas não revoga tokens roubados. Alterar a chave de sessão revoga todas as sessões. Não use isto para armazenar dados pessoais ou conceder acesso a funções administrativas.
- Sem middleware sobre arquivos estáticos, sem novos serviços pagos. Pages Functions consomem a franquia gratuita de Workers; não se garante custo zero fora dos limites do plano.
- Nenhum cookie é emitido quando a configuração está ausente ou o login falha. Os endpoints não recebem permissões de escrita sobre dados do CornerLab.
- Para logins com muitos usuários, contas individuais, senha esquecida, sincronização ou permissões administrativas, **substitua por provedor de autenticação apropriado**, com persistência, MFA, bloqueio/rate limiting e trilha de auditoria; não estenda esta sessão stateless como se fosse um serviço de identidades.

## Testes

`cd apps/web && node --test auth/logic.check.mjs`

Cobertura: falha fechada sem configuração, usuário/senha errados, PBKDF2, assinatura/expiração, rejeição de origem, tamanho do corpo, cookie HttpOnly e logout. São usados apenas segredos artificiais gerados durante o teste, sem acesso à Cloudflare.
