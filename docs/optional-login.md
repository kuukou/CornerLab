# PR #32 — Login pessoal opcional (somente usuário e senha)

## Finalidade e isolamento

O CornerLab continua **inteiramente público**: agenda, estatísticas, snapshots históricos, Data Lab e fotos não são protegidos nem alterados por esta funcionalidade. O login dá acesso **apenas a uma sessão pessoal identificada por apelido**, sem privilégios administrativos, gravação de perfil, acesso ao pipeline ou sincronização da Watchlist. Não há cadastro público, recuperação por e-mail, banco de dados, telefone, OAuth ou rastreamento.

É um **login de dono único**, não um sistema de múltiplas contas. Sem os três segredos abaixo, `/api/auth/status` responde `configured:false` e `/entrar` mostra um aviso. Nunca há senha padrão ou credenciais publicadas.

## Ativação (exige ação manual do proprietário)

**Antes de ativar**, configure uma regra de limitação de tentativas para `/api/auth/login` na Cloudflare (WAF / Rate Limiting) e verifique a disponibilidade no seu plano gratuito. Recomenda-se no máximo cinco tentativas por IP por minuto, com bloqueio temporário, sabendo que IP não substitui proteção de conta. **O código não possui contador distribuído de tentativas**: sem essa proteção, a resistência contra força bruta não é suficiente para liberar a autenticação em produção.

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
