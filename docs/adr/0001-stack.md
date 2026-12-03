# ADR 0001 — Stack

**Status:** aceita — 2026-12-03

**Contexto.** Prioridades: qualidade visual, segurança, custo zero, performance. Equipe de uma pessoa.

**Decisão.** React 19 + TypeScript estrito + Vite + Tailwind 4 + ECharts no frontend; Python (httpx, selectolax, pydantic) no pipeline; GitHub Actions para automação; Cloudflare Pages para hospedagem; PostgreSQL/Supabase para persistência na fase 3.

**Consequências.** Um contrato de dados duplicado (pydantic e zod), mitigado por teste que valida os fixtures do pipeline contra o schema da web.
