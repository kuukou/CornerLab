# Segurança

Referências: OWASP ASVS 5.0 e OWASP Top 10. Princípios: defesa em profundidade, privilégio mínimo, negação por padrão.

## Modelo de ameaças

| Ativo | Ameaça | Controle principal |
| --- | --- | --- |
| Conteúdo publicado | Visitante altera dados | Não existe caminho de escrita pela web (site estático); `/data` é arquivo servido por CDN |
| Conteúdo publicado | Fonte adulterada ou maliciosa | Parser estrito, validação de schema, guardas de regressão, quarentena, rollback por commit |
| Pipeline | SSRF por URL vinda da fonte | Allowlist de host, HTTPS obrigatório, revalidação a cada redirecionamento, portas 80/443, sem credenciais em URL |
| Pipeline | Resposta gigante / DoS no coletor | Limite de 4 MB, timeout, tipo de conteúdo obrigatório, backoff |
| Pipeline | Execução de conteúdo remoto | Parsing estático com selectolax; nenhum navegador, `eval` ou JS remoto |
| Repositório | Workflow com segredo executando código não confiável | Sem `pull_request_target`; coleta sem escrita; publicação sem internet; actions fixadas por SHA |
| Repositório | Vazamento de credenciais | gitleaks em todo push/PR, `.gitignore` para `.env`/chaves, GitHub secret scanning |
| Dependências | Pacote vulnerável | `npm audit`, `pip-audit`, Dependabot, dependency-review em PR, CodeQL |
| Navegador | XSS | React escapa por padrão; `dangerouslySetInnerHTML` proibido por lint; CSP sem `unsafe-inline` em scripts; tooltips de gráfico escapam texto |
| Navegador | Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` |
| Banco (fase 3) | Leitura/escrita indevida via API | RLS forçado em todas as tabelas, só visões `api.*` com SELECT para `anon`, testes automatizados |
| Deploy | Publicar dado de demonstração | Build de produção falha se `is_fixture=true`; `verify --forbid-fixture` no deploy |

## Controles implementados

### Aplicação (frontend)

- Cabeçalhos em `apps/web/public/_headers`: CSP restritiva (`script-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`), HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP.
- Script de tema carregado como arquivo (não inline) para manter a CSP estrita.
- Todo JSON é validado com zod; caminhos e IDs validados por regex antes do `fetch` (sem path traversal).
- Parâmetros de URL (`?a=`, `?b=`, busca) são validados ou limitados em tamanho; nada é refletido como HTML.
- Links externos com `rel="noopener noreferrer"`.
- `style-src 'unsafe-inline'` é necessário para estilos dinâmicos de React/ECharts (via CSSOM). Risco aceito: não permite execução de script.

### Pipeline

- `SafeClient` (`pipeline/cornerlab_pipeline/http.py`) com allowlist, limites e backoff. Testado em `tests/test_http.py`, incluindo redirecionamento para o endpoint de metadados de nuvem.
- IDs extraídos validados por regex `^[0-9a-f]{16}$` antes de virar URL ou nome de arquivo.
- Guardas de publicação: queda > 10% de lutadores ou eventos bloqueia; cartel que regride mantém a versão anterior em quarentena.
- Manifest com sha256 de cada arquivo; `load_snapshot` recusa snapshot adulterado.

### GitHub

- `permissions: contents: read` por padrão em todos os workflows; escrita só no job `publish` do Data refresh.
- Todas as actions fixadas por SHA de commit, com versão em comentário. Dependabot atualiza.
- `persist-credentials: false` nos checkouts.
- Sem gatilhos `workflow_run` / `pull_request_target`; jobs que publicam não usam cache (evita cache poisoning).
- Entradas de `workflow_dispatch` e o deploy hook validados antes do uso no shell.
- CI audita os próprios workflows (zizmor), o código Python (bandit), dependências (npm audit, pip-audit) e o histórico (gitleaks).
- Secret scanning e push protection ativos no repositório.

### Banco (Supabase, preparado para a fase 3)

- Schemas `ingest`, `core`, `audit` sem acesso para `anon`/`authenticated`; apenas `api.*` (visões) com SELECT.
- RLS habilitado e **forçado** em `ingest` e `core`; habilitado em `audit`.
- Papel `cornerlab_pipeline` sem DELETE em registros oficiais.
- Gatilhos de auditoria em todas as tabelas `core`.
- Privilégios padrão revogados: tabelas novas nascem fechadas.
- `supabase/tests/access_control.sql` roda no CI e falha se `anon` conseguir ler tabela interna, escrever em qualquer camada ou criar objetos.

## Checklist de configuração

Ajustes que dependem da conta e não podem ser feitos por código (a API de configurações não fica disponível para automação). Faça na ordem; cada item leva um ou dois minutos.

| # | Item | Status |
| --- | --- | --- |
| 1 | MFA na conta | Pendente |
| 2 | Code security | Parcial: secret scanning e push protection ativos |
| 3 | Permissões do Actions | Pendente |
| 4 | Proteção dos branches `main` e `data` | Feito (rulesets `proteger-main` e `proteger-data`) |
| 5 | Descrição e tópicos do repositório | Pendente |
| 6 | Visibilidade | Público (decisão consciente) |
| 7 | Cloudflare: HTTPS e regras | Pendente |
| 8 | Supabase (fase 3) | Não se aplica ainda |

**1. MFA na conta.** github.com → foto → **Settings → Password and authentication → Enable two-factor authentication**. Prefira app autenticador ou passkey a SMS. Guarde os códigos de recuperação fora do computador.

**2. Code security.** Repositório → **Settings → Advanced Security** (ou "Code security"):
- **Dependency graph:** Enable
- **Dependabot alerts:** Enable
- **Dependabot security updates:** Enable
- **Private vulnerability reporting:** Enable (é o canal descrito em `SECURITY.md`)
- Secret scanning e push protection já estão ativos.

Depois, peça para remover o `continue-on-error` de `dependency-review.yml`, que só existe enquanto o dependency graph está desligado.

**3. Permissões do Actions.** **Settings → Actions → General**:
- *Actions permissions:* "Allow kuukou, and select non-kuukou, actions and reusable workflows", marcando "Allow actions created by GitHub" e "Require actions to be pinned to a full-length commit SHA"
- *Workflow permissions:* **Read repository contents and packages permissions**
- Desmarque **Allow GitHub Actions to create and approve pull requests**

**4. Proteção do `main`.** **Settings → Rules → Rulesets → New ruleset → New branch ruleset**:
- Nome: `proteger-main`; Enforcement: **Active**
- Target branches: **Include default branch**
- Marque **Restrict deletions** e **Block force pushes**
- Marque **Require status checks to pass** e adicione `Frontend`, `Pipeline de dados`, `Banco e RLS`, `Auditoria dos workflows` e `gitleaks`
- Em **Bypass list**, adicione **Repository admin**. Sem isso, os commits diretos em `main` (inclusive os do Claude) passam a ser recusados. Quando o fluxo passar a ser só por PR, retire o bypass e marque **Require a pull request before merging**.
- Faça o mesmo para o branch `data`, só com **Restrict deletions** e **Block force pushes**. Ele é o histórico versionado dos dados.

**5. Descrição e tópicos.** Na página do repositório, clique na engrenagem ao lado de **About**:
- Description: `Estatísticas, comparações e análises de lutadores do UFC com dados reais e verificados.`
- Website: `https://cornerlab-9op.pages.dev`
- Topics: `mma`, `ufc`, `sports-analytics`, `react`, `typescript`, `python`, `cloudflare-pages`, `data-pipeline`
- Em **Settings → General → Features**, desmarque **Wikis** e **Projects** se não forem usados (menos superfície para manter)

