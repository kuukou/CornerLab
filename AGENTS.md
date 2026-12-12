# CornerLab — início obrigatório para assistentes de código

Este repositório é o projeto pessoal **CornerLab**. Antes de responder a perguntas sobre o estado do produto, sugerir configurações, realizar mudanças ou dizer que algo não foi integrado, **leia [docs/continuity.md](docs/continuity.md) e confira o estado atual do GitHub/Actions**. A continuidade não deve depender do histórico completo de uma conversa.

## Regras de trabalho acordadas

- Trate as decisões, a configuração já realizada e as execuções anteriores como trabalho existente. **Não peça novamente chave, cadastro, ativação de segredo ou teste já executado** sem demonstrar por evidências que a ação precisa ser refeita.
- Trabalhe autonomamente no GitHub em branch/PR e corrija falhas no próprio PR. **Merge só depois de todos os checks exigidos concluírem com sucesso**; nunca force merge com falha ou pendência.
- Preserve funcionalidades, dados, autenticação, interatividade e layouts existentes; valide mobile/tablet/desktop nos dois temas.
- Experiência: fluida, limpa, acessível, moderna, com profundidade de dados e interações úteis, sem poluição visual. Antecipe estados de carregamento, dados ausentes, erros e navegação.
- Não invente estatísticas, resultados, horários por luta, telemetria ou probabilidades calibradas. Diferencie dados históricos publicados, diagnóstico privado e feed público ao vivo.
- Nunca exponha segredos, tokens ou dados do provedor em chat, logs, commits ou navegador.
- O laboratório **API-Sports MMA já foi configurado e executado**; não confunda "diagnóstico privado bem-sucedido" com "telemetria da API-Sports publicada em produção".
- Use documentação e logs atuais como fonte; não afirme que um job foi aprovado, deploy ocorreu ou recurso está ativo sem confirmação.
- Ao concluir uma mudança de comportamento/integração importante, **atualize `docs/continuity.md` no mesmo PR**, registrando o que mudou, o que foi verificado e os bloqueios reais. Registre datas e links de evidência, sem valores de segredos.
- Para novos chats, a primeira ação deve ser **ler estas instruções e o registro de continuidade**, mesmo que a pergunta pareça retomar um detalhe de uma conversa antiga.

## Documentação de referência

- [Estado e decisões — fonte de continuidade](docs/continuity.md)
- [Live 3.0](docs/live-3-experience.md)
- [API-Sports e auditoria de fornecedores](docs/live-provider-audit.md)
- [Live automático, gateway e limites](docs/live-autopilot.md)
- [Metodologia Fight IQ](docs/methodology.md)
- [Operações](docs/operations.md)

Se algum documento estiver desatualizado, confira código, CI, secrets **apenas quanto à presença, nunca ao valor**, deployments e logs, e corrija a documentação. O arquivo registra o estado verificado na data indicada, não substitui verificação atual.
