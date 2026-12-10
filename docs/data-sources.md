# Fontes de dados

## Cards anunciados: Wikipédia + confirmações com fonte (adotado em 03/12/2026)

| Camada | O que traz | Confiabilidade |
| --- | --- | --- |
| Wikipédia (API oficial, CC BY-SA 4.0) | Eventos agendados, data, local, lutas do card e divisão card principal/preliminares | Boa para a estrutura do card; pode atrasar em trocas de última hora |
| Confirmações (`data/upcoming/confirmations.csv`) | Trocas, inclusões e cancelamentos | Cada linha exige link https da notícia e data. Prevalece sobre a Wikipédia |
| Apelidos (`data/upcoming/aliases.csv`) | Nome usado na fonte → lutador da base | Cada linha com link da página do lutador |

**Por que não o site do UFC:** os termos de uso do UFC.com proíbem robôs, scrapers e o uso do conteúdo para montar bancos de dados. O site pode ser consultado por uma pessoa para conferir uma troca, mas a confirmação registrada aponta para uma notícia pública.

**Exemplo real:** em 03/12/2026 a Wikipédia ainda mostrava Adesanya vs. Magomedov para o UFC Fight Night 295. A troca por Roman Kopylov entrou por confirmação, com duas notícias como fonte, e o nome do evento foi ajustado.

Eventos já agendados mas ainda sem página ou sem lutas confirmadas entram com data e local e aparecem como "Card a definir".

Ligação com a base: nome idêntico (sem acentos e maiúsculas) a um único lutador, ou apelido registrado. Sem isso, o lutador aparece como "sem dados" e a luta fica sem comparação. Nada é ligado por palpite.

Como adicionar uma troca: uma linha em `confirmations.csv` com `evento,acao,lutador_a,lutador_b,substitui,categoria,observacao,fontes,data_confirmacao`. Ações: `substituir`, `adicionar`, `remover`, `nota`. O CI valida o arquivo.

## Fonte em uso: espelho público em CSV do UFCStats (adotada em 03/12/2026)

