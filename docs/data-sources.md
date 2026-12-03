# Fontes de dados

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
