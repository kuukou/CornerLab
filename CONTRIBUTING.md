# Contribuindo

1. Crie um branch a partir de `main` (`feat/…`, `fix/…`, `data/…`, `docs/…`).
2. Rode localmente antes de abrir PR (configuração do ambiente em [docs/getting-started.md](docs/getting-started.md)):
   - `cd apps/web && npm run lint && npm run typecheck && npm test`
   - `cd pipeline && ruff check . && pytest && bandit -q -r cornerlab_pipeline -ll`
3. Abra o PR. O CI precisa passar: frontend, pipeline, auditoria dos workflows, banco/RLS, CodeQL e varredura de segredos.
4. Registre mudanças relevantes no [CHANGELOG.md](CHANGELOG.md).

## Regras

- **Design**: só tokens do design system (`bg-surface`, `text-muted`, `text-xl`…). Nada de cores ou tamanhos soltos. Ver [docs/design-system.md](docs/design-system.md).
- **Dados**: nenhum valor fictício fora de `data/fixtures`. Ausência é `null`, nunca `0`.
- **Segurança**: nada de `dangerouslySetInnerHTML`, `eval` ou HTML vindo de fonte externa. Actions novas são fixadas por SHA e com `permissions` mínimas.
- **Commits**: imperativo e curto (`Adiciona filtro por categoria`).