| Item | Situação |
| --- | --- |
| Repositório | [Greco1899/scrape_ufc_stats](https://github.com/Greco1899/scrape_ufc_stats) |
| Conteúdo | Eventos, resultados, estatísticas por round e medidas de todos os lutadores do UFCStats |
| Volume (carga inicial) | 798 eventos, 8.949 lutas publicadas, 2.774 lutadores, 42.030 linhas de estatística por round |
| Atualização | Mantida pelo autor, normalmente dias após cada evento (última revisão na carga inicial: 22/11/2026) |
| Licença | O código do repositório é GPL-3.0. O CornerLab usa só os arquivos de dados e não executa nada dele |
| Limitação | Sem cards futuros. Sem cartel profissional completo: o CornerLab mostra o **cartel no UFC** |

Como a carga funciona: o workflow **Data refresh** clona o espelho, registra o commit usado, valida cada linha, monta o banco `db/cornerlab.sqlite` e publica o snapshot no branch `data`. O banco guarda o histórico de cargas e cada alteração em resultado já existente (tabela `changes`). Se o espelho parar, a base salva continua íntegra.

### Riscos e mitigação

| Risco | Mitigação |
| --- | --- |
| Terceiro altera ou corrompe os dados | Validação por célula, acertos ≤ tentativas, faixas plausíveis, queda > 1% em eventos/lutas bloqueia a carga, alterações registradas e versionadas |
| Nome ambíguo (dois atletas com o mesmo nome) | Luta vai para a quarentena; correção manual revisada em `data/overrides/fighter_links.csv` |
| Evento ausente no arquivo de eventos | Lutas dele vão para a quarentena (3 eventos na carga inicial) |
| Espelho para de atualizar | Base histórica preservada; avaliar provedor licenciado |


## UFCStats (fonte primária)

| Item | Situação |
| --- | --- |
| Conteúdo | Estatísticas oficiais de lutas do UFC (FightMetric): eventos, cards, resultados, médias de carreira, histórico por lutador |
| Acesso | Público, sem autenticação. Desde dez/2026 redireciona para `https://www.ufcstats.com` |
| `robots.txt` | `User-agent: * / Allow: /` (verificado em 03/12/2026) |
| Proteção anti-robô | **Ativa em 03/12/2026**: as páginas respondem com "Checking your browser… This site requires JavaScript" para clientes automatizados |
| Termos de uso | O site não publica termos próprios. O conteúdo é da Zuffa/UFC; os termos do UFC.com se aplicam por extensão |
| Uso no CornerLab | Não comercial, com atribuição e link para a página original em cada perfil |

### Situação atual: fonte bloqueada para coleta automática

Na primeira execução real (03/12/2026), o UFCStats devolveu uma página de verificação de navegador em vez dos dados. O CornerLab **não contorna** esse tipo de proteção: isso exigiria executar JavaScript remoto num navegador automatizado, o que contraria o princípio de não executar conteúdo remoto e a intenção evidente do site.

O pipeline detecta a verificação (`SourceBlockedError`), encerra com código 5, mantém o snapshot anterior e registra o motivo no log de staging. Nada é publicado.

**Alternativas em avaliação** (decisão do responsável pelo projeto):

| Opção | Prós | Contras |
| --- | --- | --- |
| Espelho público em CSV (ex.: `Greco1899/scrape_ufc_stats` no GitHub) | Gratuito, histórico completo, acessível pelo GitHub | Terceiro não oficial; atualização incerta (sujeito ao mesmo bloqueio); sem eventos futuros; exige checagem de licença e de integridade |
| Provedor licenciado (Sportradar, Stats Perform, API-Sports MMA) | Dado oficial, contrato de uso claro, eventos futuros | Custo; chave de API como segredo |
| Aguardar/contatar o UFCStats | Fonte primária | Sem prazo |
| Importação manual periódica de arquivos validados | Controle total | Perde a autonomia |

### Como coletamos (quando a fonte permite)

- Somente HTTPS (`www.ufcstats.com`); qualquer outro host ou esquema é recusado.
- Robô identificado (`CornerLabBot/0.1 (+https://github.com/kuukou/CornerLab)`).
- Intervalo mínimo de 1,5 s entre requisições, backoff em 429/5xx, no máximo ~420 páginas por execução.
- Escopo sob demanda: eventos futuros + 6 concluídos recentes + perfis dos lutadores desses cards. Sem varredura completa do histórico.
- Uma execução diária e uma extra após os eventos de sábado.

### Pendências antes de qualquer uso comercial

- Consultar a Zuffa/UFC sobre licenciamento de dados estatísticos.
- Avaliar fornecedores licenciados (ex.: Sportradar, Stats Perform) se houver monetização.

## Fotos de atletas

Não usadas nesta versão. A interface foi desenhada com tratamento tipográfico para não depender de imagem.

Caminhos legítimos, caso o responsável pelo projeto decida incluí-las:

| Caminho | Custo | Cuidados |
| --- | --- | --- |
| Wikimedia Commons (CC BY, CC BY-SA, CC0) | Gratuito | Conferir a licença de cada arquivo; exibir autor, licença e link; CC BY-SA exige a mesma licença na imagem; cobertura parcial |
| Licenciamento editorial (Getty Images, agência oficial de fotos do UFC) | Pago | Licença por imagem ou assinatura; uso editorial, não promocional |
| Autorização direta (atleta, empresário, academia) | Variável | Autorização por escrito, guardada com o projeto |
| Fotos próprias em eventos | Gratuito | Direito autoral é seu; respeitar regras do local |

Não usar: fotos do UFC.com (termos de uso e copyright), resultados de buscadores de imagem, redes sociais sem autorização. Em qualquer caso, a imagem só identifica o atleta em contexto informativo, nunca sugere patrocínio ou endosso.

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


## CornerLab Live 2.0 — relatório de provedores (10/12/2026)

A avaliação comparativa atualizada de ESPN (não aprovada para sondagem automatizada), TheSportsDB (v1 gratuita sem granularidade UFC live demonstrada), API-Sports MMA (100 chamadas/dia no plano gratuito; não sustenta polling de 15 s), SportsAPI (trial), e Sportradar (cobertura UFC live/round documentada; requer acesso/licença) está em [live-provider-audit.md](live-provider-audit.md).

**Decisão:** manter Live desativado até existência de direitos de distribuição, credenciais de backend e latência/estatísticas realmente verificadas em evento. A disponibilidade de um endpoint na internet não equivale a autorização de coleta, republicação nem garantia de cobertura.
