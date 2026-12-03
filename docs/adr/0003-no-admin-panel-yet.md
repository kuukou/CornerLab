# ADR 0003 — Sem painel administrativo próprio na fase inicial

**Status:** aceita — 2026-12-03

**Contexto.** O briefing pede administração protegida "somente quando necessária" e prioriza os painéis privados dos serviços se forem suficientes.

**Decisão.** Operações administrativas acontecem nos painéis do GitHub (rodar/reverter coleta, revisar quarentena nos artefatos), Cloudflare (rollback de deploy) e Supabase (fase 3), todos com MFA. Nenhuma rota `/admin` existe no site.

**Consequências.** Zero superfície de autenticação no site. Quando um painel próprio for necessário, ele exigirá MFA, autorização no backend, sessões revogáveis, reautenticação em operações críticas e auditoria — e ficará em domínio separado.