**6. Visibilidade.** O repositório é público. Não há segredo no código: segredos ficam em GitHub Secrets e o histórico foi varrido pelo gitleaks. Para torná-lo privado: **Settings → General → Danger Zone → Change visibility**. Num repositório privado gratuito, o CodeQL e o secret scanning deixam de funcionar.

**7. Cloudflare.** Os cabeçalhos HTTP já são aplicados pelo `_headers`. O que falta só tem efeito com um domínio próprio:
- **SSL/TLS → Edge Certificates → Always Use HTTPS:** On
- **Security → WAF:** regras gerenciadas gratuitas e uma regra que bloqueia métodos diferentes de GET/HEAD
- No `*.pages.dev`, HTTPS e HSTS já valem (conferido em 03/12/2026)

**8. Supabase (fase 3).** Aplicar a migração; senha do papel `cornerlab_pipeline` só como secret; expor apenas o schema `api`; MFA na conta.

## Auditoria de 03/12/2026

| Verificação | Ferramenta | Resultado |
| --- | --- | --- |
| Dependências do site | `npm audit` | 0 vulnerabilidades |
| Dependências do pipeline | `pip-audit` | 0 vulnerabilidades conhecidas |
| Código Python | `bandit` | 5 alertas de SQL montado com strings, todos falsos positivos (só nomes de colunas e tabelas fixas no código, sem entrada externa); marcados com `nosec` e documentados |
| Segredos no histórico | `gitleaks` (24 commits) | Nenhum vazamento |
| Workflows | `zizmor` | 3 achados corrigidos: gatilho `workflow_run` em `deploy.yml` e `pages.yml` e cache npm em jobs de publicação. Restam avisos de baixa severidade (abaixo) |
| Cabeçalhos do site no ar | inspeção HTTP | CSP, HSTS, nosniff, X-Frame-Options, COOP/CORP, Referrer e Permissions-Policy presentes |

Avisos aceitos:
- A imagem `postgres:16` do teste de banco não está fixada por digest. Ela só roda no CI, não em produção.
- `CLOUDFLARE_DEPLOY_HOOK` é um segredo de repositório, não de *environment*. O pior que alguém pode fazer com ele é disparar um novo build do mesmo código.

## Riscos residuais

- **Plano gratuito da Cloudflare**: WAF e rate limiting têm regras limitadas; não há garantia contra ataques volumétricos direcionados.
- **Fonte comprometida**: um conteúdo adulterado na origem pode ser plausível o bastante para passar na validação. Mitigação: guardas de regressão, quarentena, histórico versionado e rollback. A coleta é somente HTTPS.
- **Fonte indisponível**: o UFCStats exige verificação de navegador desde 03/12/2026. A base vem de um espelho público em CSV e os cards, da Wikipédia; se qualquer um falhar, a versão anterior continua no ar (ver [data-sources.md](data-sources.md)).
- **Parser sensível a layout**: mudanças no HTML da fonte bloqueiam a atualização (falha segura), mas exigem manutenção.
- **Conta GitHub como ponto único**: comprometimento da conta dá acesso a tudo. MFA e proteção de branch são essenciais.
- **`style-src 'unsafe-inline'`**: aceito pelas razões acima.
- **Repositório público**: o código e os workflows ficam visíveis. Não há segredo no código, mas a decisão deve ser consciente.

## Critérios para publicar em produção

Bloqueia o deploy se qualquer item falhar:

- [x] CI verde (lint, tipos, testes, build, RLS, auditoria de dependências)
- [x] Build de produção rejeita fixtures
- [x] Cabeçalhos de segurança presentes
- [x] Workflows com permissões mínimas e actions fixadas
- [ ] Itens 1–5 do checklist de configuração concluídos
- [ ] Teste de restauração do snapshot executado (ver [operations.md](operations.md))
