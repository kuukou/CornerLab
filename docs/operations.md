# Operação

## Rotinas automáticas

| Rotina | Quando | Workflow |
| --- | --- | --- |
| Carga do espelho no banco e publicação | Ter–qui às 09:17 e 21:17 UTC; sex–seg às 03:17, 09:17, 15:17 e 21:17 UTC; sem mudança nas fontes, sem commit | `data-refresh.yml` |
| Deploy Cloudflare (Git) | Todo push em `main` | integração Git da Cloudflare |
| Deploy após carga | Logo após cada carga que muda a base | `data-refresh.yml` (segredo `CLOUDFLARE_DEPLOY_HOOK`) |
| Deploy de garantia | A cada 28 horas exatas | `scheduled-deploy.yml` (mesmo segredo) |
| Deploy GitHub Pages (opcional) | Só manual, depois de ativar Pages | `pages.yml` |
| Deploy via API (plano B) | Só manual | `deploy.yml` |
| Monitoramento público de produção | Após cada merge em `main`, a cada 6 horas e manualmente | `production-monitor.yml` |
| Auditoria de elegibilidade das fontes Live | Sexta a segunda, minutos 07 e 37 de cada hora UTC; consulta apenas o calendário do próprio CornerLab e a política local | `live-auto-readiness.yml` |
| Testes, auditorias (npm audit, pip-audit, bandit, zizmor), RLS | Todo push e PR | `ci.yml` |
| Análise estática | Push, PR e semanal | `codeql.yml` |
| Segredos | Push e PR | `secret-scan.yml` |
| Dependências | Semanal | Dependabot |

### Atualização gratuita em fins de semana de luta

O workflow `data-refresh.yml` usa o mesmo espelho público gratuito e o mesmo pipeline de validação, sem incluir APIs pagas, serviço novo ou custos de assinatura. Entre sexta e segunda, consulta a fonte a cada 6 horas; de terça a quinta, a cada 12 horas. Esses horários são **UTC** e o agendamento do GitHub Actions pode atrasar.

**Limites:** frequência da carga não é frequência de atualização da fonte. O espelho pode demorar para publicar resultados, golpes e estatísticas por round. Esta melhoria não constitui transmissão em tempo real, não ativa o feed Live e não garante cobertura durante o round. Não se deve apresentar números antigos como se fossem ao vivo. O deploy automático após nova carga continua dependendo do segredo `CLOUDFLARE_DEPLOY_HOOK` existente; sem ele, o branch de dados atualiza mas o site Cloudflare pode não refletir a carga imediatamente.

## Monitoramento de produção — PR #16

O workflow **Production monitor** (`.github/workflows/production-monitor.yml`) roda **após cada push na `main`** (com 90 s para propagação do deploy), **a cada 6 horas** e manualmente, sem login, token da Cloudflare ou serviço externo pago. Ele consulta apenas a URL pública da plataforma e grava um relatório no **GitHub Actions → Summary**. Falhas de integridade derrubam o check (visível em Actions); a entrega de notificações depende das configurações do GitHub na conta.

Verificações automáticas:

**Adição — integração MMA:** o monitor consulta apenas os endpoints públicos da própria plataforma `/api/live/provider-readiness` e `/api/live/status`. O primeiro verifica se a Cloudflare enxerga o segredo `APISPORTS_MMA_KEY` (sem jamais exibir a chave ou autenticar com a API), e o segundo confirma que as rotas Pages Functions estão ativas, aceitando `disabled` ou um contrato `active` com timestamp válido. Isso não faz requisições ao fornecedor nem altera os dados. Caso a chave desapareça ou a rota vire HTML/404, o monitor informa FAIL sem reiniciar a integração automaticamente.


1. **Aplicação disponível**: resposta HTML na home, marcação React e cabeçalhos de segurança (CSP e `nosniff`).
2. **Versão realmente publicada**: `/ops/build.json` gerado pelo build expõe apenas o SHA do commit, data da build, data/contagens do snapshot e quantidade de registros de fotos embutidos. Não contém credenciais. O monitor compara o SHA à `main`. Descompasso recente recebe aviso durante a janela de até **3 h**; depois vira falha.
3. **Dados públicos íntegros**: verifica que `/data/manifest.json` não é fixture; lê `events.json` e `fighters/index.json`; confere contagens e **SHA-256** desses índices e de uma amostra de detalhes de evento/lutador contra o manifest publicado.
4. **Build x snapshot**: versão e contagens declaradas em `/ops/build.json` devem coincidir com os dados efetivamente servidos.
5. **Atualização**: avisa quando o snapshot tem mais de **96 h** sem nova geração (não equivale necessariamente a erro; a fonte pode permanecer igual) e quando a build tem mais de **54 h**, já que a programação prevê deploy de garantia a cada 28 h.
6. **Fotos**: audita uma pequena amostra rotativa (até **4 arquivos por rodada**) do catálogo com hosts Wikimedia aprovados e tenta miniatura/original. Falhas de CDN/HTTP HEAD geram **aviso**, não erro da plataforma; não testamos visualmente o enquadramento nessa rotina.

