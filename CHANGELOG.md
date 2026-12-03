# Changelog

Mudanças relevantes em cada etapa do projeto. Datas no fuso de Brasília.

## Etapa 7 — Organização e auditoria de segurança (03/12/2026)

- Guia passo a passo em `docs/getting-started.md`; README refeito com o estado atual do projeto.
- Checklist de configuração da conta, item por item, em `docs/security.md`.
- Auditoria: npm audit, pip-audit, bandit, gitleaks (histórico completo), zizmor e cabeçalhos HTTP do site no ar.
- Removidos os gatilhos `workflow_run` e o cache npm dos jobs de publicação; `deploy.yml` e `pages.yml` viraram manuais.
- Fixtures de demonstração regenerados para o modelo atual (o CI estava vermelho por isso).
- CI passa a rodar bandit e zizmor em todo push.
- `LICENSE`: todos os direitos reservados (código público só para consulta).
- Templates de issue em formulário (dado incorreto, problema no site, ideia) e canal privado para vulnerabilidades.

## Etapa 6 — Deploy automático (03/12/2026)

- Integração Git da Cloudflare Pages com o snapshot baixado e verificado antes do build.
- Deploy hook disparado após cada carga com mudança e a cada 28 horas.
- Prévias de branch desligadas: o branch `data` não gera mais builds com falha.

## Etapa 5 — Interface refinada (03/12/2026)

- Tema escuro padrão, animações coordenadas e filtros fixos no topo.
- Início com o evento da semana em destaque e a lista dos próximos eventos.
- Eventos com abas Próximos/Resultados, busca e filtros por tipo e ano; datas a definir tratadas.

## Etapa 4 — Cards anunciados (03/12/2026)

- Próximos eventos lidos da Wikipédia, com confirmações de fonte (cada linha com link) e apelidos de transliteração.
- Análise estatística de todas as lutas de cada card anunciado.

## Etapa 3 — Base histórica real (03/12/2026)

- UFCStats passou a bloquear acesso automatizado; a base vem do espelho público em CSV, sem contornar proteções.
- Banco SQLite com histórico de cargas, quarentena, registro de mudanças e guarda contra queda de dados.
- Cerca de 800 eventos, 9 mil lutas e 2.780 lutadores; médias de carreira conferidas com o UFCStats.

## Etapa 2 — Infraestrutura (03/12/2026)

- CI, CodeQL, varredura de segredos, carga agendada e deploy.
- Fundação do banco Supabase com RLS forçado, auditoria e testes de acesso não autorizado.

## Etapa 1 — Fundação (03/12/2026)

- Arquitetura, modelo de ameaças, design system e documentação de operação.
- Pipeline com cliente HTTP seguro, validação, quarentena e snapshot com sha256.
- Interface com design system, temas e telas do MVP.
