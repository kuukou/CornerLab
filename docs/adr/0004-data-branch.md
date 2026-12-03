# ADR 0004 — Branch `data` para snapshots

**Status:** aceita — 2026-12-03

**Contexto.** A automação precisa publicar dados sem enfraquecer a proteção de `main` e sem misturar histórico de código com histórico de dados.

**Decisão.** O job `publish` (único com `contents: write`, sem acesso à internet) faz commit do snapshot verificado no branch `data`. O deploy combina `main` (código) com `data/published` (dados).

**Consequências.** `main` pode exigir PR e revisão para tudo. Cada versão de dados é restaurável por commit. O branch `data` não deve receber commits manuais.