Para executar sob demanda: **GitHub → Actions → Production monitor → Run workflow**. O monitor só lê dados; **não publica, não reverte, não altera estatísticas**. A checagem de publicação não usa a aba antiga do dashboard da Cloudflare como evidência de versão atual.

**Runbook — Site fora do ar, dados corrompidos ou SHA de deploy atrasado:**

- Abra o job *Site, snapshot e imagens* e leia a tabela na aba Summary. Identifique se falhou HTTP/CSP, hashes, versão do deploy ou apenas uma URL de imagem.
- Se **SHA divergir após 3 h**, verifique Cloudflare Pages → Deployments (produções recentes e logs). Só refaça o deploy após confirmar que o build usa a `main` e mantém a validação obrigatória do snapshot.
- Se **snapshot divergir do manifest**, não altere os hashes nem a fonte manualmente. Confira o commit do branch `data`, o workflow `Data refresh` e o log de build Cloudflare. A implantação anterior íntegra deve continuar disponível para rollback controlado.
- Se **foto externa falhar**, verifique os créditos do Wikimedia Commons e o catálogo `photos`; o componente mantém o fallback de iniciais, sem afetar números ou navegação.
- O checker usa o catálogo público de imagens apenas para testes e não faz requisições livres a URLs indicadas pelo usuário.

## Data Lab — índice compacto em produção

O `Data Lab` não tem serviço próprio. Durante o mesmo build de Cloudflare que valida e copia o snapshot, `apps/web/scripts/build-data-lab.mjs` percorre os perfis **uma única vez**, confirma SHA-256 do manifest, rejeita duplicatas/mismatches e gera `/lab/index.json`. Não altera os arquivos em `data/published`, não depende de credenciais e não cria novo cron. A CDN mantém o arquivo por até 60 segundos.

O frontend consulta `/lab/index.json` apenas quando o usuário visita `/laboratorio`. Em caso de erro ou divergência com `/data/manifest.json`, o laboratório exibe indisponibilidade, enquanto os demais módulos permanecem intactos. O `Production monitor` passou a checar presença, contagem completa e mesma revisão SHA-256 entre laboratório e snapshot.

Se o monitor indicar **Data Lab FAIL**, confira o log do build Cloudflare por `[lab]`, a existência de `/lab/index.json` na publicação e se o branch `data` está íntegro. Nunca force build com fixtures em produção.

## Watchlist (PR #19)

Não há tabelas adicionais nem credenciais. A lista de favoritos é armazenada no próprio dispositivo no `localStorage` (`cornerlab:watchlist:v1`, até 100 IDs), com validação rígida, tratamento de bloqueios de armazenamento e atualização entre abas. Não faz POST, não modifica o snapshot e não coleta dados do visitante. A página `/watchlist` usa `api.fighters()`, `api.events()` e detalhes de até 12 cards futuros; caso ocorram falhas de rede, os IDs permanecem salvos.

## CornerLab Live — PR #22 (preparação, sem feed conectado)

`/live/status.json` é publicado inicialmente como `{"schema_version":1,"mode":"disabled","provider":null,"updated_at":null}`. Portanto, o usuário verá **Fonte ao vivo ainda não conectada** nos eventos anunciados. Isso é intencional: não há dados de rounds ou golpes ao vivo enquanto não houver um provedor contratado e autorizado.

O navegador apenas consulta arquivos públicos de mesmo domínio; nunca recebe token ou endpoint com permissão de escrita. Atualizações a cada **15 segundos** são ativadas somente quando o status indicar feed ativo e validado; observações com mais de **90 segundos** ficam ocultas. O cabeçalho `Cache-Control: no-store` vale para `/live/*`.

**Ativação futura NÃO incluída neste PR:** validar direitos de redistribuição com o provedor, mapear IDs de evento e dos dois lutadores, hospedar coletor seguro no servidor e servir endpoints com autenticação de origem e proteção contra replay. Manter o arquivo estático disabled até uma implantação operacional testada. Em falha do provedor, a UI mantém o card e os resultados históricos. A observabilidade de produção existente permanece independente.

## Hospedagem

| Opção | Endereço | Configuração | Proteções |
| --- | --- | --- | --- |
| GitHub Pages | `https://kuukou.github.io/CornerLab/` | Settings → Pages → Source: GitHub Actions | HTTPS e CSP via meta tag. Sem HSTS customizado, WAF ou rate limiting |
| Cloudflare Pages (produção) | `https://cornerlab-9op.pages.dev` | Integração Git + deploy hook (ver getting-started.md) | Todos os cabeçalhos de `_headers`, WAF e rate limiting do plano |

As duas podem ficar ativas ao mesmo tempo. Para produção definitiva, a recomendação é a Cloudflare.

## Backups e versionamento

**Fase 1 (snapshots estáticos)**

- Cada snapshot publicado é um commit no branch `data`. O histórico do Git é o backup versionado.
- Logs de staging (`run.jsonl`) ficam 30 dias como artefato do Actions.
- Cópia fora do GitHub: recomenda-se um job mensal que envie `published/` para um bucket privado (Cloudflare R2, plano gratuito). Ainda não implementado — depende de credenciais da conta.

