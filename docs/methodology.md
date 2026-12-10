# Metodologia — CornerLab Engine

## Camadas de informação

| Camada | Exemplo | Marcação na UI |
| --- | --- | --- |
| Dado objetivo da fonte | SLpM 4,52; altura 178 cm | `Fonte` |
| Indicador calculado | Diferencial de striking, taxa de finalização | `Calculado` |
| Padrão observado | "Maior vantagem de envergadura do card" | Destaques, sempre com amostra |
| Hipótese / previsão | Probabilidade de vitória | **Não publicado** até cumprir os critérios abaixo |

Regras: ausência é `null` e aparece como "—"; nada é imputado; toda média mostra o tamanho da amostra por perto.

## Médias de carreira (recalculadas)

Calculadas pelo CornerLab a partir das estatísticas por round, só com lutas no UFC que têm estatística e duração conhecida (`pipeline/cornerlab_pipeline/export.py`). Mesmas definições do UFCStats:

| Métrica | Fórmula |
| --- | --- |
| Golpes conectados/min | golpes significativos acertados ÷ minutos de luta |
| Precisão no striking | acertados ÷ tentados |
| Golpes absorvidos/min | acertados pelo adversário ÷ minutos |
| Defesa no striking | 1 − acertados pelo adversário ÷ tentados pelo adversário |
| Quedas/15 min | quedas conectadas ÷ minutos × 15 |
| Precisão de quedas | quedas conectadas ÷ tentadas |
| Defesa de quedas | 1 − quedas do adversário ÷ tentativas do adversário |
| Finalizações tentadas/15 min | tentativas ÷ minutos × 15 |

Minutos de luta = rounds completos pela duração do formato (ex.: 3 × 5 min) + tempo do round final. Conferência na carga inicial: Khabib Nurmagomedov 4,10 / 48% / 1,75 / 65% / 5,32 quedas — idêntico ao UFCStats. Pequenas diferenças em outros atletas vêm de lutas sem estatística ou formato sem limite de tempo, que ficam fora das médias.

Uma linha de round inválida descarta todas as estatísticas daquela luta: média nunca usa luta parcial.

## Indicadores da fase 1

Implementação: `pipeline/cornerlab_pipeline/metrics.py` (gravado no snapshot) e `apps/web/src/lib/metrics.ts` (catálogo de exibição).

| Indicador | Definição | Observações |
| --- | --- | --- |
| `ufc_fights` | Lutas concluídas (vitória, derrota, empate, NC) no histórico da fonte | Base de amostra |
| `finish_rate` | Vitórias por KO/TKO ou SUB ÷ vitórias | `null` sem vitórias |
| `finished_rate` | Derrotas por KO/TKO ou SUB ÷ derrotas | `null` sem derrotas |
| `striking_differential` | SLpM − SApM | `null` sem lutas concluídas; não ajustado por oposição |
| `recent_form` | Até 5 resultados mais recentes | Ordenado por data |
| `avg_final_round` | Média do round em que as lutas terminaram | Não é duração média |

### Vantagem em comparações

Para cada métrica com direção definida (`higherIsBetter`), o lado com valor melhor recebe destaque. Empate, ausência de dado ou métrica neutra (altura, idade, envergadura) não geram vantagem. Isso é **descritivo**: não significa favoritismo.

### Cuidados de interpretação

- Médias de carreira não são ajustadas por nível de oposição nem por categoria.
- Com menos de 5 lutas no UFC, a interface avisa que a amostra é pequena.
- Volume alto não implica striking superior (precisão, defesa e adversários importam).

## Fight Intelligence v1 — leitura de confronto (PR #17)

A análise aparece na comparação completa e, de forma condensada, nos **cards de lutas futuras** quando os dois atletas têm perfis identificados. É um recurso **descritivo**, alimentado unicamente pelo snapshot validado; nenhum dado novo ou modelo preditivo é consultado pelo navegador.

