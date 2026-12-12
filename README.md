<div align="center">

<img src="apps/web/public/brand/cornerlab-header.webp" alt="CornerLab — octógono com dois lutadores, CORNER azul e LAB vermelho" width="520" />

# CORNERLAB

**Combat intelligence. Dados reais, leitura clara e contexto para cada confronto.**

Plataforma independente para explorar eventos do UFC, acompanhar lutadores, comparar estatísticas e investigar o histórico por trás de cada luta.

[**Explorar plataforma**](https://cornerlab-9op.pages.dev) · [**Comparar lutadores**](https://cornerlab-9op.pages.dev/comparar) · [**Data Lab**](https://cornerlab-9op.pages.dev/laboratorio) · [**Metodologia**](https://cornerlab-9op.pages.dev/metodologia)

[![CI](https://github.com/kuukou/CornerLab/actions/workflows/ci.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/ci.yml)
[![CodeQL](https://github.com/kuukou/CornerLab/actions/workflows/codeql.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/codeql.yml)
[![Secret scan](https://github.com/kuukou/CornerLab/actions/workflows/secret-scan.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/secret-scan.yml)
[![Production monitor](https://github.com/kuukou/CornerLab/actions/workflows/production-monitor.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/production-monitor.yml)
[![Data refresh](https://github.com/kuukou/CornerLab/actions/workflows/data-refresh.yml/badge.svg)](https://github.com/kuukou/CornerLab/actions/workflows/data-refresh.yml)

**React 19** · **TypeScript** · **Vite 8** · **Tailwind CSS 4** · **ECharts 6** · **Python** · **SQLite** · **Cloudflare Pages**

</div>

---

> **Continuidade do projeto para futuras conversas e agentes:** [AGENTS.md](AGENTS.md) · [Estado, decisões e integrações já testadas](docs/continuity.md). Consulte esses registros antes de solicitar uma configuração ou repetir um diagnóstico já realizado.

## O projeto

O **CornerLab** transforma o histórico de lutas do UFC em uma experiência editorial e interativa. Em vez de apresentar um número sem contexto, a plataforma procura explicar **o que aconteceu**, **quais métricas favorecem cada atleta** e **quais limites os dados têm**.

| Exploração | Inteligência e personalização |
| :--- | :--- |
| **[Eventos](https://cornerlab-9op.pages.dev/eventos)** — calendário, cards, resultados e análises por confronto. | **[Fight IQ](https://cornerlab-9op.pages.dev/comparar)** — comparação visual premium e simulador experimental com fatores explicados. |
| **[Lutadores](https://cornerlab-9op.pages.dev/lutadores)** — busca, categorias, perfis, fotos quando disponíveis e estatísticas de carreira. | **Evolução do atleta** — últimas cinco lutas, sequências, tendências entre períodos e desempenho por round. |
| **[Comparar](https://cornerlab-9op.pages.dev/comparar)** — *tale of the tape*, striking, wrestling e finalizações lado a lado. | **[Data Lab](https://cornerlab-9op.pages.dev/laboratorio)** — rankings exploratórios, recortes e filtros por indicador e amostra. |
| **[Watchlist](https://cornerlab-9op.pages.dev/watchlist)** — acompanhe lutadores e veja suas próximas aparições nos cards. | **[Conta](https://cornerlab-9op.pages.dev/minha-conta)** — autenticação e favoritos associados ao usuário; navegação também disponível sem login. |

### Evolução do lutador — além da média de carreira

O perfil oferece uma leitura temporal, com os números já registrados no banco:

- **Linha do tempo:** resultados, adversários, datas e métodos nas cinco últimas lutas concluídas e datadas.
- **Gráficos por luta:** golpes significativos conectados e recebidos, quedas e tentativas de finalização; seleção de métrica e tabela acessível com os mesmos valores.
- **Tendências:** médias das cinco últimas lutas versus as cinco anteriores, apenas com amostra suficiente em ambos os períodos.
- **Por round:** médias de golpes em rounds completos e verificados, com o número real de observações.
- **Comparador:** painel **Momento dos atletas** para entender a trajetória recente de cada lado, sem confundir evolução individual com favoritismo.

Dados ausentes são identificados como ausentes — **não são transformados em zero**. Uma luta mais curta ou um adversário diferente pode alterar o volume por combate; crescimento de volume não é, por si só, evolução técnica.

### Fight IQ — comparação explicável

O simulador é acionado **somente após o clique** e compara sete indicadores históricos de carreira; quando ambos os lutadores têm resultados suficientes, considera também as últimas cinco lutas. O painel mostra **quais indicadores mais influenciaram o índice** e permite consultar os pesos.

A escala do índice foi revisada com um backtest temporal: médias foram reconstruídas usando apenas informações anteriores a cada luta, com comparações frente a Elo e outras referências. Os relatórios da pesquisa estão no workflow **[Fight IQ historical research](https://github.com/kuukou/CornerLab/actions/workflows/fight-iq-research.yml)** e em [docs/methodology.md](docs/methodology.md).

> [!IMPORTANT]
> **O Fight IQ ainda não estima uma probabilidade de vitória cientificamente validada.** Seus percentuais representam um **índice experimental de vantagem estatística**, não odds, garantia de resultado ou recomendação de aposta. Os estudos históricos são exploratórios; validação externa e calibração definitiva continuam pendentes.

### Acompanhamento de eventos e dados ao vivo

A home reúne o evento em destaque, a luta principal, os demais confrontos e os alertas **dentro do site** para lutadores acompanhados. Datas e horários aparecem com a origem e a natureza da informação: horários de luta são estimativas quando não há confirmação específica.

O **CornerLab Live 3.0** acrescenta progresso do card baseado somente em resultados publicados, navegação móvel compacta, links compartilháveis por luta e acompanhamento automático da luta ativa quando houver um feed verificado. A [documentação da experiência](docs/live-3-experience.md) descreve os estados e os testes. A estrutura mantém contratos, verificações de identidade dos confrontos, limites de atualização e proteção contra dados desatualizados. A **[auditoria comparativa de fontes](docs/live-provider-audit.md)** registra limites gratuitos, alternativas documentadas e os bloqueios antes de ativar qualquer integração. **Estatísticas em tempo real só aparecem com uma fonte autorizada, conectada e verificada.** Sem esse feed, o produto utiliza os dados históricos e o estado de disponibilidade — não simula rounds nem inventa contagens ao vivo.

---

## Dados e transparência

O histórico é derivado de um espelho público dos dados do UFCStats; os cards futuros combinam informações públicas de eventos com confirmações registradas e suas fontes. A carga é validada, passa por quarentena em casos ambíguos e gera um snapshot versionado com verificações SHA-256.

**Referência de escala:** na auditoria de produção de **10/12/2026**, o snapshot tinha **2.780 lutadores e 807 eventos**. Esses totais podem mudar conforme a atualização das fontes. Consulte o estado da versão publicada em [`/ops/build.json`](https://cornerlab-9op.pages.dev/ops/build.json).

**Princípios de dados**

1. **Rastreabilidade:** proveniência por perfil, snapshots versionados e arquivos com hash.
2. **Integridade:** contratos compartilhados entre Python/Pydantic e TypeScript/Zod; publicação bloqueada quando dados críticos não passam na validação.
3. **Sem números inventados:** `null` permanece ausente; nenhuma fonte é presumida oficial em tempo real.
4. **Pesquisa responsável:** backtesting com divisões temporais e dados pré-luta, distinguindo estatísticas descritivas de hipóteses preditivas.

Fontes e limites: [data-sources.md](docs/data-sources.md) · [methodology.md](docs/methodology.md).

## Arquitetura

```mermaid
flowchart LR
    A["Fontes públicas de histórico"] --> B["Pipeline Python"]
    C["Cards anunciados + confirmações"] --> B
    B --> D{"Validação e quarentena"}
    D -->|Dados válidos| E["SQLite histórico"]
    E --> F["Snapshots JSON + SHA-256"]
    F --> G[("Branch data")]
    G --> H["Build verificado"]
    H --> I["Cloudflare Pages"]
    I --> J["React + TypeScript + ECharts"]
    K["GitHub Actions: CI e segurança"] -.-> H
    L["Production monitor"] -.-> I
```

O frontend usa arquivos de dados publicados e verificados, sem expor o SQLite histórico ao navegador. Funcionalidades que necessitam de identidade (como a sincronização de favoritos) utilizam autenticação e regras próprias. A camada Live é separada do histórico, **desabilitada sem provedor autorizado**.

| Camada | Tecnologia e responsabilidade |
| --- | --- |
| Interface | React 19, TypeScript estrito, React Router, Vite 8 |
| Design | Tailwind CSS 4, tipografia Archivo, temas e animações com suporte a movimento reduzido |
| Gráficos | ECharts 6 carregado sob demanda, renderização SVG |
| Contratos | Zod no frontend, Pydantic no pipeline |
| Processamento | Python 3.11+, validação, quarentena, métricas e SQLite |
| Entrega | GitHub Actions, snapshots no branch `data`, Cloudflare Pages |
| Autenticação | Firebase Auth; favoritos vinculados ao usuário quando autenticado |
| Pesquisa | Backtesting temporal offline, Elo, Brier score, log loss e diagnósticos de calibração |

Detalhes e decisões: [Arquitetura](docs/architecture.md) · [Design system](docs/design-system.md) · [ADRs](docs/adr).

## Executar localmente

**Requisitos:** Git, Node.js 22+ e Python 3.11+ para o pipeline de dados.

```bash
git clone https://github.com/kuukou/CornerLab.git
cd CornerLab/apps/web

npm ci
npm run dev:fixtures
```

Abra **http://localhost:5173**. Esse modo carrega **dados fictícios identificados para desenvolvimento**; o build de produção bloqueia a publicação de fixtures.

Para trabalhar com a base histórica real, configurar autenticação, reproduzir a carga e publicar, siga o [guia de instalação e operação](docs/getting-started.md). O snapshot de produção não deve ser substituído manualmente por fixtures.

### Qualidade e testes

```bash
# Em apps/web
npm run lint
npm run typecheck
npm test

# Em pipeline, depois de instalar pip install -e ".[dev]"
ruff check .
pytest
```

A pipeline de CI também valida o build, contratos de dados, integridade dos snapshots, regras de acesso ao banco, cabeçalhos de segurança, workflows e dependências. Não é necessário ter chaves de produção para rodar os testes básicos com fixtures.

## Automação e saúde do projeto

| Workflow | Responsabilidade |
| --- | --- |
| [CI](https://github.com/kuukou/CornerLab/actions/workflows/ci.yml) | Lint, tipos, testes frontend e Python, banco/RLS e auditorias |
| [Data refresh](https://github.com/kuukou/CornerLab/actions/workflows/data-refresh.yml) | Atualizações agendadas; mantém dados anteriores quando a carga não é válida |
| [Production monitor](https://github.com/kuukou/CornerLab/actions/workflows/production-monitor.yml) | Compara a revisão publicada, integridade do snapshot, headers e disponibilidade |
| [CodeQL](https://github.com/kuukou/CornerLab/actions/workflows/codeql.yml) | Análise estática de segurança |
| [Secret scan](https://github.com/kuukou/CornerLab/actions/workflows/secret-scan.yml) | Verificação de segredos |
| [Fight IQ historical research](https://github.com/kuukou/CornerLab/actions/workflows/fight-iq-research.yml) | Avaliação histórica reproduzível, sem publicar modelos experimentais automaticamente |

A atualização da base é **automática, mas não instantânea**: depende da disponibilidade e da frequência de atualização das fontes. A autenticação não dá acesso à operação ou ao banco histórico.

## Organização do repositório

| Caminho | Conteúdo |
| --- | --- |
| [`apps/web/`](apps/web) | Site, páginas, componentes, design system e testes de interface |
| [`apps/web/src/lib/`](apps/web/src/lib) | Métricas, Fight IQ, evolução e funções de análise |
| [`pipeline/`](pipeline) | ETL, contratos e cálculos do histórico |
| [`scripts/`](scripts) | Pesquisa temporal, testes de segurança e ferramentas operacionais |
| [`data/upcoming/`](data/upcoming) | Cards e confirmações com fontes |
| [`data/overrides/`](data/overrides) | Correções supervisionadas de identidade |
| [`data/fixtures/`](data/fixtures) | Dados fictícios exclusivamente para desenvolvimento |
| [`supabase/`](supabase) | Migrações PostgreSQL e testes RLS, não banco público exposto |
| [`.github/workflows/`](.github/workflows) | Atualizações, pesquisa, CI, segurança e monitoramento |
| [`docs/`](docs) | Guias e decisões técnicas |

### Documentação

[**Começando**](docs/getting-started.md) · [**Metodologia**](docs/methodology.md) · [**Arquitetura**](docs/architecture.md) · [**Segurança**](docs/security.md) · [**Operação**](docs/operations.md) · [**Fontes**](docs/data-sources.md) · [**Roadmap**](docs/roadmap.md) · [**Changelog**](CHANGELOG.md)

Encontrou dados incorretos ou tem uma proposta? Abra uma [issue](https://github.com/kuukou/CornerLab/issues/new/choose) seguindo os modelos do projeto. Consulte [CONTRIBUTING.md](CONTRIBUTING.md) para contribuir; vulnerabilidades devem seguir o canal privado descrito em [SECURITY.md](SECURITY.md).

---

<div align="center">

**CornerLab** · *Read the fight. Know the data.*

[Plataforma](https://cornerlab-9op.pages.dev) · [Status do build](https://cornerlab-9op.pages.dev/ops/build.json) · [GitHub Actions](https://github.com/kuukou/CornerLab/actions)

<sub>Projeto independente, sem vínculo oficial com o UFC, Zuffa ou FightMetric. Nomes, imagens e marcas pertencem aos respectivos titulares.</sub>

<sub>**Código: todos os direitos reservados.** Publicação no GitHub não concede permissão de reutilização; consulte [LICENSE](LICENSE). Os dados de terceiros seguem suas próprias condições de uso.</sub>

</div>
