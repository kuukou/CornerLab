# CornerLab: acompanhamento automático sem API paga

## Etapa 1 — estado Live verificável
A página inicial usa o hook existente `useLiveEvent` e o gateway de mesma origem, já preparado no PR #41. Ele descobre automaticamente uma fonte ativa e consulta observações com validação, caso exista uma integração autorizada. Na ausência de fonte, a home mostra indisponibilidade honesta: não presume que uma luta começou por causa do relógio e não inventa golpes, round ou resultados. O histórico publicado não é modificado.

**Limite:** o projeto não tem uma fonte gratuita homologada de estatísticas por round ao vivo. Esta entrega torna o estado Live mais visível, não ativa dados que ainda não existem.

## Etapa 2 — relógio e programação estimada
A home exibe contagem regressiva automática em minuto, somente para evento com início confirmado na tabela `apps/web/src/data/eventTiming.ts`. Ao passar o início previsto, a interface informa que o horário agendado passou; **não** exibe selo AO VIVO sem observação do fornecedor. As janelas de 25–40 minutos por combate continuam estimativas e mudam conforme a ordem real, finalizações, intervalos comerciais e alterações no card.

**Limite:** não existe integração automática homologada para descobrir horários oficiais de todos os próximos eventos. Outros eventos continuam com horário a confirmar. Não usar fontes não autorizadas nem fazer crawling agressivo de APIs não documentadas.

## Critérios para produção
- `npm run lint`, `npm run typecheck`, `npm test`, scans e CodeQL verdes.
- Verificar mobile e desktop sem colidir o card lateral.
- Sem nova chave, conta, serviço pago ou alteração em banco de dados.
- Monitorar deploy após merge antes de declarar a funcionalidade publicada.