- **Diferenças de carreira**: reutiliza o catálogo `METRICS` (mesmos números, formatos, definição e sentido de comparação). Só destaca diferenças quando **ambos têm pelo menos 5 lutas concluídas no UFC**. Valores iguais, nulos ou inválidos não recebem vantagem. As três diferenças de maior contraste normalizado pelo limite visual da própria métrica são exibidas, **até duas de striking e duas de grappling**; esse contraste só decide o espaço da interface e **não é pontuação de qualidade, chance de vitória ou ajuste estatístico**.
- **Amostras**: a comparação informa a quantidade de lutas UFC de cada atleta. As médias de carreira podem usar menos lutas quando a fonte não tem dados completos por round; não assumimos que todas contribuíram.
- **Recorte recente**: conta vitórias, derrotas, empates e no-contests nas **últimas cinco lutas concluídas com data**, excluindo lutas agendadas e IDs duplicados. Sem data, a luta não entra na janela cronológica.
- **Variação de volume (3 + 3)**: usa o número de golpes significativos **conectados por luta** e o de **quedas conectadas por luta** nas últimas 3 lutas datadas contra as 3 anteriores. Só mostra uma métrica se houver **ao menos 2 valores numéricos em cada grupo de 3**; `null` nunca vira zero. A comparação é **do atleta consigo mesmo**, não entre os oponentes, não mede evolução causal e não normaliza tempo, categoria ou força dos rivais. A contagem pode variar apenas porque a luta teve duração diferente.
- **Temporalidade**: em um evento passado, não mostramos a nova análise como se as estatísticas atuais existissem antes daquela luta. A ferramenta não reconstrói séries históricas com estado `as of`; por isso, a inclusão em cards é limitada a lutas ainda sem resultado.
- **Limitações**: médias não ajustadas por oposição; nenhuma probabilidade, previsão por round ou recomendação de aposta. Os indicadores provêm do histórico registrado na fonte, com suas possíveis lacunas.

Implementação e testes: `apps/web/src/lib/fightIntelligence.ts`, `apps/web/src/lib/fightIntelligence.test.ts` e `apps/web/src/components/fight/FightIntelligence.tsx`.

## Data Lab — rankings exploratórios (PR #18)

O Data Lab (`/laboratorio`) usa um **índice compacto gerado durante o build** exclusivamente a partir dos perfis já presentes no snapshot validado. Nenhuma métrica nova é estimada, e a página não consulta 2.780 perfis individualmente: usa apenas `/lab/index.json`, servido no mesmo domínio. O índice contém IDs, nomes, categorias, datas de atividade, lutas/vitórias UFC e as **dez métricas de carreira já publicadas** (`METRICS`). Cada perfil precisa corresponder ao índice do snapshot e passar pelo SHA-256 declarado no manifest antes de entrar no índice.

- **Ordenação:** rankings descritivos, do maior para o menor por padrão; **golpes absorvidos por minuto (`sapm`) é menor primeiro**. Empates são desempatados por nome/ID, não por outra habilidade.
- **Elegibilidade:** mínimo configurável de **5, 10 ou 20 lutas concluídas no UFC**, com exclusão explícita de `null`. Para **taxa de vitórias antes da decisão**, exige adicionalmente **pelo menos três vitórias UFC**, pois o denominador é o número de vitórias, não de lutas.
- **Categoria:** refere-se à categoria registrada **atualmente no perfil**, que não necessariamente representa a categoria de todas as lutas da carreira.
- **Ano:** filtra exclusivamente o **ano da última luta registrada do atleta**. **NÃO** recalcula SLpM, precisão, defesa, quedas ou finalizações para aquele ano. Esses indicadores são de carreira UFC e só mudam quando a fonte republica os perfis.
- **Barras:** mostram magnitude numérica das médias; não representam confiança, probabilidade, qualidade do oponente nem pontuação geral. A única métrica com valores positivos e negativos (`diff`) mostra números sem barras.
- **Amostra real das médias:** o filtro usa número de lutas UFC no histórico. As médias de carreira podem ser calculadas sobre menos lutas, caso existam estatísticas de round ausentes. Essa limitação aparece visivelmente na página.
- **Consistência:** o frontend valida o JSON e confere data de geração, SHA-256 do índice e contagem total contra o manifest público; o monitor de produção também testa o arquivo e rejeita índices ausentes, duplicados ou defasados. Não há dados de demonstração em produção.
- **Desempenho:** página carregada sob demanda (route split), com um único arquivo estático e renderização de **30 linhas por vez** no ranking; não requer dependência externa nem servidor adicional.

Arquivos centrais: `apps/web/scripts/build-data-lab.mjs`, `apps/web/src/data/labSchema.ts`, `apps/web/src/lib/dataLab.ts`, `apps/web/src/pages/DataLabPage.tsx` e `scripts/check_production.py`.

## Watchlist — favoritos locais (PR #19)

A Watchlist fica em `/watchlist` e usa apenas `localStorage` no navegador, sem login, banco de favoritos, cookies ou telemetria. Somente IDs hexadecimais de lutadores presentes no formato do snapshot são gravados (limite de 100), não nomes, estatísticas ou dados pessoais. A seleção pode desaparecer ao limpar os dados do navegador e não é sincronizada entre dispositivos.

