# CornerLab Live — laboratório offline de fontes (PR #24)

Este laboratório identifica **a presença** de campos em uma amostra JSON da ESPN (formato `scoreboard`). Não faz requisições de rede, não executa polling, não salva respostas e não cria/atualiza estatísticas do CornerLab.

## Executar

Requisitos: Node 22+. Use somente uma amostra que você tenha direito de obter e analisar.

```bash
node scripts/live-source-lab.mjs caminho/para/amostra-espn.json
node --test scripts/live-source-lab.test.mjs
```

**Não incluímos links de coleta automática nem scripts para contornar restrições.** Endpoint publicamente acessível não implica permissão de coleta automatizada nem republicação. Enquanto os termos da fonte não forem confirmados, use apenas fixtures sintéticas ou material fornecido com autorização.

O resultado é um resumo de observabilidade: quantos eventos e confrontos possuem IDs, par de competidores identificados, status, relógio, período e alguma chave genérica `statistics`. Ele **não** declara valores de golpes, knockdowns ou quedas, não valida latência e não interpreta `statistics` como estatística confiável. A saída jamais é um feed pronto para produção: `publishable: false` e `live_ready: false`.

## Limites e segurança

- Limite de arquivo: **1 MB**, com truncamento de até 100 eventos e 50 competições por evento.
- Nenhuma chave de API, conexão HTTP, cron, armazenamento de dados pessoais, mudança de status live ou edição de `/data/`.
- IDs de sistemas distintos não são equiparados por nome.
- Ausência de campos não vira zero, métricas observadas não são tratadas como oficiais.
- A PR #22 permanece com `/live/status.json` em `mode: disabled`.

## Próximas etapas

1. Obter autorização/licença clara para um feed gratuito; registrar cobertura e limites antes de qualquer consulta.
2. Com amostra permitida, confirmar se relógio/status são fornecidos durante rounds e se atualizam com regularidade.
3. Revisar os campos efetivamente observados, sem supor equivalência semântica com estatísticas do UFC.
4. Só discutir ingestor periódico ou UI live numa PR posterior, condicionada a direitos de exibição, estabilidade e controles de segurança.

A intenção é permitir investigação local com custo zero **sem criar dependência de APIs pagas**.
