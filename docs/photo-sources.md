# Fotos de lutadores — política e operação

O CornerLab exibe somente **fotografias reais, com fonte verificável**, em um catálogo pequeno e revisado individualmente. A seleção inicial foca o evento principal em destaque e atletas conhecidos; não pressupõe cobertura de todos os 2.780 atletas.

## Arquitetura

- Registro: `apps/web/src/data/fighterPhotos.ts`, indexado pelo ID estável do atleta no snapshot. Não busca por nome no carregamento da página.
- Arquivos: miniaturas de 250 ou 330 px em `thumb.wikimedia.org`, conforme os tamanhos publicados na página original; em falha, uma tentativa alternativa em `upload.wikimedia.org`. A página faz, no máximo, requisições para os retratos que efetivamente exibe.
- Segurança: `img-src` permite somente o próprio site, data URIs, `https://thumb.wikimedia.org` e `https://upload.wikimedia.org`, nas CSPs do HTML, Vite e Cloudflare.
- Desempenho: `loading=lazy` nas listas; imagens de destaque usam `eager`. Dimensões fixas e placeholder de iniciais evitam mudança de layout. Erros de rede não afetam os cards.
- Transparência: cada imagem tem créditos visíveis em **Metodologia → Créditos das fotografias** e acesso no rodapé, com autoria, arquivo original e licença.

## Adicionar uma fotografia

1. Identifique o atleta pelo **ID exato da base**, nunca por correspondência aproximada de nome.
2. Abra a página **File:** no Wikimedia Commons e verifique **a pessoa retratada, a licença, a autoria e o histórico**. Não use imagens de sites de notícias ou imagens oficiais do UFC sem autorização documentada.
3. Use apenas uma licença compatível com o uso do site. Nesta fase, o catálogo aceita `CC0 1.0` e `CC BY 3.0`; outras licenças precisam de análise e mudança explícita do contrato.
4. Cadastre o link original do arquivo, autor e licença em `fighterPhotos.ts` junto do link da miniatura no host `thumb.wikimedia.org` e no tamanho exibido na página do arquivo. Para miniaturas de nomes complexos, use o link real fornecido pelo Commons (às vezes termina em `thumbnail.jpg`) e, se necessário, `backupSrc` com o original verificado. Não presuma que qualquer tamanho ou host funcionará.
5. Rode testes e revise a miniatura no layout desktop e mobile antes do merge. Se uma foto sumir ou a licença mudar, remova o registro: o fallback continuará funcionando.

## Limites atuais

- Fotos remotas dependem da disponibilidade da Wikimedia; a atualização de estatísticas do CornerLab continua **totalmente independente**.
- A página não consulta APIs externas para resolver fotos automaticamente; isso evitaria associar um homônimo ao atleta errado ou usar imagens sem autorização.
- O carregamento de foto exige HTTPS e nunca executa scripts de terceiros.
- Os retratos são exibidos com recorte **apenas visual (CSS `object-fit: cover` e `objectPosition`)**, sem alterar o arquivo original; a autoria e a licença permanecem ligadas ao original.
- Para o destaque de 12 de dezembro de 2026, selecionamos **Charles Oliveira com o cinturão** (Renan Silva, CC0) e **Diego Lopes no octógono em junho de 2026** (foto da Casa Branca, domínio público nos EUA), substituindo imagens casuais que destoavam da identidade esportiva. Fotografias usadas editorialmente, sem vínculo ou endosso dos retratados, da Casa Branca ou do UFC.
