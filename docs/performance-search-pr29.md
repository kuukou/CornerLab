# PR #29 — Busca de atletas com índice memoizado

A busca no diretório e no seletor do comparador antes normalizava milhares de nomes e apelidos a cada alteração do texto.

- O índice de nome/apelido sem acentos é construído uma vez por versão do array de lutadores, via `useMemo`.
- No seletor, a busca termina ao encontrar oito opções; no diretório mantém todos os resultados para filtros e ordenação existentes.
- Mantém pesquisa por nome/apelido, ordem, limite, URLs, dados e componentes.
- Testes verificam acentos, caixa, apelido, limite e ordem original.
- Nenhuma nova API, dependência, coleta ou alteração de snapshot.

**Limite:** otimização algorítmica verificada por código e testes; ganhos em milissegundos não foram medidos em navegador real.
