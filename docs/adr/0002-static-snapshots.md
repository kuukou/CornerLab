# ADR 0002 — Snapshots estáticos em vez de API

**Status:** aceita — 2026-12-03

**Contexto.** O site é público e não pode permitir alteração de conteúdo. Um backend ou um banco acessível pelo navegador traz superfície de ataque (chaves, RLS mal configurado, abuso de endpoints) e custo.

**Decisão.** Na fase 1, o pipeline gera JSON validado e assinado (sha256 no manifest), versionado no branch `data`, e o build empacota esses arquivos no site estático. Não há caminho de escrita a partir da web.

**Consequências.** Atualização com latência de horas (aceitável para estatísticas de MMA). Consultas livres (Data Lab) exigirão pré-cálculo ou uma camada de leitura sobre visões `api.*` do Supabase, mantendo a mesma regra: nada de escrita pública.
