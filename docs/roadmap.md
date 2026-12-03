# Roadmap

| Etapa | Escopo | Estado |
| --- | --- | --- |
| 1. Pesquisa e arquitetura | Stack, fontes, decisões, ADRs | Concluída |
| 2. Identidade visual | Design system, temas, telas principais revisadas em desktop e mobile | Concluída (v1) |
| 3. Fundação segura | Pipeline com staging e guardas, RLS e testes, workflows endurecidos, cabeçalhos | Concluída no código; configurações de conta pendentes ([security.md](security.md#configurações-manuais-obrigatórias)) |
| 4. MVP funcional | Home, diretório, perfil, eventos, comparador, carga automática, insights descritivos | No ar com a base histórica completa (banco SQLite a partir do espelho CSV) |
| 5. Inteligência avançada | Ajuste por oposição, dados por round, modelo de probabilidade validado | Próxima |
| 6. Expansão | Outras organizações, Data Lab | Futuro |

## Próximos passos imediatos

1. Acompanhar a primeira semana de cards futuros (Wikipédia + confirmações) e ajustar o parser se necessário.
2. Concluir as configurações manuais do GitHub e da Cloudflare.
3. Validar a primeira coleta real e adicionar recortes de HTML real como testes de regressão.
4. Coletar páginas de detalhe de luta (estatísticas por round, alvo e posição).
5. Data Lab: exploração com filtros por categoria e período.
6. Backup do snapshot em R2.
