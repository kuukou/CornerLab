# Política de segurança

## Como reportar

Não abra issue pública para vulnerabilidades. Use **Security → Report a vulnerability** neste repositório (GitHub Private Vulnerability Reporting). Inclua passos para reproduzir e o impacto observado.

Resposta inicial em até 5 dias úteis.

## Escopo

- Site público do CornerLab e cabeçalhos HTTP
- Workflows do GitHub Actions e cadeia de publicação de dados
- Migrações e políticas do banco (`supabase/`)
- Pipeline de coleta (`pipeline/`)

## Fora de escopo

- Ataques volumétricos de negação de serviço
- Problemas em serviços de terceiros (Cloudflare, GitHub, Supabase, UFCStats)
- Engenharia social

O modelo de ameaças, os controles e os riscos residuais estão em [docs/security.md](docs/security.md).
