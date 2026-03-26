# Silva Otimizacoes Bot

Bot de vendas para Discord com:

- painel de planos em roxo
- tickets privados por compra
- chave Pix fixa dentro do ticket
- deteccao automatica de comprovante enviado com anexo
- movimentacao do ticket para a categoria `pagos`
- pedido de avaliacao ao finalizar a otimizacao
- embed automatica no canal de avaliacoes

## Requisitos

- Node.js 18 ou superior
- Bot do Discord criado no Developer Portal
- Intent `Message Content` ativada no bot do Discord

## Como configurar

1. Edite o arquivo `.env`.
2. Preencha `DISCORD_TOKEN`, `DISCORD_CLIENT_ID` e `DISCORD_GUILD_ID`.
3. Preencha `REVIEW_CHANNEL_ID` com o canal onde as avaliacoes devem ser postadas.
4. Se quiser, altere `PIX_KEY`, `PIX_KEY_LABEL` e `PIX_INSTRUCTIONS`.
5. Se quiser mostrar um GIF no painel, preencha `PANEL_GIF_URL`.

## Como iniciar

```bash
npm start
```

## Como usar no servidor

1. Convide o bot para o seu servidor com permissao de gerenciar canais.
2. Ative a intent `Message Content` no Discord Developer Portal.
3. Inicie o bot.
4. Use o comando `/setuppainel` no servidor.
5. Os clientes escolhem o plano no painel.
6. O bot cria o ticket e mostra sua chave Pix dentro dele.
7. Quando o cliente enviar um comprovante com anexo no ticket, o canal e movido para `pagos`.
8. Quando voce terminar a otimizacao, use `/finalizarotimizacao` dentro do ticket.
9. O cliente recebe um botao para preencher a avaliacao.
10. O bot envia a avaliacao em embed no canal configurado.

## Observacoes importantes

- O bot considera como comprovante qualquer mensagem com anexo enviada pelo dono do ticket.
- O comando `/finalizarotimizacao` deve ser usado por alguem da equipe dentro do ticket.
- Para acesso da equipe aos tickets, informe o `STAFF_ROLE_ID` no `.env`.
- O arquivo `data/store.json` guarda tickets localmente.

## Dependencias instaladas

- `discord.js`
- `dotenv`
