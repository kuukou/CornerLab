# Design system

Fonte da verdade: `apps/web/src/design-system/tokens.css` e `index.css`. Componentes usam **somente** os nomes semânticos abaixo, nunca valores soltos.

## Conceito

**Corner vermelho, corner azul.** O vermelho é a cor de marca e também o lado A de toda comparação; o azul aparece apenas como lado B. Fora de comparações, o azul não é usado. Vantagem nunca é comunicada por cor — é comunicada por intensidade (barra sólida e número em destaque contra barra suave e número apagado).

O elemento-assinatura é o **tale of the tape**: comparação espelhada a partir de um eixo central, com barras nascendo do centro. Ele aparece na home (luta principal) e no Fight Center.

## Cor

| Token | Escuro | Claro | Uso |
| --- | --- | --- | --- |
| `bg` | `#0C0D0F` | `#F7F7F5` | Fundo da página |
| `surface` | `#15171A` | `#FFFFFF` | Campos, áreas elevadas discretas |
| `raised` | `#1C1F23` | `#F0F0ED` | Popovers, tooltips, skeleton |
| `line` / `line-soft` | `#2A2E33` / `#22252A` | `#E3E3E0` / `#ECECEA` | Divisórias, trilhos de barra |
| `text` | `#ECEAE6` | `#1E2024` | Texto principal |
| `muted` | `#9A9EA5` | `#5C6168` | Texto secundário |
| `faint` | `#6B7078` | `#8B8F96` | Rótulos, metadados |
| `accent` | `#C8323A` | `#A8262D` | Ação principal, item ativo |
| `side-a` (+ `-soft`) | vermelho | vermelho | Lado A em comparações |
| `side-b` (+ `-soft`) | `#4A78B5` | `#2F5E9E` | Lado B em comparações |

Regras: vermelho em no máximo um elemento de ação por tela; sem gradientes decorativos; sem neon.

## Tipografia

Família única: **Archivo** variável (self-hosted), usando o eixo de largura como recurso de identidade.

| Utilitário | Largura | Uso |
| --- | --- | --- |
| `wdth-condensed` (72) | Condensada | Títulos de página, nomes em destaque, números grandes |
| `wdth-semi` (86) | Semicondensada | Títulos de seção |
| `wdth-normal` (100) | Normal | Texto corrido, tabelas, controles |

Números sempre com `num` (algarismos tabulares).

| Token | Tamanho / entrelinha | Uso |
| --- | --- | --- |
| `text-2xs` | 11 / 16 | Tags, eixos |
| `text-xs` | 12 / 17,6 | Metadados, rótulos |
| `text-sm` | 14 / 21,6 | Tabelas, descrições |
| `text-base` | 16 / 25,6 | Corpo |
| `text-md` | 18 / 25,6 | Destaques em listas |
| `text-lg` | 22 / 28,8 | Subtítulos |
| `text-xl` | 28 / 33,6 | Títulos de seção |
| `text-2xl`–`4xl` | 36–64 | Números e títulos de página |
| `text-display` | clamp(44–92) / 0,92 | Nomes da luta principal |

Medida de leitura: `measure` (68ch).

## Espaçamento e layout

- Base de 4 px (escala Tailwind). Ritmo vertical entre seções: `gap-20` (80 px); dentro de seção: 20–24 px.
- Contêiner: `container-page`, 1216 px máx., margem lateral 20/32 px.
- Alinhamento à esquerda por padrão. Centralização apenas no eixo de comparação.
- Estrutura por linhas e divisórias, não por cards. Card só quando o conteúdo é uma unidade independente.

## Raios e elevação

| Token | Valor | Uso |
| --- | --- | --- |
| `rounded-xs` | 3 px | Tags, chips de resultado |
| `rounded-sm` | 6 px | Botões, campos |
| `rounded-md` | 10 px | Popovers, painéis, estados vazios |
| `shadow-pop` | sombra + contorno | Só elementos flutuantes (tooltip, listbox, prévia) |

## Componentes base (`components/ui`)

`SectionHeader`, `Button` (primary / quiet), `TextLink`, `FormStrip`, `EmptyState`, `Skeleton`, `KindTag` (Fonte x Calculado), `InfoTip`, `Icon` (traço 1,5 px, grade 20 px). Comparação: `TaleOfTheTape`, `MatchupTape`. Lutador: `FighterLink` (com prévia), `FighterPicker` (combobox WAI-ARIA).

## Estados interativos

- Hover em linhas: `bg-hover` (5% do texto). Transição 150 ms.
- Foco: contorno 2 px na cor do texto, offset 2 px, sempre visível no teclado.
- Ativo na navegação: sublinhado de 2 px em `accent`.
- Desabilitado: opacidade 40%.

## Movimento

- Só em resposta a ação (abrir, expandir, trocar valor). Barras animam largura em 300 ms.
- Sem animação de entrada em seções.
- `prefers-reduced-motion` zera transições e desliga animação dos gráficos.

## Gráficos

- ECharts com renderer SVG, cores lidas dos tokens em tempo de execução (respeitam o tema).
- Linhas de 2 px; série secundária tracejada em `faint`. Comparações usam `side-a`/`side-b`.
- Tooltip padrão (`baseTooltip`): superfície `raised`, borda `line`, raio 8 px. Texto da fonte sempre escapado.
- Todo gráfico tem `aria-label` descritivo e um título de seção que diz o que mostra.
- Nunca gráfico para preencher espaço: menos de 2 pontos vira estado vazio.

## Mobile

- Navegação vira menu de disclosure.
- Prévias de lutador (hover) não aparecem em toque; o link funciona direto.
- `InfoTip` abre por toque e fecha ao tocar fora ou com Esc.
- Tabelas largas rolam horizontalmente dentro do próprio contêiner.
- Nomes da luta principal empilham verticalmente abaixo de 640 px.