Os favoritos podem ser adicionados e removidos em perfis e no diretório. A página consulta o índice normal de atletas, sem baixar todos os perfis, e os detalhes de **no máximo 12 eventos futuros** para encontrar lutas anunciadas com `a_id` ou `b_id` igual ao favorito. **Nomes parecidos não são tratados como identidade confirmada.** Eventos concluídos e lutas com resultado não aparecem como futuros.

O calendário continua sujeito a mudanças. A Watchlist não envia notificações, não oferece atualização push nem promete cobertura de eventos além dos 12 consultados. Eventos com falhas de rede são sinalizados, sem apagar os favoritos; IDs fora do snapshot atual permanecem guardados para recuperação futura.

## Contexto de oposição e encerramentos (PR #20)

A seção **Histórico e adversários** no perfil dos lutadores mostra dois recortes descritivos adicionais do histórico público do UFC:

- **Round de encerramento:** contabiliza somente lutas com método **KO/TKO ou SUB** e round final válido entre 1 e 5. Vitórias e derrotas são separadas. Decisões, empates, NC e métodos desconhecidos **não** são tratados como KO/TKO ou finalização em algum round; ficam em contadores separados. O round mostrado é o de término, **não a produção de golpes ou quedas daquele round**. Não existe distribuição de estatísticas por round nos perfis publicados hoje.
- **Cartel dos adversários antes da luta:** para até **cinco oponentes distintos e recentes com ID e data confirmados**, são consultados seus perfis públicos, aproveitando o cache existente. A análise conta apenas resultados UFC datados do oponente com data **estritamente anterior** à luta do atleta estudado. Lutas no mesmo dia são conservadoramente excluídas, pois não há horário ou ordenação temporal confiável. Resultados posteriores ou sem data também não entram. Nenhuma associação por semelhança de nome.
- **Interpretação:** um cartel prévio de 0 V / 0 D pode representar estreia no UFC, não um atleta sem carreira profissional. Oponentes com histórico indisponível não geram pontuações fictícias. Cartel UFC anterior **não é nota da força da oposição**, e não existe estimativa de vitória, aposta ou ajuste causal.
- **Desempenho:** a consulta adicional só é acionada quando o perfil é aberto, com limite de cinco perfis de adversários. Sem API externa, dependência nova, alteração de banco ou ETL. Dados incompletos recebem estado informativo, nunca zeros fabricados.

A implementação usa `apps/web/src/lib/oppositionContext.ts` com testes contra vazamento de dados de lutas futuras, duplicatas, métodos desconhecidos e adversários sem ID.

## Comparador — contexto dos adversários (PR #26)

O comparador de dois lutadores inclui os cartéis UFC históricos de **até três adversários distintos recentes por atleta**, usando os mesmos perfis e as verificações de identidade da seção de oposição do PR #20. O objetivo é dar contexto descritivo sem produzir uma nota de dificuldade, uma classificação da qualidade dos rivais ou previsão de resultado.

- Seleção: apenas lutas concluídas, datadas, com IDs exatos de rival e sem repetições do mesmo adversário; nenhuma busca aproximada por nome.
- Reconstrução temporal: o cartel do rival usa somente confrontos UFC com data estritamente anterior ao encontro. Lutas no mesmo dia, posteriores ou sem data não entram no recorte.
- Transparência: um rival com zero lutas anteriores no UFC recebe `0 V / 0 D, n=0`; falha de consulta ou incompatibilidade de ID aparece como histórico indisponível e **não** como zero.
- Recursos: no máximo seis perfis adicionais por comparação, carregados sob demanda após selecionar ambos os atletas. O cache do snapshot existente é reutilizado, sem nova API ou dependência.
- Dados: somente leitura, nenhuma modificação de médias, ETL, banco, manifest assinado ou probabilidades.

Implementação: `apps/web/src/lib/compareOpposition.ts`, `apps/web/src/components/fight/CompareOpposition.tsx` e testes `compareOpposition.test.ts`.

## Estatísticas históricas por round (PR #21)

A base SQLite versionada no branch `data` já possui `round_stats` por lutador, confronto e round. O PR #21 exporta esses registros comprovados no campo opcional `fights[].rounds` dos perfis, sem coletar dados extras nem reprocessar médias já publicadas.

