# CornerLab — Meu Corner, Watchlist e preferências

## Entregas

- Rota pública `/minha-conta` apresenta um painel pessoal, status de conta, lutadores acompanhados e configurações.
- Ações **Acompanhar** existentes no diretório e nos perfis salvam IDs na Watchlist local **separada por UID autenticado** (máximo 100). Visitantes usam a chave legada própria `cornerlab:watchlist:v1`.
- Conta Firebase habilita **backup manual, opcional** da lista de favoritos via Cloud Firestore. O botão combina os IDs do navegador atual com os do documento da conta e não descarta os favoritos locais em erro de rede.
- Preferências de **tema claro/escuro, cor vermelha/azul e movimento normal/reduzido** ficam somente no navegador, restauradas antes do primeiro paint por `theme-init.js`. Elas NÃO são sincronizadas entre dispositivos.
- O novo hero, cores, glow, cabeçalho e interações são puramente visuais. Não geram estatísticas, dados de combate ou alertas fictícios.
- Não há notificação push ou por e-mail, alertas de luta nem sync em background nesta versão.

## Configurar o Firestore (ação necessária para backup funcionar)

No [Firebase Console](https://console.firebase.google.com/project/corner-lab-ca2ae/overview), abra **Build → Firestore Database → Criar banco de dados**. Escolha a região mais adequada ao projeto e inicie com **modo de produção** (não modo de teste público). O Firebase Spark gratuito possui limites de uso; consulte cotas atuais antes de aumentar o tráfego.

Abra a guia **Regras** e publique as regras abaixo (substitua o conteúdo inteiro da aba se este banco tiver sido criado somente para o CornerLab; caso haja regras já em uso, integre sem sobrescrever políticas existentes):

```firebase
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow get: if request.auth != null
        && request.auth.uid == userId
        && request.auth.token.email_verified == true;
      allow list: if false;
      allow create, update: if request.auth != null
        && request.auth.uid == userId
        && request.auth.token.email_verified == true
        && request.resource.data.keys().hasOnly(['watchlist'])
        && request.resource.data.keys().hasAll(['watchlist'])
        && request.resource.data.watchlist is list
        && request.resource.data.watchlist.size() <= 100;
      allow delete: if false;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

As regras dão a cada usuário verificado acesso apenas ao documento `users/{uid}`. Nenhuma leitura geral de contas, upload público, write anônimo ou acesso a qualquer outro documento. Valide no Rules Playground: leitura de outro UID deve falhar; leitura sem login deve falhar; escrita de 101 favoritos deve falhar.

## Teste funcional

1. Entrar em `/entrar` com e-mail confirmado ou Google.
2. Abrir `/lutadores` e acompanhar dois atletas; confirmar que aparecem em `/minha-conta`.
3. Clicar em **Sincronizar favoritos na nuvem**. Deve exibir quantidade salva, sem gerar número inventado.
4. Em outro navegador/dispositivo, entrar na mesma conta e clicar em sincronizar. Os atletas devem surgir na lista. Favoritos existentes no segundo dispositivo permanecem e são combinados.
5. Em outro usuário Firebase, verificar que a lista do primeiro usuário não é acessível. Não utilizar dados de terceiros nos testes.
6. Testar os temas, cor de destaque e movimento reduzido, recarregando para confirmar persistência local.
7. Com o Firestore ainda não configurado, o botão deve falhar sem apagar a Watchlist local; a tela não deve declarar backup concluído.

## Limites conhecidos

- A sincronização é **manual**, não em tempo real. Um favorito salvo sem clicar em sincronizar continua local e não é enviado automaticamente.
- Sem integração Firestore ou sem permissão de conta verificada, o backup não funciona. O restante do site continua público e utilizável.
- A sincronização combina até 100 favoritos por conta. Em caso de concorrência entre dispositivos, o último backup pode necessitar uma nova sincronização para recuperar todos os IDs.
- Não armazenamos foto, nome, email nem dados pessoais dentro do documento Firestore de favoritos; apenas os IDs de atletas.
- As regras protegem acesso por UID; a validação de formato dos IDs é feita no cliente. Não trate conteúdo Firestore como confiável para renderizar HTML.
- Não há custo adicional de software nem backend Cloudflare para essa função; Firestore é serviço com cotas e possíveis custos conforme plano/uso.

## Isolamento entre contas e migração dos favoritos anteriores

- Quando a identidade ainda está sendo restaurada, a Watchlist inicia no estado `pending`, não renderiza favoritos de outra conta e não permite gravações.
- Após a restauração, visitantes usam exclusivamente `cornerlab:watchlist:v1`; usuários autenticados e verificados usam `cornerlab:watchlist:user:v1:<firebase uid>`. A troca de conta muda imediatamente o armazenamento ativo.
- Favoritos de visitante/versão anterior **não** entram automaticamente em contas. Em `/minha-conta`, o titular pode selecionar **Importar favoritos antigos**; o conteúdo original da lista de visitante é preservado.
- Quando o usuário entra em outra conta no mesmo dispositivo, não deve ver nem enviar IDs da primeira conta. Uma eventual sincronização da nuvem é sempre vinculada à UID autenticada; troca de conta durante o fluxo é detectada e bloqueada.
- As listas locais por UID não são isolamento criptográfico: pessoas com acesso físico ao mesmo perfil de navegador conseguem inspecionar dados locais. A confidencialidade real na nuvem depende das regras por UID do Firestore. Para maior privacidade em dispositivos compartilhados, usar perfis separados do navegador.
- Testes automáticos cobrem alternância entre duas UIDs, lista legada de visitante, importação explícita, inicialização bloqueada e identificadores inválidos.
