# ESPN UFC — experimento isolado de viabilidade

A página pública do CornerLab não usa ESPN para gerar dados oficiais. O feed Live do site continua `mode=disabled`. Antes de considerar qualquer integração, precisamos comprovar quais informações um endpoint não oficial realmente fornece **durante** um evento e avaliar termos de uso/licenças.

## O que foi implementado

- `scripts/probe_espn.py`: **uma única requisição GET**, tempo limite de 12 segundos, limite de 1,5 MB, verificação do JSON de eventos, confronto e estados.
- `.github/workflows/espn-source-probe.yml`: execução **somente manual** em GitHub Actions. O resumo exibe quantos eventos e confrontos existem e quantos confrontos possuem estado `in`, round, relógio ou estatísticas. Não coleta senhas, tokens ou informações de usuários.
- `scripts/test_probe_espn.py`: casos sintéticos de agendado, em andamento e dados inválidos. **Não simula uma fonte real** nem garante que ela fornece relógio/estatísticas.
- Nenhum conteúdo bruto é salvo no repositório, replicado para Cloudflare ou mostrado como estatísticas do UFC. Não existe polling, cron, scrape repetitivo ou atualização automática neste protótipo.

## Como executar

GitHub → **Actions** → **ESPN UFC source probe (manual)** → **Run workflow**, branch main, depois abra **Job Summary**. Ou execute localmente `python scripts/probe_espn.py`.

Se falhar por 403, bloqueio de robôs, indisponibilidade ou mudança no formato, não contorne proteções. Documente o problema e descarte a fonte.

## Critérios para futuro Live

1. Ter autorização/licença para os dados exibidos publicamente, ou usar um provedor com termos que permitam o uso.
2. Coletar amostras pontuais em eventos reais com estado `in`, sem bombardear o endpoint.
3. Conferir IDs de atletas/eventos e divergências entre ESPN e CornerLab. Jamais usar nomes para mesclar automaticamente confrontos sem revisão.
4. Confirmar atrasos, revisões de status, disponibilidade por round e escopo das estatísticas. Um campo presente no JSON não significa tempo real ou precisão garantida.
5. Produzir adapter/monitor isolado com fallback seguro, sem alterar snapshot imutável do UFC. `/live/status.json` só pode ficar ativo com fonte revisada e confiável.