- **Dados observados:** golpes significativos conectados/tentados e recebidos, quedas conectadas/tentadas e sofridas, knockdowns, tentativas de finalização e segundos de controle — quando presentes no espelho de UFCStats.
- **Integridade contra duplicatas:** se o SQLite contiver mais de um registro para o mesmo atleta, luta e round, todo esse round é descartado da exportação; os valores conflitantes nunca são sobrescritos silenciosamente. Como a publicação exige sequência completa até o round de término, uma luta com esse round ambíguo não exibe um histórico parcial. Isso não altera as métricas de carreira nem os dados persistidos no banco.
- **Completude:** somente rounds com registro dos dois atletas e totais básicos válidos entram na seleção. Um confronto só mostra a sequência de rounds se os números forem contíguos de R1 até o round de encerramento conhecido. Sequências parciais são ocultadas integralmente: nenhuma lacuna é preenchida com 0.
- **Apresentação:** tabela por confronto no perfil do atleta, separada das médias de carreira. `null` aparece como travessão; 0 significa registro explícito de zero. Número por round **não é taxa por minuto**.
- **Temporalidade:** esse é o histórico após a publicação dos resultados e não um feed golpe a golpe durante a luta. Para atualizações ao vivo é preciso um canal diferente, com provedor autorizado, timestamp, qualidade e contrato de publicação independentes.
- **Retrocompatibilidade:** `rounds` é opcional no Zod do frontend; snapshots anteriores não deixam de carregar. Novos dados continuam assinados no manifest e sujeitos às guardas de publicação.

## Fight Intelligence 2.0 — leitura histórica de golpes por round (PR #30)

Na comparação completa, a seção **Golpes conectados por round** apresenta a média descritiva de golpes significativos registrados nos rounds 1, 2 e 3, separadamente para cada atleta. A base são **até cinco lutas concluídas e datadas mais recentes**, e cada round só aparece se houver **pelo menos duas observações numéricas válidas**.

Uma luta só entra no cálculo quando seu histórico de rounds é contínuo de R1 até o round final registrado e está presente no snapshot verificado. Confrontos futuros, IDs duplicados, sequências incompletas, `null`, valores negativos e dados não finitos são excluídos das respectivas métricas. **Zero registrado é zero real, ausência não vira zero.**

- Cada round informa `n`, o número de lutas que contribuíram para aquela média; `n` pode variar entre os rounds por término da luta ou dados ausentes.
- Os números são **contagens por round**, não normalizadas por tempo efetivo, adversário ou categoria e **não comparam necessariamente as mesmas lutas** entre R1 e R3. Não há interpretação causal, modelo preditivo nem previsão de desempenho.
- Não é feed ao vivo. Cards compactos permanecem enxutos: o detalhamento extra só aparece na comparação completa.
- Sem endpoint externo, dependência, mudança de pipeline ou recálculo do snapshot histórico.

Implementação: `verifiedRoundVolume` em `apps/web/src/lib/fightIntelligence.ts` e apresentação em `FightIntelligence.tsx`. Testes cobrem rounds completos, amostras mínimas, `null`, zero real e confrontos futuros.

## Próximos indicadores (fase 4–5)

- Ajuste por oposição (média dos adversários enfrentados nas mesmas métricas).
- Evolução por round a partir das páginas de detalhe de luta.
- Perfis de estilo (striker/grappler) como classificação inferida, rotulada como tal, com regra explícita.

## Probabilidades: critérios de publicação

Nenhuma probabilidade aparece na interface antes de:

1. **Separação temporal**: treino só com lutas anteriores à data da luta prevista; features calculadas "as of" cada data (sem vazamento).
2. **Backtesting** rolling-origin em ao menos 3 anos fora da amostra.
3. **Referências**: superar modelos base (frequência da categoria, diferença de cartel, Elo simples).
4. **Métricas**: log loss e Brier score menores que as referências; acurácia não é critério suficiente.
5. **Calibração**: curva de confiabilidade e ECE documentados; recalibração (isotônica/Platt) se necessário.
6. **Incerteza**: intervalos via bootstrap exibidos junto com a estimativa.
7. **Granularidade**: estimativas por round só com dados por round; nada minuto a minuto sem base.

Simulações ilustrativas, se existirem, serão rotuladas como tal e visualmente distintas de previsões.


## Fight IQ 2.0 — simulador explicável (PR #49)

**Natureza:** índice heurístico experimental de desempenho relativo, não previsão calibrada, probabilidade de vitória ou odd. Executado **apenas após clique** em “Simular chances” na home, card ou comparador. Usa os perfis UFC já publicados, sem API de aposta, coleta nova ou modelo treinado.

### Sinais e pesos fixos

| Indicador de carreira | Peso | Escala da diferença | Melhor direção |
| --- | ---: | ---: | --- |
| Golpes significativos conectados/min | 1,20 | 5,00 | Maior |
| Golpes significativos absorvidos/min | 1,00 | 5,00 | **Menor** |
| Precisão dos golpes | 0,80 | 0,35 | Maior |
| Defesa dos golpes | 0,90 | 0,35 | Maior |
| Quedas por 15 min | 0,80 | 4,00 | Maior |
| Defesa de quedas | 0,90 | 0,35 | Maior |
| Finalizações tentadas por 15 min | 0,50 | 2,00 | Maior |
| **Vitórias nas últimas cinco lutas** (opcional) | **0,65** | 1,00 | Maior |

