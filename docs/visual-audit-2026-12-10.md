# CornerLab — auditoria de responsividade e linguagem visual (2026-12-10)

## Escopo e método

Revisão do código e das marcações da versão pública aberta no navegador conectado (perfil de Charles Oliveira), com matrizes responsivas baseadas nas classes Tailwind. O ambiente de navegador conectado em modo de chat permite ler a página renderizada, **mas não capturar screenshots nem forçar novos tamanhos de viewport**. Portanto, as três resoluções abaixo são **análises de implementação e regressão automatizada, não testes manuais pixel a pixel**. Não afirmar validação visual fotográfica.

| Referência | O que foi revisado | Solução |
|---|---|---|
| 360 × 800 (celular pequeno) | Cabeçalho, perfil longo, tabelas horizontais, Fight IQ, botões compactos, motion | Perfil em abas 2×2, rounds em cards, Fight IQ em três abas curtas, favoritos com alvo de 44px, ícones no menu; efeitos contínuos desativados |
| 768 × 1024 (tablet) | Ocupação horizontal e distribuição de ações | Perfil em 4 abas, rounds em duas colunas, navegação de menu explícita, tipografia responsiva |
| 1440 × 900 (desktop) | Aproveitamento de largura, foco e leitura analítica | Tabelas técnicas completas preservadas, navegação por texto sem ícones redundantes, componentes acessíveis por teclado |

## Achados e intervenções

- **Excesso de scroll em perfis:** sete links de âncora davam acesso a longas seções sempre abertas. Agora quatro abas com seleção por teclado e URL `?visao=`, mantendo compatibilidade inicial com links `#evolucao`, `#historico`, `#fontes` e demais âncoras antigas.
- **Tabela de rounds ilegível em 360px:** cartões resumidos no mobile/tablet; tabela original preservada no desktop. Zero e dado ausente continuam distintos.
- **Favoritos e menu com ícones inconsistentes:** estrela de fonte substituída por SVG coerente com os demais ícones; ícones de navegação apenas no menu compacto, texto no desktop para evitar poluição. O ícone de conta não sugere falsamente status online.
- **Texto secundário pouco legível:** contraste da cor `faint` revisto: aproximadamente 6,2:1 no painel escuro e 5,2:1 no fundo claro. Verificar novamente após alterações de temas futuras.
- **Animação excessiva e custo mobile:** sem animação ambiente infinita nem background fixo abaixo de 768px; mantém feedback de interação e a preferência por movimento reduzido.
- **Autenticação e metodologia visualmente defasadas:** inputs e ações com cantos/alturas coerentes e hierarquia de títulos; créditos fotográficos com divulgação progressiva.
- **Informação inconsistente:** o escopo do cartel no texto da metodologia foi corrigido para corresponder ao campo verificável do perfil (`ufc` ou `professional`). A agenda de futuras lutas não aparece indevidamente no histórico concluído.

## Gate de entrega

CI: lint, typecheck, testes React/Vitest, build de produção e auditorias de dados; CodeQL, dependency review e secret scan. Monitor pós-merge confirma o commit efetivamente implantado, snapshots, fotos, dados e headers.

## Pendente de observação visual humana

Capturas reais de 360px, 768px e 1440px (e verificações de CLS, toque e screenshots) requerem uma sessão de browser com controle de viewport. Asserções JSDOM de classes e DOM não substituem screenshots nem medem overflow real.
