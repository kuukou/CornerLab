# Começando

Guia em etapas, da primeira execução local até a operação do site no ar. Cada etapa depende só das anteriores.

Requisitos: **Node 22+**, **Python 3.11+** e **Git**.

---

## Etapa 1 — Clonar

```bash
git clone https://github.com/kuukou/CornerLab.git
cd CornerLab
```

## Etapa 2 — Ver o site com dados de demonstração

```bash
cd apps/web
npm ci
npm run dev:fixtures
```

Abra http://localhost:5173. Os dados são **fictícios** (marcados com `is_fixture`) e servem só para desenvolver a interface. O build de produção se recusa a publicá-los.

## Etapa 3 — Preparar o pipeline

```bash
cd ../../pipeline
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
pytest                                              # cerca de 60 testes
```

## Etapa 4 — Carregar a base real

O histórico vem de um espelho público em CSV dos dados do UFCStats. O espelho é tratado só como dado: nenhum arquivo dele é executado.

```bash
git clone --depth 1 https://github.com/Greco1899/scrape_ufc_stats.git /tmp/mirror

python -m cornerlab_pipeline.cli build \
  --mirror-dir /tmp/mirror \
  --revision "$(git -C /tmp/mirror rev-parse HEAD)" \
  --db ../data/db/cornerlab.sqlite \
  --out ../data/published \
  --overrides ../data/overrides/fighter_links.csv \
  --confirmations ../data/upcoming/confirmations.csv \
  --aliases ../data/upcoming/aliases.csv

python -m cornerlab_pipeline.cli verify --dir ../data/published --forbid-fixture
```

O que acontece em cada passo:

1. **Validação:** cada célula do CSV é conferida. Linhas ambíguas, como homônimos sem desambiguação, vão para a quarentena em vez de entrar na base.
2. **Banco:** `data/db/cornerlab.sqlite` recebe a carga. Uma queda de mais de 1% em relação à carga anterior bloqueia a publicação, e as mudanças em lutas já existentes ficam registradas na tabela `changes`.
3. **Cards anunciados:** são lidos da Wikipédia, e o arquivo de confirmações (cada linha com fonte) é aplicado por cima. Se a Wikipédia falhar, os cards anteriores são mantidos.
4. **Snapshot:** são gerados os JSONs em `data/published` e o `manifest.json`, com o sha256 de cada arquivo.

`data/db` e `data/published` ficam fora do Git em `main`. Em produção, eles vivem no branch `data`.

## Etapa 5 — Ver o site com a base real

```bash
cd ../apps/web
npm run dev
```

## Etapa 6 — Conferir antes de enviar

```bash
# Interface
cd apps/web && npm run lint && npm run typecheck && npm test && npm run build

# Pipeline
cd ../../pipeline && ruff check . && pytest && bandit -q -r cornerlab_pipeline -ll && pip-audit --skip-editable
```

O CI repete tudo isso e ainda audita os workflows (zizmor), procura segredos (gitleaks), roda o CodeQL e testa as políticas do banco.

---

## Como o site entra no ar

```
push em main ──────────────────────────────────────────┐
Data refresh (06:17 e 18:17) ─► branch data ─► hook ───┼─► Cloudflare Pages faz o build
Deploy a cada 28 h ─────────────────────────► hook ────┘     (baixa o snapshot do branch data,
                                                               confere sha256 e is_fixture)
```

- **Integração Git da Cloudflare:** root `apps/web`, build `npm ci && npm run build`, saída `dist`, `NODE_VERSION=22`. Antes do build, `scripts/fetch-snapshot.mjs` baixa o snapshot do branch `data` e verifica a integridade.
- **Deploy hook:** o segredo `CLOUDFLARE_DEPLOY_HOOK` no GitHub permite que os workflows peçam um novo build.
- **Prévias desligadas:** pushes no branch `data` não geram builds próprios.

## Operação do dia a dia

### Forçar um deploy agora
GitHub → **Actions → Deploy a cada 28 h → Run workflow**, com **force** marcado.

### Atualizar os dados agora
GitHub → **Actions → Data refresh → Run workflow**. Se houver mudança, o site se reconstrói sozinho em seguida.

### Troca de luta que a Wikipédia ainda não mostra
Adicione uma linha em `data/upcoming/confirmations.csv` com a ação `substituir`, `adicionar`, `remover` ou `nota`, sempre com o link https da notícia. Depois faça o commit e rode **Data refresh**.

### Lutador anunciado aparece como "sem dados"
Se ele já lutou no UFC, o problema é a grafia do nome. Adicione uma linha em `data/upcoming/aliases.csv` com o id dele no UFCStats. Se é estreante, o "sem dados" está correto.

### Homônimo em quarentena
Adicione uma linha em `data/overrides/fighter_links.csv` com o atleta correto e a justificativa.

### Voltar o site para uma versão anterior
Cloudflare → projeto **cornerlab** → **Implantações** → escolha a versão → **Rollback**.

Mais runbooks em [operations.md](operations.md).

---

## Configuração da conta (uma vez)

Os ajustes que só o dono da conta pode fazer (MFA, proteção do branch, permissões do Actions etc.) estão no checklist passo a passo de [security.md](security.md#checklist-de-configuração).