Os sete primeiros vêm das médias históricas de carreira. O oitavo sinal só participa se **ambos** possuírem cinco últimas lutas concluídas e datadas, cada uma com vitória ou derrota. A agenda, NC, empate, data ausente e IDs duplicados não são convertidos em vitória/derrota; se uma janela de cinco for ambígua, o sinal recente é omitido **para ambos**. Usa-se vitórias/5, sem atribuir força ao oponente.

Exige-se pelo menos cinco lutas UFC registradas por atleta e pelo menos **cinco** indicadores de carreira válidos em ambos. Métricas faltantes não recebem zero nem peso no denominador. Cada diferença é (A − B) / escala e limitada a [−1, 1], com sinal invertido apenas quando menor é melhor. Multiplica-se pelo peso; o índice A é `arredondar(50 + 20 × (soma das contribuições / soma dos pesos), 1 casa decimal)`, e B = 100 − A. Consequentemente os dois valores somam 100%, cada um entre 30% e 70%. **Esses limites não representam faixas de incerteza calibradas.**

Na UI, os três sinais de maior contribuição absoluta aparecem com o nome favorecido e os **valores reais dos dois lados**. Um painel expansível apresenta todos os indicadores, dados e pesos. Os destaques indicam **influência na fórmula**, não causalidade nem qualidade da oposição.

**O que ainda não modelamos:** força dos adversários, categoria e época de cada luta, estilo e vantagens de matchup, idade, envergadura, lesões, ajustes por qualidade amostral ou incerteza. Os sete sinais de carreira derivam do snapshot atual; portanto **não se deve usar o simulador atual para afirmar previsões históricas feitas antes de uma luta antiga**. A posterior publicação de probabilidades depende de reconstrução de features as-of, backtesting temporal, calibração e comparação com baselines descritos acima. Nenhum desses passos foi concluído neste PR.

Implementação: `apps/web/src/lib/matchupSimulator.ts`, UI: `apps/web/src/components/fight/ChanceButton.tsx`, testes: `apps/web/src/lib/matchupSimulator.test.ts`.

## Backtesting temporal do Fight IQ — protocolo de pesquisa (PR #50)

A ferramenta `scripts/fight_iq_backtest.py` lê em **modo somente leitura** o banco SQLite histórico versionado no branch `data`. Não utiliza os indicadores de carreira já consolidados do snapshot atual para avaliar confrontos de épocas anteriores — isso introduziria informação posterior à luta.

**Reconstrução ponto no tempo:** Para cada combate datado, as métricas de carreira (volume, absorção, precisão, defesas, quedas e tentativas de finalização) são recalculadas exclusivamente com as lutas UFC que ocorreram em **datas estritamente anteriores**. Lutas realizadas na mesma data são avaliadas como um lote e só entram no histórico depois de todas as previsões daquele dia. Entradas sem duração, estatísticas bilaterais completas ou rounds contíguos não alimentam os totais de carreira. Elas ainda contam no histórico de resultados UFC. Não se imputam nulos como zeros.

**Orientação e alvo:** A fonte muitas vezes ordena o vencedor como `a_id`. Para impedir que isso vaze o rótulo, o avaliador ordena os IDs dos atletas lexicograficamente **sem consultar o vencedor**; só depois estabelece se esse lado venceu. Empates, no-contests e resultados sem vencedor identificado não entram nas métricas de acerto.

**Paridade com a heurística:** Aplica as sete diferenças normalizadas, pesos fixos e inversão de golpes absorvidos da versão Fight IQ 2.0. A forma recente (vitórias nas últimas cinco lutas) só entra se ambos tiverem cinco resultados decididos, não nulos, de datas estritamente anteriores. O resultado 30–70% é convertido para fração **apenas para avaliar sua capacidade de classificação/calibração**, não para declararmos probabilidades válidas na interface.

**Divisão temporal:** Avalia os **três últimos anos civis completos** separadamente, sem embaralhar dados nem treinar com observações futuras. Uma transformação logística regularizada (Platt) pode ser ajustada para cada ano usando **somente exemplos de anos anteriores**; se o treino tiver menos de 100 exemplos ou apenas uma classe, a calibração desse ano é marcada como indisponível. Cada ano precisa de pelo menos 30 combates elegíveis. O baseline disponível nesta primeira execução é 50% fixo; outros baselines (Elo e categoria) ainda são necessários.

