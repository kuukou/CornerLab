# CornerLab — cadastro público com Firebase Authentication (PR #34)

## Nova arquitetura e escopo

O login único de dono das PRs #32/#33 foi removido do código, incluindo o gerador de credenciais, a verificação de hash PBKDF2, a sessão HMAC, as Pages Functions de login/logout/status e os testes antigos. A autenticação agora é **multiusuário e gerenciada pelo Firebase Authentication (Spark)**.

- E-mail e senha: `/cadastro`, e-mail de verificação, `/entrar`, recuperação de senha.
- Google: entrada via `signInWithPopup` (não redirect) para funcionar no domínio Cloudflare Pages.
- Nome de exibição (não exclusivo), não login por nickname: usuários entram pelo **e-mail** ou Google.
- Sessões por aba via `browserSessionPersistence`. Tokens ficam exclusivamente com o SDK Firebase; não escreva tokens em logs.
- O frontend utiliza o módulos mantidos pelo Firebase `@firebase/app@0.16.7` e `@firebase/auth@1.13.11`, instalados pelo npm com `package-lock.json` versionado e empacotados pelo Vite (sem dependências desnecessárias de Firestore). A página de contas continua carregada sob demanda por rota, sem importações de módulos CDN em tempo de execução.
- O endpoint `/api/auth/config` expõe **somente** apiKey, authDomain, projectId, appId do aplicativo Web (todos públicos), e apenas quando `CORNERLAB_FIREBASE_API_KEY` foi configurada no ambiente Cloudflare. Não há chave de administração nem API com autorização a dados privados.
- As estatísticas públicas, fotos, pipeline UFC, snapshots assinados, rotas live e Data Lab não foram alterados.
- A Watchlist ainda persiste somente no navegador: não promete sincronização.
- **Importante:** cadastro e entrada estão implementados, mas dependem da configuração externa do Firebase (métodos, e-mail e domínio). E-mails devem ser validados ponta a ponta após o deploy, antes de promover a funcionalidade como pronta.

## Configuração do usuário (Firebase)

Projeto `corner-lab-ca2ae`, app Web `CornerLab Web`, plano Spark.

1. `Authentication → Método de login`: confirmar que **E-mail/senha** e **Google** estão ativados. No Google, e-mail de suporte configurado.
2. `Authentication → Configurações → Domínios autorizados`: `cornerlab-9op.pages.dev`. Não autorizar domínios amplos nem previews de desconhecidos.
3. `Cloudflare Pages → cornerlab → Settings → Variables and Secrets → Production`: cadastrar **Texto** `CORNERLAB_FIREBASE_API_KEY` com o valor público `apiKey` do aplicativo Web em **Firebase → Configurações do projeto → Seus apps → CornerLab Web**. O endpoint `/api/auth/config` permanece **desativado** sem essa variável. Nunca confundir esta chave web com chave de serviço/conta administrativa.
4. `Authentication → Modelos`: revisar os textos e links de confirmação e recuperação; com o handler padrão do Firebase, as ações de e-mail são tratadas na página do provedor. Confirmar que os e-mails chegam antes de convidar pessoas.
4. `Authentication → Configurações → Política de senha`: exigir política coerente (interface exige >=12 caracteres); caso o painel permita, ative verificações de complexidade e notificação.
5. **Chaves de API Web são públicas**, mas devem ser protegidas contra abuso com restrições adequadas na Google Cloud API Keys (sem bloquear Identity Toolkit); habilitar quotas e monitoramento.
6. **Teste manual em produção:** cadastro com novo e-mail, e-mail de confirmação, impedir entrada antes da confirmação, entrada com e-mail após confirmar, Google em popup (desktop/mobile), recuperação de senha e logout, duas contas diferentes, uso sem cadastro e manutenção dos dados UFC. Não compartilhe e-mail/senha em issues ou mensagens.
7. Depois do deploy, remova em `Cloudflare Pages → cornerlab → Settings → Variables and Secrets → Production` os segredos antigos **somente se não forem consumidos por outra função**: `CORNERLAB_LOGIN_USER`, `CORNERLAB_PASSWORD_HASH`, `CORNERLAB_SESSION_KEY`, `CORNERLAB_TURNSTILE_SECRET`, `CORNERLAB_TURNSTILE_SITE_KEY`. A nova autenticação Firebase não depende deles. Excluí-los invalida o login legado, que já não existe na branch atual.

## Limitações honestas

- Cloudflare Turnstile NÃO é usado no cadastro Firebase desta versão. O Firebase Authentication oferece seus próprios controles de abuso e quotas. Adicionar Turnstile ao frontend sem validação no provedor não impediria requisições diretas para o serviço Firebase.
- A autenticação **não cria uma tabela de perfis** nem políticas de acesso para informações privadas: não há perfil público personalizável ou favoritos sincronizados ainda. Essas funções exigem Firestore com regras por UID e testes separados.
- Os links padrão de e-mail podem abrir uma página hospedada no próprio Firebase, não necessariamente no CornerLab. O frontend também reconhece `mode` e `oobCode` caso se configure handler próprio posteriormente.
- Usuários Google são identificados pelo Firebase; a confirmação de e-mail de terceiros depende do provedor e regras do Firebase.
- O plano gratuito tem cotas para autenticação e envio de e-mail: monitore antes de permitir divulgação ampla.
- Não adicione Firestore aberto, regras permissivas ou funções administrativas no navegador.
- Todos os métodos devem ser testados de ponta a ponta com conta fictícia de teste antes do merge.

## Verificações da PR

CI e análise de segurança devem passar antes de qualquer merge. A verificação manual de cadastro, e-mails e popup do Google deve ser feita no domínio de produção com uma conta de teste, sem expor credenciais.

## Rollback

Como não há backend próprio com credenciais privadas, para interromper novos registros, desative o provedor de e-mail em Firebase Authentication ou reverta a PR #34 na Cloudflare. Dados históricos públicos não mudam.

## Diagnóstico de indisponibilidade no cadastro

A tela de cadastro agora apresenta um botão **Testar conexão com Firebase (sem enviar dados pessoais)**. Ele faz uma leitura sem e-mail, senha ou token em `https://identitytoolkit.googleapis.com/v1/projects` usando somente a chave Web pública. Resposta HTTP — inclusive erro — significa que o navegador conseguiu alcançar a API; falha de `fetch` antes da resposta indica bloqueio de CSP, CORS, DNS ou extensão. Um HTTP 403 exige verificar restrições da API key Web, quota e habilitação da Identity Toolkit API no Google Cloud. Não registrar a URL completa com chave em logs.

A criação da conta e o envio de verificação são agora avaliados separadamente: uma falha de envio não deve afirmar que a conta deixou de existir. Não repetir o cadastro do mesmo e-mail às cegas.
