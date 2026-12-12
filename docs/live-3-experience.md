# CornerLab Live 3.0 — experiência de noite de luta

## Entregue nesta etapa

- **Acesso rápido:** o destaque global, quando há luta *verificada* em andamento, abre diretamente o confronto no Event Center usando `?luta=<id>#noite-de-luta`.
- **Card explorável:** todos os confrontos publicados continuam disponíveis. No celular, a navegação é horizontal e compacta; no desktop, vertical. A ordem da navegação é **aproximada**, não um cronograma.
- **Estado da luta selecionada:** a URL identifica um confronto e pode ser compartilhada. Seleções manuais não são substituídas automaticamente por outra luta durante a leitura.
- **Seguir ao vivo:** somente quando uma observação válida identifica *uma* luta em andamento, um botão permite retornar ao acompanhamento automático. Sem feed, a interface não simula este botão nem finge que há combate em andamento.
- **Progresso do card:** barras e contagens usam exclusivamente resultados publicados no snapshot validado. `final` observado por um provedor não conta como resultado histórico oficial.
- **Revalidação de resultados:** cards publicados são consultados novamente a cada 3 minutos na janela próxima do evento e quando o navegador retorna ao primeiro plano. A última versão válida permanece visível se a consulta falhar. Isso atualiza resultados de snapshot, sem transformar essa rotina em telemetria por round.
- **Qualidade da fonte:** verificação de identidade de evento, lados, TTL, sequências e estados conflitantes. Dois combates simultaneamente marcados como `round`/`break` invalidam a atualização inteira; dados ausentes continuam ausentes.
- **Acessibilidade e regressão:** foco por teclado, botões com estado, controles com altura de toque, URL navegável e testes para transições, deep links, ausência de dados e conflitos.

## Condições para a telemetria real

**Nenhuma fonte nova foi ativada.** O feed continua desligado até que uma fonte contratada tenha direitos de redistribuição, identidade reconciliada e latência/qualidade demonstradas em evento real. O próprio site não simula contadores, rounds, vencedor ou início por relógio estimado.

O frontend consulta disponibilidade automaticamente (60s quando ativo/indisponível) e, **somente quando o backend anuncia um provedor elegível**, verifica observações a cada 15s. A proteção de TTL de 90s garante que dados envelhecidos deixam de produzir o estado de Live. Uma mudança para o modo `disabled` elimina as observações.

## Roteiro de verificação

1. Sem fonte: status de indisponibilidade, resultados publicados e cards presentes; zero contagem/tempo inventado.
2. Feed de teste *offline* verificado: apenas uma luta ativa, seleções, botões “Seguir ao vivo” e rotas `?luta=`.
3. Luta com resultado publicado: progresso avança apenas após mudança real no snapshot validado.
4. Fonte velha, não oficial, IDs divergentes ou múltiplos combates ativos: sem Live.
5. CI completo + auditoria de Chromium em cinco larguras e dois temas; merge somente com checks obrigatórios aprovados.

O ambiente de desenvolvimento pode testar observações com fixtures explícitas, sem publicar uma fonte simulada em produção.

Veja também [auditoria de provedores](live-provider-audit.md), [segurança](security.md) e [metodologia](methodology.md).