**Métricas:** Brier score, log loss e erro esperado de calibração (ECE, cinco faixas), por ano e agregados, com contagem e tabela de confiabilidade. A saída JSON inclui o SHA-256 exato do banco utilizado, números excluídos e justificativa das limitações. **Se os dados forem insuficientes, o status será `insufficient_data`, sem inventar índices ou alegar aprovação.** O mapeamento calibrado jamais substitui o simulador no site automaticamente.

**Reprodutibilidade:** O workflow `Fight IQ historical research` roda em push para `main` quando o protocolo muda e manualmente via `workflow_dispatch`. Faz fetch **somente leitura** do branch `data`, verifica integridade, executa testes de vazamento, produz resumo do GitHub e disponibiliza o artefato `fight-iq-temporal-backtest.json` por 30 dias. Não publica dados de atletas, modelos ou arquivos no site.

**Próximas condições para uso preditivo real:** comparar também com Elo e referências por categoria; repetir em janelas temporais e eras diferentes; tratar diferenças de categoria/oposição, mudança de peso e qualidade da amostra; relatar intervalos de incerteza; verificar estabilidade, grupos e ECE por período. **A execução desta pesquisa nunca define `production_probability_approved=true`.**


## Fight IQ — Elo, histórico da oposição e intervalos de incerteza (PR #51)

Pesquisa **offline** no mesmo conjunto de lutas elegíveis do backtest temporal. Nenhum número de probabilidade é enviado ao frontend e a publicação do simulador existente permanece intacta.

- **Referência Elo histórica:** todo estreante começa com 1500 pontos; diferença de 400 pontos corresponde a odds Elo de 10:1; cada vitória/derrota atualiza com **K=24** e empate com 0,5. No-contest não altera Elo. Não usa resultados profissionais de outras organizações, odds externas ou rankings posteriores. As atualizações de todos os combates de uma mesma data só são aplicadas **depois** que todas as previsões daquele dia foram registradas; evita vazamento de resultados da mesma noite. O lado da previsão é escolhido por ID, nunca pelo campo `a_id` que pode indicar o vencedor na fonte.
- **Contexto da oposição:** a dificuldade histórica é uma média do **Elo de cada adversário imediatamente antes de confrontá-lo**, para as lutas anteriores a cada previsão. Não utiliza o Elo atual de um rival antigo nem a vitória que acontece no próprio dia da previsão. O indicador experimental ajusta o índice Fight IQ em no máximo **±5 pontos percentuais** por `0,05 × tanh((médiaA − médiaB)/200)`, limitado a 30–70%, e volta ao índice original se algum lado não tem histórico suficiente. Isso **não demonstra** que oponentes com Elo mais alto signifiquem uma probabilidade calibrada.
- **Comparação justa:** baseline 50%, Elo puro, Fight IQ 2.0, índice com oposição e Fight IQ calibrado são avaliados nos **mesmos confrontos datados e elegíveis**, sem selecionar subconjuntos favoráveis. Todos usam informação exclusivamente anterior à luta; a calibração Platt é treinada apenas com anos anteriores ao holdout.
- **Intervalos:** aplicamos **bootstrap de 1.000 repetições**, semente fixa 20261210, com reamostragem em blocos por **data** e estratificação por **ano**, calculando o IC95% da **diferença de Brier Score** pareada entre métodos. Trata-se de incerteza sobre a comparação da qualidade dos métodos, **não** de um intervalo de chances para um atleta individual. Se o IC95% inclui zero, não é possível sustentar superioridade clara nesse recorte. Os intervalos não corrigem automaticamente problemas de dependência histórica, seleção de amostra ou alterações na base; são evidência exploratória.
- **Critérios de aprovação:** a pesquisa não muda o status `production_probability_approved: false`. Elo e pesos da oposição foram escolhidos previamente e **não otimizados por resultado**. Ainda faltam validação externa, estabilidade entre categorias/eras, sensibilidade de K/pesos, estudo de disponibilidade histórica e incerteza apropriada para probabilidades individuais.

Os números são reexecutados pelo workflow `Fight IQ historical research` contra o SQLite versionado no branch `data`; o relatório JSON inclui métricas por ano, agregadas e intervalos. Sem dependências pagas e sem alterações de banco.


## Por que o Fight IQ fica quase sempre perto de 50%? Diagnóstico e revisão experimental (PR #52)

O índice atual usa **50 + 20 × (soma ponderada de diferenças normalizadas / soma dos pesos)** e limita o resultado a 30–70%. Como grande parte das diferenças normalizadas em volume, defesa e quedas é pequena e há cancelamento de sinais, os valores se concentram mecanicamente perto de 50%. Isso **não é uma consequência de calibração estatística**: os limites de ±20 pontos foram fixados de forma heurística e não representam incerteza mensurada.

