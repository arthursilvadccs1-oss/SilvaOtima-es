const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require("discord.js");

const { config } = require("../config/app");
const { orderedPlans, formatPriceBRL } = require("../config/plans");

function normalizeFieldValue(value, fallback = "Nao informado") {
  const text = String(value || "").trim();
  return text || fallback;
}

function maybeApplyMedia(embed, mediaValue) {
  const text = String(mediaValue || "").trim();

  if (/^https?:\/\/\S+\.(png|jpe?g|gif|webp)(\?\S*)?$/i.test(text)) {
    embed.setImage(text);
  }
}

function buildPanelPayload() {
  const plansText = orderedPlans
    .map(
      (plan) =>
        `${plan.emoji} **${plan.name} - ${formatPriceBRL(plan.price)}**\n${plan.description}`,
    )
    .join("\n\n");

  const embed = new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle(`💜 ${config.brandDisplayName} | Planos e Servicos`)
    .setDescription(
      [
        "Conheca abaixo todos os servicos de otimizacao e abra seu ticket para comprar via Pix.",
        "",
        plansText,
      ].join("\n"),
    )
    .addFields({
      name: "Como comprar",
      value:
        "1. Escolha um plano no menu abaixo.\n2. O bot cria um ticket privado.\n3. No ticket, copie a chave Pix e realize o pagamento.\n4. Envie o comprovante em imagem ou PDF no ticket.\n5. O bot move o canal automaticamente para **pagos**.",
    })
    .setFooter({
      text: "Silva Otimizacoes | Painel de vendas",
    });

  if (config.panelGifUrl) {
    embed.setImage(config.panelGifUrl);
  }

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("plan-select")
    .setPlaceholder("Selecione o plano que deseja comprar")
    .addOptions(
      orderedPlans.map((plan) => ({
        label: plan.name,
        description: `${formatPriceBRL(plan.price)} | ${plan.shortDescription}`,
        value: plan.key,
        emoji: plan.emoji,
      })),
    );

  return {
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(selectMenu)],
  };
}

function buildSetupEmbed(resources) {
  const embed = new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle("Painel configurado com sucesso")
    .setDescription(
      "A estrutura principal da Silva Otimizacoes foi criada e o painel de vendas ja foi enviado.",
    )
    .addFields(
      {
        name: "Canal do painel",
        value: `<#${resources.panelChannelId}>`,
        inline: true,
      },
      {
        name: "Categoria de tickets",
        value: `<#${resources.ticketsCategoryId}>`,
        inline: true,
      },
      {
        name: "Categoria de pagos",
        value: `<#${resources.paidCategoryId}>`,
        inline: true,
      },
    );

  if (resources.reviewChannelId) {
    embed.addFields({
      name: "Canal de avaliacoes",
      value: `<#${resources.reviewChannelId}>`,
      inline: true,
    });
  }

  return embed;
}

function buildTicketPayload(user, plan, ticket) {
  const embed = new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle(`${plan.emoji} ${plan.name}`)
    .setDescription(
      [
        `Ola, <@${user.id}>! Seu ticket foi criado para o plano **${plan.name}**.`,
        "",
        `**Valor:** ${formatPriceBRL(plan.price)}`,
        `**Descricao:** ${plan.description}`,
        "",
        "**Chave Pix:**",
        `\`${config.pixKeyLabel || config.pixKey}\``,
        "",
        config.pixInstructions,
      ].join("\n"),
    )
    .setFooter({
      text: `Ticket ID: ${ticket.id}`,
    });

  return {
    content: `<@${user.id}> seu atendimento ja esta pronto.`,
    embeds: [embed],
  };
}

function buildProofReceivedEmbed(plan) {
  return new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle("Comprovante recebido")
    .setDescription(
      [
        `O comprovante do plano **${plan.name}** foi detectado.`,
        "Este ticket foi movido automaticamente para a categoria **pagos**.",
      ].join("\n"),
    );
}

function buildLogEmbed(ticket, plan, proofUrl) {
  const embed = new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle("Novo comprovante recebido")
    .setDescription(
      `O ticket <#${ticket.channelId}> acabou de ser marcado como pago.`,
    )
    .addFields(
      {
        name: "Cliente",
        value: `<@${ticket.userId}>`,
        inline: true,
      },
      {
        name: "Plano",
        value: `${plan.emoji} ${plan.name}`,
        inline: true,
      },
      {
        name: "Chave Pix",
        value: `\`${config.pixKeyLabel || config.pixKey}\``,
        inline: false,
      },
    );

  if (proofUrl) {
    embed.addFields({
      name: "Comprovante",
      value: proofUrl,
      inline: false,
    });
  }

  return embed;
}

