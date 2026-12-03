<p>
  <img src="apps/web/public/favicon.svg" width="44" height="44" alt="" />
</p>

# CornerLab

**Combat intelligence platform.** Estatísticas, comparações e análises de lutadores do UFC com dados reais, rastreáveis e verificados antes de cada publicação.

**No ar:** https://cornerlab-9op.pages.dev

[![CI](https://github.com/kuukou/CornerLab/actions/workflows/ci.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/ci.yml)
[![CodeQL](https://github.com/kuukou/CornerLab/actions/workflows/codeql.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/codeql.yml)
[![Secret scan](https://github.com/kuukou/CornerLab/actions/workflows/secret-scan.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/secret-scan.yml)
[![Data refresh](https://github.com/kuukou/CornerLab/actions/workflows/data-refresh.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/data-refresh.yml)

---

## O que tem no site

| Área | O que mostra |
| --- | --- |
| **Início** | Evento da semana em destaque, com a luta principal já analisada, e a lista dos próximos eventos |
| **Eventos** | Abas Próximos e Resultados, busca, filtros por tipo e ano; cada card traz a análise estatística de todas as lutas |
| **Lutadores** | Mais de 2.700 atletas com filtro por categoria e ordenação; perfil com médias de carreira, evolução e próxima luta |
| **Comparar** | Dois atletas lado a lado no *tale of the tape* espelhado: medidas, médias e vantagens estatísticas |
| **Metodologia** | Como cada número é calculado e de qual fonte vem |

**Base atual:** cerca de 800 eventos, 9 mil lutas, 2.780 lutadores e 42 mil registros de rounds, desde 1994.

Princípios: nenhum dado inventado; ausência nunca vira zero; nenhuma probabilidade sem validação estatística; segurança garantida no servidor e na infraestrutura.

## Como funciona

```
 GitHub Actions (2x por dia)                                     Cloudflare Pages
 ┌───────────────────────────────────────────────────────┐      ┌───────────────────────┐
 │ espelho CSV (histórico) ─┐                            │      │ React + TS + Vite     │
 │ Wikipédia (cards)       ─┼─► validação ─► SQLite ─►   │ hook │ lê /data/*.json       │
 │ confirmações com fonte  ─┘   quarentena   snapshot ───┼─────►│ CSP, HSTS, só leitura │
 │                                          (sha256)     │      └───────────────────────┘
 │                              branch `data` (histórico versionado)
 └───────────────────────────────────────────────────────┘
```

Não há servidor permanente nem banco exposto ao navegador. O site é estático e lê um snapshot JSON com assinatura sha256, publicado no branch `data`. Detalhes: [docs/architecture.md](docs/architecture.md).

## Começando

Requisitos: Node 22+ e Python 3.11+.

```bash
git clone https://github.com/kuukou/CornerLab.git && cd CornerLab

# Site com dados de demonstração
cd apps/web && npm ci && npm run dev:fixtures   # http://localhost:5173
```

O passo a passo completo está em **[docs/getting-started.md](docs/getting-started.md)**: rodar com a base real, carregar o banco, publicar, atualizar um card e forçar um deploy.

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `apps/web` | Interface (React 19, TypeScript, Vite 8, Tailwind 4, ECharts 6) |
| `apps/web/src/design-system` | Tokens de cor, tipografia, movimento e temas |
| `pipeline` | Fontes, validação, banco SQLite, métricas e publicação (Python) |
| `data/upcoming` | Confirmações de cards (cada linha com fonte) e apelidos de nomes |
| `data/overrides` | Desambiguação de homônimos |
| `data/fixtures` | Dados **fictícios** para desenvolvimento; bloqueados em produção |
| `supabase` | Migrações PostgreSQL com RLS forçado e testes de acesso (fase 3) |
| `.github/workflows` | CI, auditorias de segurança, carga de dados e deploys |
| `docs` | Guias, arquitetura, segurança, design system, fontes e operação |

## Automação

| Rotina | Quando |
| --- | --- |
| Carga de dados e publicação no branch `data` | 06:17 e 18:17 (Brasília) |
| Novo build do site | Logo após cada carga que muda a base, e a cada 28 h como garantia |
| CI: lint, tipos, testes, build, auditoria de dependências, bandit, zizmor, RLS | Todo push e PR |
| CodeQL e varredura de segredos (gitleaks) | Push, PR e semanal |
| Atualização de dependências (Dependabot) | Semanal |

## Documentação

| Guia | Para quê |
| --- | --- |
| [Começando](docs/getting-started.md) | Passo a passo: rodar, carregar dados, publicar, operar |
| [Segurança](docs/security.md) | Modelo de ameaças, controles, auditoria e checklist de configuração |
| [Operação](docs/operations.md) | Rotinas, backups, restauração e runbooks |
| [Fontes de dados](docs/data-sources.md) | De onde vem cada dado e restrições de uso |
| [Metodologia](docs/methodology.md) | Fórmulas das métricas |
| [Arquitetura](docs/architecture.md) · [ADRs](docs/adr) | Decisões técnicas |
| [Design system](docs/design-system.md) | Tema, tipografia, movimento e filtros |
| [Roadmap](docs/roadmap.md) | Próximas fases |
| [Changelog](CHANGELOG.md) | O que mudou em cada etapa |

Contribuições: [CONTRIBUTING.md](CONTRIBUTING.md). Vulnerabilidades: [SECURITY.md](SECURITY.md).

## Aviso

Projeto independente, sem vínculo com o UFC, a Zuffa LLC ou a FightMetric. As marcas pertencem aos seus titulares.

## Licença

**Todos os direitos reservados.** O código está público só para consulta: reutilizá-lo depende de autorização por escrito. Os dados de luta vêm de fontes de terceiros e não fazem parte dessa declaração. Ver [LICENSE](LICENSE).