Em 2023–2025, o primeiro backtest no banco real identificou **611 de 613 índices brutos entre 40% e 60%**. Apenas mudar a escala (por exemplo, multiplicar por três) produziria números mais extremos sem evidência de acerto, e por isso **não foi aplicado ao site**.

A pesquisa PR #52 acrescenta dois modelos candidatos, reconstruídos estritamente com as estatísticas **anteriores** a cada luta:
- **Logístico por indicador:** diferenças normalizadas individualmente dos sete indicadores e da forma recente quando disponível, usando regressão logística L2 (penalização 0,07, 600 iterações, taxa 0,7). Variáveis faltantes entram como entrada neutra *apenas para o treino*, sem gerar zeros fictícios na interface; elegibilidade original de cinco métricas permanece.
- **Logístico por indicador + Elo:** o mesmo vetor com Elo pré-luta, congelado por dia. O histórico de oponentes posterior ao confronto não entra.

Ambos aprendem parâmetros **somente de anos anteriores** e são avaliados nos mesmos confrontos em 2023, 2024 e 2025. A análise mostra distribuição das estimativas, fração entre 40–60%, Brier, log loss e IC95% pareado por data de evento contra IQ calibrado e Elo. Os hiperparâmetros são fixos e não há seleção com informação do holdout.

**Regra de não promoção:** o candidato somente recebe aprovação *de pesquisa* se superar IQ com Platt em Brier e log loss **em cada um dos três anos**, além de possuir IC95% superior de diferença Brier abaixo de zero. Em qualquer caso, `production_probability_approved` permanece **false** até avaliação externa, baselines por categoria, sensibilidade temporal e intervalos de previsão individuais. Nenhuma alteração automática ou oculta no modelo público.


## Correção conservadora da escala do índice — validação simétrica (PR #53)

A pesquisa individualizada da PR #52 **não superou** o Fight IQ com calibração Platt em 2023–2025 (Brier agregado 0,24210 contra 0,23966). Sua taxa de índices no intervalo 40–60% foi 99,18%, e o gate de pesquisa permaneceu fechado. **O modelo supervisionado por indicador não substituiu o simulador.**

Uma rota mais simples e interpretável é **aprender somente a inclinação** da transformação do índice original, sem intercepto: `novo = sigmoid(slope × logit(original))`. Isso preserva rigorosamente 50% para empates e `simular(A,B) = 100 − simular(B,A)`, invariância importante para a ordem arbitrária das lutas. O parâmetro `slope` é ajustado somente com resultados UFC de anos anteriores ao recorte de teste, com regularização em direção a 1, e avaliado nos mesmos eventos dos outros métodos.

O gate de pesquisa exige que o índice simétrico supere o original em **Brier e log loss em cada um dos três anos**, e que o IC95% pareado por evento de sua diferença de Brier exclua zero no sentido favorável. A inclinação precisa permanecer entre 0,5 e 4. **Mesmo passando o gate, isso não comprova probabilidade de vitória validada**; só permite estudar uma escala de vantagem relativa com erro histórico menor. Não existe alteração automática da interface ou das estatísticas da produção.


## Fight IQ — índice com contraste histórico revisado (PR #54)

**Diagnóstico confirmado:** a fórmula anterior `50 + 20 × média ponderada dos sinais` comprimia os confrontos perto de 50%, independentemente da separação visual desejada: **611 das 613 avaliações históricas de 2023–2025 ficaram entre 40% e 60%**. Não havia justificativa estatística para aumentar arbitrariamente o multiplicador 20 ou chamar os percentuais de probabilidades.

**Ajuste publicado no índice experimental:** calculamos a mesma média ponderada de carreira e a forma recente (dados ausentes continuam excluídos). O índice original, arredondado a 0,1 ponto percentual, é convertido em `p`, e a escala passa a ser:

`p_ajustado = clamp(sigmoid(2,408016 × logit(p)), 0,30, 0,70)`

O **único novo parâmetro**, `2,408016`, foi estimado no backtest temporal usando apenas lutas UFC **anteriores a 2023**, na mesma fonte histórica identificada por SHA-256 `73b0e26ffd652e2c74ca16ee9fad99bc19f585c820fd04a75a0e31c0f8e788e6`. Está congelado no frontend como `pre2023-symmetric-v1` e **não é retreinado por visitante ou card**. Sem intercepto, o resultado de A contra B é o complemento do resultado de B contra A, e igualdade de dados resulta em 50/50.