function buildReviewRequestEmbed(user, plan, staffMember) {
  return new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle("Sua otimizacao foi finalizada")
    .setDescription(
      [
        `<@${user.id}>, sua otimizacao do plano **${plan.name}** foi concluida.`,
        "",
        "Se puder, clique no botao abaixo e envie sua avaliacao. Isso ajuda bastante a fortalecer a Silva Otimizacoes.",
      ].join("\n"),
    )
    .addFields(
      {
        name: "Cliente",
        value: `<@${user.id}>`,
        inline: true,
      },
      {
        name: "Atendimento finalizado por",
        value: staffMember ? `<@${staffMember.id}>` : "Equipe",
        inline: true,
      },
      {
        name: "Plano",
        value: `${plan.emoji} ${plan.name}`,
        inline: true,
      },
    )
    .setFooter({
      text: "Clique no botao para preencher a avaliacao",
    });
}

function buildReviewRequestComponents(ticketId) {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`review-open:${ticketId}`)
        .setLabel("Enviar avaliacao")
        .setStyle(ButtonStyle.Primary),
    ),
  ];
}

function buildReviewModal(ticket) {
  const modal = new ModalBuilder()
    .setCustomId(`review-submit:${ticket.id}`)
    .setTitle("Avaliar atendimento");

  const nameInput = new TextInputBuilder()
    .setCustomId("name")
    .setLabel("Nome:")
    .setPlaceholder("Seu nome")
    .setRequired(true)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100);

  const attendantInput = new TextInputBuilder()
    .setCustomId("attendant")
    .setLabel("Atendente:")
    .setPlaceholder("Quem te atendeu?")
    .setRequired(true)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100);

  const configInput = new TextInputBuilder()
    .setCustomId("pcConfig")
    .setLabel("Configuracao (do PC):")
    .setPlaceholder("Ex: Ryzen 5 5600, RTX 3060, 16GB RAM")
    .setRequired(true)
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(500);

  const realInput = new TextInputBuilder()
    .setCustomId("realOrFake")
    .setLabel("Real ou Fake?:")
    .setPlaceholder("Ex: Real")
    .setRequired(true)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100);

  const fpsInput = new TextInputBuilder()
    .setCustomId("fpsMedia")
    .setLabel("Print ou GIF do FPS:")
    .setPlaceholder("Cole o link do print ou GIF do FPS")
    .setRequired(true)
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1000);

  modal.addComponents(
    new ActionRowBuilder().addComponents(nameInput),
    new ActionRowBuilder().addComponents(attendantInput),
    new ActionRowBuilder().addComponents(configInput),
    new ActionRowBuilder().addComponents(realInput),
    new ActionRowBuilder().addComponents(fpsInput),
  );

  return modal;
}

function buildReviewSentEmbed(plan) {
  return new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle("Avaliacao enviada")
    .setDescription(
      [
        `Sua avaliacao do plano **${plan.name}** foi enviada com sucesso.`,
        "Muito obrigado por confiar na Silva Otimizacoes.",
      ].join("\n"),
    );
}

function buildReviewChannelEmbed({
  user,
  plan,
  reviewData,
  ticket,
}) {
  const embed = new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle("💜 Nova avaliacao recebida")
    .setAuthor({
      name: user.globalName
        ? `${user.globalName} (@${user.username})`
        : user.username,
      iconURL: user.displayAvatarURL({ size: 256 }),
    })
    .setDescription(
      "Uma nova avaliacao foi enviada pela comunidade da Silva Otimizacoes.",
    )
    .addFields(
      {
        name: "Nome",
        value: normalizeFieldValue(reviewData.name),
        inline: true,
      },
      {
        name: "Atendente",
        value: normalizeFieldValue(reviewData.attendant),
        inline: true,
      },
      {
        name: "Real ou Fake?",
        value: normalizeFieldValue(reviewData.realOrFake),
        inline: true,
      },
      {
        name: "Configuracao (do PC)",
        value: normalizeFieldValue(reviewData.pcConfig),
        inline: false,
      },
      {
        name: "Print ou GIF do FPS",
        value: normalizeFieldValue(reviewData.fpsMedia),
        inline: false,
      },
      {
        name: "Cliente",
        value: `<@${user.id}>`,
        inline: true,
      },
      {
        name: "Plano",
        value: `${plan.emoji} ${plan.name}`,
        inline: true,
      },
      {
        name: "Ticket",
        value: ticket.channelId ? `<#${ticket.channelId}>` : "Nao informado",
        inline: true,
      },
    )
    .setFooter({
      text: `${config.brandDisplayName} | Sistema de avaliacoes`,
    })
    .setTimestamp(new Date());

  maybeApplyMedia(embed, reviewData.fpsMedia);

  return embed;
}

module.exports = {
  buildLogEmbed,
  buildPanelPayload,
  buildProofReceivedEmbed,
  buildReviewChannelEmbed,
  buildReviewModal,
  buildReviewRequestComponents,
  buildReviewRequestEmbed,
  buildReviewSentEmbed,
  buildSetupEmbed,
  buildTicketPayload,
};
