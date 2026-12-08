# Fotos de lutadores — política e operação

O CornerLab exibe somente **fotografias reais, com fonte verificável**. O catálogo tem duas camadas: retratos prioritários revisados manualmente e uma seleção automática conservadora para toda a base. Isso não significa que todos os atletas terão foto: arquivos livres com identidade confirmada podem não existir.

## Arquitetura

- Registro: `apps/web/src/data/fighterPhotos.ts`, indexado pelo ID estável do atleta no snapshot. Itens manualmente aprovados têm prioridade sobre a carga automática; não busca fotos por nome no navegador.
- Carga automática: `scripts/refresh_fighter_photos.py` consulta o Wikidata (ocupação MMA, imagem P18, data de nascimento P569). Apenas nome completo normalizado **único** e nascimento completo **idêntico** à base são aceitos. Homônimos ou datas ausentes ficam sem foto automática. Não usa similaridade/fuzzy matching.
- Licença: para cada candidato, a API `imageinfo` do Wikimedia Commons retorna thumbnail, original, autor e metadados de licença. Aceita CC0, CC BY, CC BY-SA ou domínio público marcado, quando a informação estiver completa; qualquer arquivo duvidoso é rejeitado. Autoria e licenças são exibidas no site.
- Catálogo: a rotina `.github/workflows/photo-refresh.yml` roda semanalmente e na primeira integração, publicando apenas `catalog.json` no branch `photos`. Um deploy da Cloudflare é disparado quando houver hook configurado; senão, o próximo deploy regular incorpora o catálogo. **O branch `data`, o banco, os números e o snapshot assinado não são tocados.**
- Build: `apps/web/scripts/fetch-photos.mjs` carrega e valida o JSON de fotos durante o `npm run build` em produção, após a validação obrigatória do snapshot. Ausência ou falha da API/branch de fotos não derruba a publicação de dados: usa apenas os retratos manuais.
- Arquivos: miniaturas servidas pelo Wikimedia Commons, com URL fornecida pela API; retratos manuais podem usar tamanhos específicos. Em falha, tenta o original permitido pelo host antes de mostrar iniciais. Não há consultas de identidade/licenças no navegador.
- Segurança: `img-src` permite somente o próprio site, data URIs, `https://thumb.wikimedia.org` e `https://upload.wikimedia.org`, nas CSPs do HTML, Vite e Cloudflare.
- Desempenho: `loading=lazy` nas listas; imagens de destaque usam `eager`. Dimensões fixas e placeholder de iniciais evitam mudança de layout. Erros de rede não afetam os cards.
- Transparência: cada imagem tem créditos visíveis em **Metodologia → Créditos das fotografias** (listagem paginada) e acesso no rodapé, com autoria, arquivo original e licença.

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


## Critério editorial e busca ampliada

A qualidade é uma **heurística transparente**, não reconhecimento de rostos: o processo favorece fotos verticais ou quadradas, maior resolução e palavras de contexto esportivo como `portrait`, `headshot`, `media day`, `weigh-in` e `octagon`. Desvaloriza `selfie`, `group photo`, `screenshot`, `poster`, `crowd`, etc. O resultado é um escore de 0–100 para **ordenar candidatos**, não uma garantia de que a pessoa esteja em close ou que a imagem seja um retrato oficial. Imagens claramente inadequadas são rejeitadas.

Para aumentar a cobertura sem abrir mão da identidade, a coleta procura pessoas com **nome único e data de nascimento completa idênticos** no Wikidata, mesmo que não tenham imagem P18. Após verificar essa identidade, consulta imagens do Commons com a afirmação estruturada `depicts (P180) = QID exato`, além das P18. **Não existe busca por nome aproximado** ou uso da imagem de um atleta por semelhança.

As buscas complementares são limitadas a **220 atletas por execução**, com cursor rotativo armazenado no `catalog.json`: a coleta semanal passa por outros atletas sem repetir indefinidamente a mesma primeira página. O melhor arquivo já validado é preservado quando houver nova fotografia de pontuação inferior. O catálogo manual continua prevalecendo em todas as telas. Uma queda abrupta no número de imagens bloqueia a substituição do catálogo, mantendo a versão anterior.

A busca e o escore não substituem revisão humana: fotos oficiais de estúdio exigem autorização quando não têm licença de reutilização. As principais lutas continuam sendo revisadas manualmente quando há melhores alternativas legais.

## Cobertura e confiabilidade

- O processo examina toda a lista de atletas do snapshot, mas **só publica fotografias verificadas**. Cobertura parcial é esperada. As datas de nascimento presentes na base ajudam na associação; atletas sem data de nascimento não recebem match automático.
- A seleção automática prioriza correção de identidade e licença. A qualidade editorial varia: ser um P18 do Wikidata não garante retrato de estúdio. Fotos manuais de melhor qualidade continuam prevalecendo.
- Se a Wikimedia estiver indisponível, o workflow falha sem alterar o último catálogo. Se o branch photos estiver indisponível durante o build, as fotos manuais permanecem.
- O processo não transmite dados pessoais do usuário; consulta exclusivamente nomes/datas públicas de atletas e arquivos públicos.

## Verificação

- CI executa os testes offline de desambiguação e licença (`python -m unittest discover -s scripts -p 'test_photos.py'`).
- O branch photos tem apenas metadados públicos de imagem; nenhuma imagem binária nem licença de terceiro é copiada ao repositório.
- A CSP limita thumbnails a hosts explícitos da Wikimedia, sem cookies, JS ou scripts de terceiros.
- Depois de cada atualização de fotos, confirme a taxa real de cobertura pelo campo `verified_matches` no `catalog.json` do branch photos; esse número depende dos arquivos disponíveis naquele momento e não deve ser presumido.
