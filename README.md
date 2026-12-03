<p>
  <img src="apps/web/public/favicon.svg" width="44" height="44" alt="" />
</p>

# CornerLab

**Combat intelligence platform.** Estatísticas, comparações e análises de lutadores do UFC com dados reais, rastreáveis e verificados antes de cada publicação.

[![CI](https://github.com/kuukou/CornerLab/actions/workflows/ci.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/ci.yml)
[![CodeQL](https://github.com/kuukou/CornerLab/actions/workflows/codeql.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/codeql.yml)
[![Data refresh](https://github.com/kuukou/CornerLab/actions/workflows/data-refresh.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/data-refresh.yml)

---

## O que é

- **Fight Center** — dois atletas lado a lado: medidas, médias de carreira, vantagens estatísticas e histórico recente.
- **Fighter Intelligence** — perfil completo com estatísticas, evolução luta a luta, formas de encerramento e fontes.
- **Events** — cards anunciados e resultados, com acesso direto à comparação de cada luta.
- **Metodologia aberta** — toda métrica explica de onde vem e se é dado da fonte ou cálculo do CornerLab.

Princípios inegociáveis: nenhum dado inventado, ausência nunca vira zero, nenhuma probabilidade sem validação estatística, e segurança implementada no servidor, no banco e na infraestrutura — não em botões escondidos.

## Arquitetura em uma imagem

```
             GitHub Actions (agendado)                       Cloudflare Pages
 ┌──────────────────────────────────────────────┐        ┌──────────────────────┐
 │ COLETA → VALIDAÇÃO → NORMALIZAÇÃO → STAGING  │        │  Frontend estático   │
 │  (sem escrita no repo)                       │        │  React + TS + Vite   │
 │                 │ artefato verificado         │        │  /data/*.json        │
 │                 ▼                             │ build  │  (somente leitura)   │
 │ PUBLICAÇÃO → branch `data` (versionado) ─────┼───────►│  CSP + HSTS + WAF    │
 └──────────────────────────────────────────────┘        └──────────────────────┘
```

Sem backend permanente, sem banco exposto ao navegador na fase 1. Detalhes em [docs/architecture.md](docs/architecture.md).

## Onde está no ar

- GitHub Pages: https://kuukou.github.io/CornerLab/ (após ativar Pages com origem "GitHub Actions")
- Cloudflare Pages: após configurar os segredos do ambiente `production` (ver [docs/security.md](docs/security.md))

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `apps/web` | Interface pública (React 19, TypeScript, Vite, Tailwind 4, ECharts) |
| `apps/web/src/design-system` | Tokens, escala tipográfica, temas claro e escuro |
| `pipeline` | Coletores, validação, métricas e publicação (Python 3.11+) |
| `data/fixtures` | Dados **fictícios** para desenvolvimento — bloqueados em produção |
| `supabase` | Migrações PostgreSQL com RLS e testes de acesso não autorizado |
| `.github/workflows` | CI, CodeQL, varredura de segredos, coleta e deploy |
| `docs` | Arquitetura, segurança, design system, fontes, metodologia, operação |

## Rodando localmente

Requisitos: Node 22+, Python 3.11+.

```bash
# Interface com dados de demonstração
cd apps/web
npm ci
npm run dev:fixtures          # http://localhost:5173

# Pipeline
cd pipeline
pip install -e ".[dev]"
pytest
python -m cornerlab_pipeline.cli collect --out ../data/published --recent-events 2
cd ../apps/web && npm run dev # agora com os dados coletados
```

## Documentação

- [Arquitetura e decisões técnicas](docs/architecture.md) · [ADRs](docs/adr)
- [Segurança: modelo de ameaças, controles e riscos residuais](docs/security.md)
- [Design system](docs/design-system.md)
- [Fontes de dados e restrições de uso](docs/data-sources.md)
- [Metodologia do CornerLab Engine](docs/methodology.md)
- [Operação: backups, restauração e runbooks](docs/operations.md)
- [Roadmap](docs/roadmap.md)

## Aviso

Projeto independente, sem vínculo com o UFC, a Zuffa LLC ou a FightMetric. Marcas pertencem aos seus titulares. Todos os direitos reservados sobre o código, salvo indicação em contrário.