**Pesquisa 2023–2025, 613 lutas elegíveis:** Brier original **0,24355**, Elo K24 **0,24782**, índice com escala simétrica **0,23724**, Platt com intercepto **0,23966**. A inclinação foi estimada de novo apenas em períodos precedentes antes de cada ano de teste (**2,408016 / 2,444645 / 2,538367**, respectivamente). Os três anos apresentaram melhora individual em Brier e log loss contra o índice original. Diferença pareada de Brier = **−0,006303**, IC95% por reamostragem de datas **[−0,008942, −0,003562]**. A fração dos índices no intervalo 40–60% caiu de **99,67%** para **84,83%** sem introduzir adversários fictícios ou resultados futuros.

**Limitações relevantes:** o ECE de cinco faixas **piorou** de 0,02930 para **0,03260**, mesmo com melhor Brier/log loss. O método continua concentrado, não foi testado externamente, não estima lesões, categorias, forças de oposição com efeito causal, nem fornece intervalo de chance individual. A comparação dos candidatos foi exploratória e a decisão de adotar a escala foi tomada após examinar 2023–2025; portanto, esses mesmos anos **não constituem uma validação externa final independente da seleção do modelo**. Os percentuais expostos permanecem um **índice relativo de desempenho**, NÃO chances reais de vitória ou odds. O `production_probability_approved` da pesquisa permanece `false`.

**Guardas:** mínimo de 5 lutas para cada atleta e 5 métricas de carreira compartilhadas; dados faltantes não são zero; barra soma 100%; limite conservador 30–70; clique exigido. A escala pode ser retirada ou revista quando avaliações verdadeiramente futuras e independentes mostrarem regressão. Código `apps/web/src/lib/matchupSimulator.ts`; reprodução em `scripts/fight_iq_backtest.py` e `scripts/fight_iq_discrimination.py`; evidência <https://github.com/kuukou/CornerLab/actions/runs/48567082587>.


## Evolução dos lutadores — histórico verificado e interface (PR #55)

Os perfis agora apresentam **Evolução do atleta**, e a página de comparação mostra o **Momento dos atletas**. Nenhuma previsão nem pontuação do Fight IQ é alterada. Utilizamos exclusivamente `FighterProfile.fights` do snapshot UFC já validado pelo pipeline, sem coleta adicional, novas dependências ou valores imputados. Somente lutas **concluídas e datadas** entram nos recortes; registros com `fight_id` repetido são deduplicados, sem mutar o perfil original. Próximas lutas não contam.

- **Últimas cinco lutas:** cartões em ordem cronológica, resultado, adversário, data e método quando registrado; placar V/D/E/NC. A sequência de vitórias ou derrotas é contada a partir do resultado **mais recente**, até encontrar uma luta de resultado diferente; empate/NC não é convertido em vitória.
- **Explorador interativo:** golpes significativos conectados/recebidos, quedas conectadas e tentativas de finalização, com gráficos históricos por **luta** e tabela acessível dos mesmos valores. Dados ausentes interrompem a linha e aparecem como `—`, não como zero. Uma estatística só recebe gráfico com ao menos duas observações válidas.
- **Tendência de volume:** últimas cinco lutas concluídas e datadas vs. cinco anteriores do **mesmo lutador**, com no mínimo três números observados em cada uma das duas janelas. Diferença = média recente − média anterior. A classificação é **apenas de volume por luta**, não per-minute nem evolução causal: nocaute precoce e rounds longos podem distorcer médias. Receber menos golpes é rotulado como favorável apenas **nessa medida isolada**. Caso haja menos de dez lutas ou três valores por período, a tendência não é exibida.
- **Rounds:** nas últimas cinco lutas, considerar apenas sequências de rounds completas e contíguas até o round de encerramento registrado, com golpes conectados e recebidos disponíveis. Um round precisa de pelo menos **duas** lutas observadas; reportamos o número de observações para cada round. A média de R3, por exemplo, só inclui lutas que efetivamente alcançaram R3. Nenhum round inexistente é preenchido.
- **Comparação:** o card de momento apresenta resultados recentes, sequência e tendências de volume **separadamente para cada atleta**, com link para o painel completo. Não mistura datas independentes em uma tendência head-to-head e não altera o simulador experimental de chances.
- **Acessibilidade e custo:** abas métricas de 44px+ clicáveis e `aria-pressed`, gráficos ECharts já integrados com renderer SVG carregado sob demanda, tabelas equivalentes para leitura sem mouse e motion reduzido conforme as preferências existentes. Sem novos serviços, sem persistência de dados privados.

Os testes do frontend verificam data/ordem, deduplicação, dados nulos vs zero real, amostra e janelas, sequência, seleção das métricas, a integridade dos rounds e os links de comparação. Aumentar volume bruto por luta **não indica necessariamente melhora técnica nem chance de vencer**.
