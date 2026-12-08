# Operação

## Rotinas automáticas

| Rotina | Quando | Workflow |
| --- | --- | --- |
| Carga do espelho no banco e publicação | 09:17 e 21:17 UTC (06:17 e 18:17 em Brasília); sem mudança nas fontes, sem commit | `data-refresh.yml` |
| Deploy Cloudflare (Git) | Todo push em `main` | integração Git da Cloudflare |
| Deploy após carga | Logo após cada carga que muda a base | `data-refresh.yml` (segredo `CLOUDFLARE_DEPLOY_HOOK`) |
| Deploy de garantia | A cada 28 horas exatas | `scheduled-deploy.yml` (mesmo segredo) |
| Deploy GitHub Pages (opcional) | Só manual, depois de ativar Pages | `pages.yml` |
| Deploy via API (plano B) | Só manual | `deploy.yml` |
| Testes, auditorias (npm audit, pip-audit, bandit, zizmor), RLS | Todo push e PR | `ci.yml` |
| Análise estática | Push, PR e semanal | `codeql.yml` |
| Segredos | Push e PR | `secret-scan.yml` |
| Dependências | Semanal | Dependabot |

## Hospedagem

| Opção | Endereço | Configuração | Proteções |
| --- | --- | --- | --- |
| GitHub Pages | `https://kuukou.github.io/CornerLab/` | Settings → Pages → Source: GitHub Actions | HTTPS e CSP via meta tag. Sem HSTS customizado, WAF ou rate limiting |
| Cloudflare Pages (produção) | `https://cornerlab-9op.pages.dev` | Integração Git + deploy hook (ver getting-started.md) | Todos os cabeçalhos de `_headers`, WAF e rate limiting do plano |

As duas podem ficar ativas ao mesmo tempo. Para produção definitiva, a recomendação é a Cloudflare.

## Backups e versionamento

**Fase 1 (snapshots estáticos)**

- Cada snapshot publicado é um commit no branch `data`. O histórico do Git é o backup versionado.
- Logs de staging (`run.jsonl`) ficam 30 dias como artefato do Actions.
- Cópia fora do GitHub: recomenda-se um job mensal que envie `published/` para um bucket privado (Cloudflare R2, plano gratuito). Ainda não implementado — depende de credenciais da conta.

**Fase 3 (Supabase)**

- O plano gratuito do Supabase não inclui backups diários com restauração. Implementar `pg_dump` semanal via Actions para R2 privado, com retenção de 8 semanas e criptografia (age) antes do upload. Nunca no repositório.

## Restauração

### Voltar o site para um snapshot anterior

```bash
git fetch origin data
git log origin/data --oneline          # escolha o commit bom
git checkout -b restore origin/data
git revert --no-edit <commit-ruim>..HEAD   # ou: git reset --hard <commit-bom>
git push origin restore:data --force-with-lease
```

Depois, rode **Deploy** manualmente. O deploy sempre verifica a integridade (sha256) antes de publicar.

### Teste de restauração (obrigatório antes de produção)

1. Em um clone local, extraia um snapshot antigo: `git archive <commit> published | tar -x -C /tmp/r`.
2. `python -m cornerlab_pipeline.cli verify --dir /tmp/r/published --forbid-fixture` deve passar.
3. `VITE_DATA_DIR` não é necessário: copie para `data/published` e rode `npm run build && npm run preview`.
4. Registre data e resultado na tabela abaixo.

| Data | Commit | Resultado | Responsável |
| --- | --- | --- | --- |
| — | — | Pendente | — |

### Rollback de deploy

Cloudflare Pages mantém deploys anteriores: Pages → projeto → Deployments → "Rollback to this deployment".

## Runbooks

**Coleta falhou com "Publicação bloqueada: queda suspeita"**
A fonte devolveu muito menos dados que antes. Abra o artefato `staging-log`, veja as entradas `quarantine`. Se for mudança legítima (ex.: menos eventos na janela), rode manualmente com ajuste; se for layout novo, corrija o parser e adicione o HTML como teste de regressão.

**Coleta encerrou com código 5 ("Fonte bloqueada")**
A fonte respondeu com verificação anti-robô. Não há o que reexecutar: o snapshot anterior continua no ar. Ver alternativas em [data-sources.md](data-sources.md).

**Coleta encerrou com código 6 ("Estrutura da fonte mudou")**
Layout novo na lista de eventos. Atualize os seletores em `sources/ufcstats.py` e adicione o HTML real como teste.

**Corrigir uma luta em quarentena por nome ambíguo**
Confira na página da luta no UFCStats qual atleta é o certo e adicione uma linha em `data/overrides/fighter_links.csv` (`fight_id,fighter_name,fighter_id,justificativa`). A correção entra na próxima carga e fica registrada no Git.

**Atualizar o site logo após uma carga**
Com o segredo `CLOUDFLARE_DEPLOY_HOOK` configurado, o workflow dispara o build da Cloudflare sozinho. Sem ele, use Cloudflare → projeto cornerlab → Deployments → "Retry deployment".

**Lutador anunciado aparece como "sem dados"**
Se ele já lutou no UFC, é grafia diferente (transliteração, ordem do nome, apelido). Adicione uma linha em `data/upcoming/aliases.csv` com o id da página dele no UFCStats. Se é estreante, está correto: não há o que comparar.

**Troca de última hora que a Wikipédia ainda não mostra**
Adicione uma linha em `data/upcoming/confirmations.csv` (ação `substituir`, `adicionar`, `remover` ou `nota`) com o link da notícia. Vale a partir da próxima carga (duas por dia) ou rodando **Data refresh** manualmente.

**Muitos itens em quarentena**
Provável mudança de layout no UFCStats. Rode localmente com `--save-raw`, compare o HTML com os seletores em `sources/ufcstats.py`.

**Deploy bloqueado por snapshot ausente ou vazio**
A publicação na Cloudflare é interrompida para preservar o último deploy íntegro. Verifique se o branch `data` existe e contém `published/manifest.json`, `published/events.json` e `published/fighters/index.json`. Consulte o workflow **Data refresh** para identificar a falha de coleta ou publicação; depois da recuperação, deixe o gatilho de deploy realizar nova publicação ou execute o deploy manual. Não tente contornar a validação com dados de demonstração.

**Dado errado reportado**
Confirme na página original (link em "Fontes" no perfil). Se a fonte estiver certa e o CornerLab errado, é bug de parser: corrija e adicione teste. Se a fonte estiver errada, registre e aguarde correção da fonte — não editamos dados à mão.
