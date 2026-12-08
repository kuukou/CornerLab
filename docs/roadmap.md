# Roadmap

| Etapa | Escopo | Estado |
| --- | --- | --- |
| 1. Pesquisa e arquitetura | Stack, fontes, decisões, ADRs | Concluída |
| 2. Identidade visual | Design system, temas, telas principais revisadas em desktop e mobile | Concluída (v1) |
| 3. Fundação segura | Pipeline com staging e guardas, RLS e testes, workflows endurecidos, cabeçalhos | Concluída no código; configurações de conta pendentes ([security.md](security.md#configurações-manuais-obrigatórias)) |
| 4. MVP funcional | Home, diretório, perfil, eventos, cards anunciados com análise por luta, comparador, carga automática, insights descritivos | No ar: base histórica completa + cards futuros (Wikipédia + confirmações) |
| 4.1. Observabilidade | Comprovante público de build, verificação de deploy, integridade do snapshot, disponibilidade, amostra de imagens, alertas no Actions | Implementado no PR #16; produção validada pelo monitor após o deploy |
| 4.2. Fight Intelligence v1 | Diferenças descritivas por área, forma recente e janelas de volume com amostras explícitas | Implementado no PR #17 (sem probabilidades) |
| 4.3. Data Lab v1 | Ranking exploratório e filtros por categoria, ano da última luta, mínimo de amostra e métricas históricas; índice compacto verificado | Implementado no PR #18 |
| 5. Inteligência avançada | Ajuste por oposição, dados por round, modelo de probabilidade validado | Próxima |
| 6. Expansão | Outras organizações, Data Lab | Futuro |

## Próximos passos após a auditoria de produção

1. **PR #17 — Fight Intelligence:** implementado; evoluir com dados por round somente quando a fonte oferecer duração e contexto completos.
2. **PR #18 — Data Lab:** implementado; próximo passo é validar cobertura de métricas e manter desempenho em produção.
3. **PR #19 — Watchlist:** favoritos locais no navegador e acesso rápido às próximas lutas; sem login neste estágio.
4. Concluir configurações manuais de segurança de conta e executar teste de restauração do snapshot.
5. Continuar curadoria de fotos, verificação de cards e testes de regressão das fontes; estudar backup externo em R2 (depende de credenciais).
