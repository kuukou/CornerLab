# PR #28 — Qualidade visual e auditoria das fotos

Esta entrega mantém o catálogo de fotografias curadas do Wikimedia Commons, com correspondência estrita por ID do atleta, autoria, fonte e licença. **Não** realiza coleta nova, nem afirma que todos os atletas tenham retrato disponível.

- Cada uso de `FighterPhoto` declara dimensões e `sizes` apropriados para avatar, pôster ou perfil. Fotos fora da primeira dobra continuam com `loading="lazy"`; perfis destacados podem usar `eager`.
- O enquadramento editorial existente (`objectPosition`) e os fallbacks de CDN e iniciais permanecem.
- Teste automático percorre o catálogo embarcado e valida IDs únicos, crédito e hosts HTTPS aprovados. Entradas curadas manualmente devem continuar prevalecendo sobre entradas automáticas.
- A cobertura deve ser medida pelo monitor a partir do build publicado; **não se inserem** fotos sem comprovação de identidade e licença.

Sem APIs adicionais, dependências, imagens remotas arbitrárias ou custos. O ramo `photos` e o snapshot histórico não são modificados.
