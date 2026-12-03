# Metodologia — CornerLab Engine

## Camadas de informação

| Camada | Exemplo | Marcação na UI |
| --- | --- | --- |
| Dado objetivo da fonte | SLpM 4,52; altura 178 cm | `Fonte` |
| Indicador calculado | Diferencial de striking, taxa de finalização | `Calculado` |
| Padrão observado | "Maior vantagem de envergadura do card" | Destaques, sempre com amostra |
| Hipótese / previsão | Probabilidade de vitória | **Não publicado** até cumprir os critérios abaixo |

Regras: ausência é `null` e aparece como "—"; nada é imputado; toda média mostra o tamanho da amostra por perto.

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
