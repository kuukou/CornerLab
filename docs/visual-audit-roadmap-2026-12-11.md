# CornerLab — auditoria visual e plano de evolução
**Data:** 2026-12-11  
**Escopo:** identidade do cabeçalho, design system, controles compartilhados, página inicial, eventos, perfis, comparação e Meu Corner.  
**Princípio:** consistência editorial > quantidade de efeitos. Preservar octógono/lutadores aprovados, Archivo, vermelho/azul semânticos, dados, Firebase e Live protegido.

## Achados confirmados no código

| Pri. | Achado | Evidência | Ação e resultado |
| --- | --- | --- | --- |
| P0 | Contraste de CTA insuficiente no tema escuro | `--c-accent: #ed4051` e `--c-on-accent: #ffffff` — razão de contraste WCAG ~3,85:1; hover `#ff6372` ~2,88:1 | Criar cores semânticas específicas para fundos de ação e hover, preservando o destaque de texto e os tons dos corners. Teste automático exige >=4,5:1 em tema claro/escuro, vermelho/azul. |
| P1 | Densidade de brilho em destaque | `.corner-hero` com duas manchas de cor, pseudo-elemento animado infinitamente, `.corner-action` com sombra saturada a 72%, `.corner-surface` sempre azulada | Reduzir intensidade de gradientes, suavizar elevação e remover a animação ambiente permanente; manter microinterações de escolha, carregamento e transições. |
| P1 | Filtros e opções muito compactos | `ChipGroup` e `Segmented` usavam `min-h-10` (40px) e estilos de seleção diferentes | Padronizar 44px (`min-h-11`), contraste visual, hover discreto e rolagem horizontal local no controle segmentado. |
| P1 | Botão secundário inconsistente | `Button` quiet sem fundo definido e sem borda interativa; várias páginas têm estilos próprios | Melhorar quiet, acrescentar ghost para ações discretas, manter principal e foco visível; regra semântica de contraste global cobre CTAs existentes. |
| P2 | Estados vazios competindo visualmente com ação principal | `EmptyState` sempre usa acento vermelho como preenchimento do ícone | Ícone neutro, reservando cor principal para decisões importantes. |
| P2 | Espaçamento dobrado no Fighter Dossier | O wrapper externo tinha `mb-5` e aninhava `SectionHeader` com `mb-6` | Usar a propriedade `action` de `SectionHeader` e compartilhar alinhamento correto. |
| P2 | Documentação visual desatualizada | Regras antigas de tokens, raios e uso do azul não representam as mudanças recentes | Atualizar diretrizes de ações acessíveis e identidade do logo; manter esta auditoria rastreável no GitHub. |

## Paleta de ação, comprovável por testes

A cor de *marca* continua independente da cor de fundo dos botões. Os tokens de ação usam **texto branco com contraste WCAG AA**:

| Tema / preferência | Fundo de ação | Hover | Contraste mínimo |
| --- | --- | --- | --- |
| Escuro / vermelho | `#b82f42` | `#a8262d` | ~5,96:1 |
| Claro / vermelho | `#a8262d` | `#92212f` | ~7,05:1 |
| Escuro / azul | `#2f5e9e` | `#244d85` | ~6,53:1 |
| Claro / azul | `#2f5e9e` | `#244d85` | ~6,53:1 |

Requisitos de contraste relativos a texto comum; medidas anteriores não devem ser interpretadas como conformidade WCAG de toda a aplicação.

## Critérios visuais por área

**Home / Event Center:** uma ação principal por bloco, status contextual discreto, cards legíveis, sem criar estatísticas ou estados Live fictícios.  
**Fight IQ:** vermelho e azul distinguem lados, nunca favoritismo; não acrescentar cor decorativa às métricas.  
**Lutadores / Data Lab:** conservar cartões móveis, ordenação e tabelas densas no desktop; não esconder medidas ausentes.  
**Meu Corner / autenticação:** controles consistentes, sem modificar preferências ou favoritos, preservando foco por teclado e mensagens de erro.  
**Header:** preservar imagem original dos lutadores em octógono e nome CORNER azul / LAB vermelho; sem reinserir banner neon.

## Próximas prioridades recomendadas (após esta entrega)

1. **Testes reais de screenshots e overflow** em 360 × 800, 768 × 1024 e 1440 × 900, em claro/escuro. Os testes Vitest de classes e DOM não substituem um browser com viewport controlada.
2. **Inventário automatizado de componentes**: migrar estilos repetidos de botões, campos, chips e badges encontrados em páginas para componentes compartilhados, em PRs pequenos, para evitar regressões.
3. **Aferição de desempenho**: LCP, CLS, foco, contraste e tempo de renderização dos gráficos com base no build publicado; decidir melhorias a partir de medições, não números inventados.
4. **Acabamento de dados e charts**: escala dos rótulos, legendas, lacunas, prioridades de leitura e estados vazios. Não redesenhar comparações com cor ou score sem precisão.

## Verificação e limites

Esta etapa combina leitura dos arquivos reais do repositório com CI (lint, typecheck, testes, build, CodeQL, dependency review e secret scan) e monitor de produção. É uma auditoria de **implementação**; não implica uma inspeção pixel a pixel de telas que não foram capturadas no navegador.

**Não alterado:** fontes de dados, cálculos do Fight IQ, autorização de login, preferências, favoritos, coletor ou feed Live.
