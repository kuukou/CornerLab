# Fontes de dados

## UFCStats (fonte primária)

| Item | Situação |
| --- | --- |
| Conteúdo | Estatísticas oficiais de lutas do UFC (FightMetric): eventos, cards, resultados, médias de carreira, histórico por lutador |
| Acesso | Público, sem autenticação, **somente HTTP** |
| `robots.txt` | `User-agent: * / Allow: /` (verificado em 03/12/2026) |
| Termos de uso | O site não publica termos próprios. O conteúdo é da Zuffa/UFC; os termos do UFC.com se aplicam por extensão |
| Uso no CornerLab | Não comercial, com atribuição e link para a página original em cada perfil |

### Como coletamos

- Robô identificado (`CornerLabBot/0.1 (+https://github.com/kuukou/CornerLab)`).
- Intervalo mínimo de 1,5 s entre requisições, backoff em 429/5xx, no máximo ~420 páginas por execução.
- Escopo sob demanda: eventos futuros + 6 concluídos recentes + perfis dos lutadores desses cards. Sem varredura completa do histórico.
- Uma execução diária e uma extra após os eventos de sábado.

### Pendências antes de qualquer uso comercial

- Consultar a Zuffa/UFC sobre licenciamento de dados estatísticos.
- Avaliar fornecedores licenciados (ex.: Sportradar, Stats Perform) se houver monetização.

## Fotos de atletas

Não usadas. Fotos oficiais têm direitos de imagem e copyright. A interface foi desenhada com tratamento tipográfico para não depender de imagem. Se forem adicionadas, só com licença documentada aqui.

## Rankings oficiais

Ainda não integrados. Os rankings ficam no UFC.com, que exige avaliação de termos separada. Até lá a interface não mostra ranking.

## Fontes avaliadas e não adotadas

| Fonte | Motivo |
| --- | --- |
| Datasets estáticos do Kaggle | Desatualizados, sem proveniência por registro |
| Sherdog / Tapology | Termos restritivos para coleta automatizada; usar só como referência manual de checagem |
| APIs pagas | Custo incompatível com a fase atual; reavaliar na expansão |

## Limitações conhecidas

- O UFCStats lista o **vencedor primeiro** em eventos concluídos; o corner oficial não é exposto de forma confiável. Por isso o contrato usa lados `a`/`b`, nunca vermelho/azul oficiais.
- O histórico por lutador cobre lutas no UFC (e algumas organizações incorporadas). O cartel profissional inclui outras organizações.
- Estreantes aparecem com médias `0.00` na fonte; o pipeline converte para `null`.