**Fase 3 (Supabase)**

- O plano gratuito do Supabase não inclui backups diários com restauração. Implementar `pg_dump` semanal via Actions para R2 privado, com retenção de 8 semanas e criptografia (age) antes do upload. Nunca no repositório.

## Restauração

### Voltar o site para um snapshot anterior

```bash
git fetch origin data
git log origin/data --oneline          # escolha o commit bom
git checkout -b restore origin/data
git revert --no-edit <commit-ruim>..HEAD   # ou: git reset --hard <commit-bom>
git push origin restore:data --force-with-lease
```

Depois, rode **Deploy** manualmente. O deploy sempre verifica a integridade (sha256) antes de publicar.

### Teste de restauração (obrigatório antes de produção)

1. Em um clone local, extraia um snapshot antigo: `git archive <commit> published | tar -x -C /tmp/r`.
2. `python -m cornerlab_pipeline.cli verify --dir /tmp/r/published --forbid-fixture` deve passar.
3. `VITE_DATA_DIR` não é necessário: copie para `data/published` e rode `npm run build && npm run preview`.
4. Registre data e resultado na tabela abaixo.

| Data | Commit | Resultado | Responsável |
| --- | --- | --- | --- |
| — | — | Pendente | — |

### Rollback de deploy

Cloudflare Pages mantém deploys anteriores: Pages → projeto → Deployments → "Rollback to this deployment".

## Runbooks

**Coleta falhou com "Publicação bloqueada: queda suspeita"**
A fonte devolveu muito menos dados que antes. Abra o artefato `staging-log`, veja as entradas `quarantine`. Se for mudança legítima (ex.: menos eventos na janela), rode manualmente com ajuste; se for layout novo, corrija o parser e adicione o HTML como teste de regressão.

**Coleta encerrou com código 5 ("Fonte bloqueada")**
A fonte respondeu com verificação anti-robô. Não há o que reexecutar: o snapshot anterior continua no ar. Ver alternativas em [data-sources.md](data-sources.md).

**Coleta encerrou com código 6 ("Estrutura da fonte mudou")**
Layout novo na lista de eventos. Atualize os seletores em `sources/ufcstats.py` e adicione o HTML real como teste.

**Corrigir uma luta em quarentena por nome ambíguo**
Confira na página da luta no UFCStats qual atleta é o certo e adicione uma linha em `data/overrides/fighter_links.csv` (`fight_id,fighter_name,fighter_id,justificativa`). A correção entra na próxima carga e fica registrada no Git.

**Atualizar o site logo após uma carga**
Com o segredo `CLOUDFLARE_DEPLOY_HOOK` configurado, o workflow dispara o build da Cloudflare sozinho. Sem ele, use Cloudflare → projeto cornerlab → Deployments → "Retry deployment".

**Lutador anunciado aparece como "sem dados"**
Se ele já lutou no UFC, é grafia diferente (transliteração, ordem do nome, apelido). Adicione uma linha em `data/upcoming/aliases.csv` com o id da página dele no UFCStats. Se é estreante, está correto: não há o que comparar.

**Troca de última hora que a Wikipédia ainda não mostra**
Adicione uma linha em `data/upcoming/confirmations.csv` (ação `substituir`, `adicionar`, `remover` ou `nota`) com o link da notícia. Vale a partir da próxima carga automática (duas por dia entre terça e quinta; quatro por dia entre sexta e segunda).

**Muitos itens em quarentena**
Provável mudança de layout no UFCStats. Rode localmente com `--save-raw`, compare o HTML com os seletores em `sources/ufcstats.py`.

**Deploy bloqueado por snapshot ausente ou vazio**
A publicação na Cloudflare é interrompida para preservar o último deploy íntegro. Verifique se o branch `data` existe e contém `published/manifest.json`, `published/events.json` e `published/fighters/index.json`. Consulte o workflow **Data refresh** para identificar a falha de coleta ou publicação; depois da recuperação, deixe o gatilho de deploy realizar nova publicação ou execute o deploy manual. Não tente contornar a validação com dados de demonstração.

**Dado errado reportado**
Confirme na página original (link em "Fontes" no perfil). Se a fonte estiver certa e o CornerLab errado, é bug de parser: corrija e adicione teste. Se a fonte estiver errada, registre e aguarde correção da fonte — não editamos dados à mão.


## CornerLab Live 2.0 — auditoria de provedores e termos (PR #58)

A matriz de possibilidades e evidências está em [live-provider-audit.md](live-provider-audit.md), com contrato verificável em `data/live/provider-audit.json`. Não existe, nesta etapa, fonte terceirizada aprovada para distribuição de estatísticas de combate ao vivo.

O workflow `live-auto-readiness.yml` **não chama mais a API não documentada da ESPN**; só verifica o próprio calendário e o catálogo local com `live_source_policy.py`. O CI proíbe ativar um provedor restrito por simples configuração e exige direitos documentados, capacidade Live explícita e implantação operacional separada. `/live/status.json` continua em `disabled`.
