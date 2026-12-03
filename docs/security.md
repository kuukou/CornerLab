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

- `permissions: contents: read` por padrão em todos os workflows; escrita só no job `publish`.
- Todas as actions fixadas por SHA de commit, com versão em comentário. Dependabot atualiza.
- `persist-credentials: false` nos checkouts.
- Entradas de `workflow_dispatch` validadas antes do uso no shell.
- Deploy em `environment: production`, onde ficam os segredos da Cloudflare.

### Banco (Supabase, preparado para a fase 3)

- Schemas `ingest`, `core`, `audit` sem acesso para `anon`/`authenticated`; apenas `api.*` (visões) com SELECT.
- RLS habilitado e **forçado** em `ingest` e `core`; habilitado em `audit`.
- Papel `cornerlab_pipeline` sem DELETE em registros oficiais.
- Gatilhos de auditoria em todas as tabelas `core`.
- Privilégios padrão revogados: tabelas novas nascem fechadas.
- `supabase/tests/access_control.sql` roda no CI e falha se `anon` conseguir ler tabela interna, escrever em qualquer camada ou criar objetos.

## Configurações manuais obrigatórias

Itens que dependem da conta e não podem ser feitos por código. **Não publicar em produção antes de concluir.**

| # | Onde | O que fazer |
| --- | --- | --- |
| 1 | GitHub → Settings → General | Decidir visibilidade. O repositório foi criado **público**; o briefing pede privado inicialmente. |
| 2 | GitHub → conta | MFA ativo na conta `kuukou`. |
| 3 | GitHub → Settings → Branches | Proteger `main`: exigir PR, checks `Frontend`, `Pipeline de dados`, `Banco e RLS`, `gitleaks`; bloquear force-push e exclusão. |
| 4 | GitHub → Settings → Actions → General | "Read repository contents" como permissão padrão do token; desmarcar "Allow GitHub Actions to create and approve pull requests". |
| 5 | GitHub → Settings → Code security | Ativar Dependency graph, Dependabot alerts, secret scanning e push protection, Private vulnerability reporting. Depois, remover `continue-on-error` de `dependency-review.yml`. |
| 6 | GitHub → Settings → Environments | Criar `production` com segredos `CLOUDFLARE_API_TOKEN` (permissão só "Cloudflare Pages: Edit") e `CLOUDFLARE_ACCOUNT_ID`; restringir a branch `main`. |
| 7 | Cloudflare | Criar projeto Pages `cornerlab` (Direct Upload). Ativar "Always Use HTTPS", regras gerenciadas de WAF e regra de rate limiting disponíveis no plano. |
| 8 | Cloudflare → Rules | Bloquear métodos diferentes de GET/HEAD no domínio. |
| 9 | Supabase (fase 3) | Aplicar a migração, definir senha do papel `cornerlab_pipeline` só como secret, expor apenas o schema `api` no PostgREST, MFA na conta. |

## Riscos residuais

- **Plano gratuito da Cloudflare**: WAF e rate limiting têm regras limitadas; não há garantia contra ataques volumétricos direcionados.
- **Fonte comprometida**: um conteúdo adulterado na origem pode ser plausível o bastante para passar na validação. Mitigação: guardas de regressão, quarentena, histórico versionado e rollback. A coleta é somente HTTPS.
- **Fonte indisponível**: o UFCStats passou a exigir verificação de navegador (03/12/2026). A atualização automática fica parada até a escolha de uma fonte alternativa (ver [data-sources.md](data-sources.md)).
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
- [ ] Itens 1–8 da tabela de configurações manuais concluídos
- [ ] Teste de restauração do snapshot executado (ver [operations.md](operations.md))
