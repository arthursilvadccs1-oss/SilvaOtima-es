const {
  ChannelType,
  Client,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
} = require("discord.js");

const { config, ensureDiscordConfig } = require("./config/app");
const { getPlanByKey } = require("./config/plans");
const {
  createTicket,
  ensureStoreFile,
  findActiveTicketByUser,
  getGuildConfig,
  getTicket,
  getTicketByChannelId,
  saveGuildConfig,
  updateTicket,
} = require("./services/store");
const {
  buildPaidChannelName,
  buildTicketChannelName,
} = require("./utils/helpers");
const {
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
} = require("./utils/ui");

ensureStoreFile();
ensureDiscordConfig();

const commands = [
  new SlashCommandBuilder()
    .setName("setuppainel")
    .setDescription("Cria as categorias e envia o painel da Silva Otimizacoes.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  new SlashCommandBuilder()
    .setName("finalizarotimizacao")
    .setDescription("Envia o pedido de avaliacao para o cliente deste ticket.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false),
];

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

async function registerSlashCommands() {
  const rest = new REST({ version: "10" }).setToken(config.discordToken);
  const applicationId =
    client.application?.id || client.user?.id || config.discordClientId;

  const body = commands.map((command) => command.toJSON());

  try {
    await rest.put(
      Routes.applicationGuildCommands(
        applicationId,
        config.discordGuildId,
      ),
      { body },
    );

    console.log(
      `[Bot] Comandos registrados no servidor ${config.discordGuildId}.`,
    );
  } catch (error) {
    const isMissingAccess =
      error?.status === 403 || error?.code === 50001;

    if (!isMissingAccess) {
      throw error;
    }

    console.warn(
      `[Bot] Sem acesso ao servidor ${config.discordGuildId} para registrar comandos. Usando registro global.`,
    );

    await rest.put(Routes.applicationCommands(applicationId), {
      body,
    });

    console.log("[Bot] Comandos registrados globalmente.");
  }
}

function memberCanManageTickets(member) {
  if (!member) {
    return false;
  }

  if (member.permissions?.has(PermissionFlagsBits.Administrator)) {
    return true;
  }

  if (member.permissions?.has(PermissionFlagsBits.ManageChannels)) {
    return true;
  }

  if (config.staffRoleId && member.roles?.cache?.has(config.staffRoleId)) {
    return true;
  }

  return false;
}

async function fetchChannelSafe(guild, channelId) {
  if (!channelId) {
    return null;
  }

  return (
    guild.channels.cache.get(channelId) ||
    guild.channels.fetch(channelId).catch(() => null)
  );
}

async function getOrCreateCategory(guild, existingId, name) {
  const existing = await fetchChannelSafe(guild, existingId);

  if (existing?.type === ChannelType.GuildCategory) {
    return existing;
  }

  const byName =
    guild.channels.cache.find(
      (channel) =>
        channel.type === ChannelType.GuildCategory && channel.name === name,
    ) || null;

  if (byName) {
    return byName;
  }

  return guild.channels.create({
    name,
    type: ChannelType.GuildCategory,
  });
}

async function getOrCreateTextChannel(guild, existingId, name, parentId) {
  const existing = await fetchChannelSafe(guild, existingId);

  if (existing?.type === ChannelType.GuildText) {
    if (existing.parentId !== parentId) {
      await existing.setParent(parentId);
    }

    return existing;
  }

  const byName =
    guild.channels.cache.find(
      (channel) =>
        channel.type === ChannelType.GuildText && channel.name === name,
    ) || null;

  if (byName) {
    if (byName.parentId !== parentId) {
      await byName.setParent(parentId);
    }

    return byName;
  }

  return guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: parentId,
  });
}

async function sendOrRefreshPanel(panelChannel, guildConfig) {
  if (guildConfig?.lastPanelMessageId) {
    const previousMessage = await panelChannel.messages
      .fetch(guildConfig.lastPanelMessageId)
      .catch(() => null);

    if (previousMessage?.author?.id === client.user.id) {
      await previousMessage.delete().catch(() => null);
    }
  }

  return panelChannel.send(buildPanelPayload());
}

async function runSetup(guild) {
  const existingConfig = getGuildConfig(guild.id);
  const salesCategory = await getOrCreateCategory(
    guild,
    existingConfig?.salesCategoryId || config.salesCategoryId,
    config.salesCategoryName,
  );
  const ticketsCategory = await getOrCreateCategory(
    guild,
    existingConfig?.ticketsCategoryId || config.ticketsCategoryId,
    config.ticketsCategoryName,
  );
  const paidCategory = await getOrCreateCategory(
    guild,
    existingConfig?.paidCategoryId || config.paidCategoryId,
    config.paidCategoryName,
  );
  const panelChannel = await getOrCreateTextChannel(
    guild,
    existingConfig?.panelChannelId || config.panelChannelId,
    config.panelChannelName,
    salesCategory.id,
  );
  const logChannel = await getOrCreateTextChannel(
    guild,
    existingConfig?.logChannelId || config.logChannelId,
    config.logChannelName,
    salesCategory.id,
  );
  const panelMessage = await sendOrRefreshPanel(panelChannel, existingConfig);

  return saveGuildConfig(guild.id, {
    salesCategoryId: salesCategory.id,
    ticketsCategoryId: ticketsCategory.id,
    paidCategoryId: paidCategory.id,
    panelChannelId: panelChannel.id,
    logChannelId: logChannel.id,
    lastPanelMessageId: panelMessage.id,
  });
}

async function fetchReviewChannel(guild) {
  if (!config.reviewChannelId) {
    return null;
  }

  return (
    guild.channels.cache.get(config.reviewChannelId) ||
    guild.channels.fetch(config.reviewChannelId).catch(() => null)
  );
}

function buildPermissionOverwrites(guild, userId) {
  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.ManageChannels,
      ],
    },
    {
      id: userId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    },
  ];

  if (config.staffRoleId) {
    overwrites.push({
      id: config.staffRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    });
  }

  return overwrites;
}

async function createTicketFromPlan(interaction, planKey) {
  const plan = getPlanByKey(planKey);

  if (!plan) {
    await interaction.reply({
      content: "Nao encontrei o plano selecionado.",
      ephemeral: true,
    });
    return;
  }

  const existingTicket = findActiveTicketByUser(
    interaction.guildId,
    interaction.user.id,
  );

  if (existingTicket) {
    await interaction.reply({
      content: `Voce ja possui um ticket aberto em <#${existingTicket.channelId}>.`,
      ephemeral: true,
    });
    return;
  }

  const guildConfig = getGuildConfig(interaction.guildId);

  if (!guildConfig?.ticketsCategoryId) {
    await interaction.reply({
      content:
        "O servidor ainda nao foi configurado. Um administrador precisa usar /setuppainel primeiro.",
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const channel = await interaction.guild.channels.create({
    name: buildTicketChannelName(interaction.user.username, plan.key),
    type: ChannelType.GuildText,
    parent: guildConfig.ticketsCategoryId,
    topic: `ticket:${interaction.user.id}:${plan.key}`,
    permissionOverwrites: buildPermissionOverwrites(
      interaction.guild,
      interaction.user.id,
    ),
  });

  const ticket = createTicket({
    guildId: interaction.guildId,
    channelId: channel.id,
    userId: interaction.user.id,
    username: interaction.user.username,
    planKey: plan.key,
    status: "open",
  });

  await channel.send(buildTicketPayload(interaction.user, plan, ticket));

  await interaction.editReply({
    content: `Seu ticket foi criado com sucesso em <#${channel.id}>.`,
  });
}

function buildProofUrl(message) {
  return `https://discord.com/channels/${message.guildId}/${message.channelId}/${message.id}`;
}

async function sendLogMessage(ticket, plan, proofUrl) {
  const guildConfig = getGuildConfig(ticket.guildId);

  if (!guildConfig?.logChannelId) {
    return;
  }

  const logChannel = await client.channels
    .fetch(guildConfig.logChannelId)
    .catch(() => null);

  if (!logChannel?.isTextBased()) {
    return;
  }

  await logChannel
    .send({
      embeds: [buildLogEmbed(ticket, plan, proofUrl)],
    })
    .catch(() => null);
}

async function moveTicketToPaid(ticketId, message) {
  const ticket = getTicket(ticketId);

  if (!ticket || ticket.status === "paid") {
    return;
  }

  const plan = getPlanByKey(ticket.planKey);

  if (!plan) {
    return;
  }

  const guildConfig = getGuildConfig(ticket.guildId);
  const channel = await client.channels.fetch(ticket.channelId).catch(() => null);

  updateTicket(ticket.id, {
    status: "paid",
    paidAt: new Date().toISOString(),
    proofMessageId: message.id,
    proofMessageUrl: buildProofUrl(message),
    proofAttachmentCount: message.attachments.size,
  });

  if (channel) {
    if (
      guildConfig?.paidCategoryId &&
      channel.parentId !== guildConfig.paidCategoryId
    ) {
      await channel.setParent(guildConfig.paidCategoryId, {
        lockPermissions: false,
      });
    }

    await channel.setName(buildPaidChannelName(ticket.username)).catch(() => null);
    await channel.send({
      content: `<@${ticket.userId}> comprovante recebido com sucesso.`,
      embeds: [buildProofReceivedEmbed(plan)],
    });
  }

  await sendLogMessage(ticket, plan, buildProofUrl(message));
}

async function requestReview(interaction) {
  const ticket = getTicketByChannelId(interaction.channelId);

  if (!ticket) {
    await interaction.reply({
      content: "Esse comando precisa ser usado dentro de um ticket valido.",
      ephemeral: true,
    });
    return;
  }

  if (!memberCanManageTickets(interaction.member)) {
    await interaction.reply({
      content: "Voce nao tem permissao para finalizar este atendimento.",
      ephemeral: true,
    });
    return;
  }

  if (ticket.status !== "paid") {
    await interaction.reply({
      content:
        "A avaliacao so pode ser solicitada depois que o ticket estiver na etapa de pagos.",
      ephemeral: true,
    });
    return;
  }

  const plan = getPlanByKey(ticket.planKey);

  if (!plan) {
    await interaction.reply({
      content: "Nao consegui localizar o plano vinculado a este ticket.",
      ephemeral: true,
    });
    return;
  }

  const reviewChannel = await fetchReviewChannel(interaction.guild);

  if (!reviewChannel?.isTextBased()) {
    await interaction.reply({
      content:
        "O canal de avaliacoes nao foi encontrado. Confira o REVIEW_CHANNEL_ID no .env.",
      ephemeral: true,
    });
    return;
  }

  const ticketOwnerMember =
    interaction.guild.members.cache.get(ticket.userId) ||
    (await interaction.guild.members.fetch(ticket.userId).catch(() => null));
  const ticketOwnerUser =
    ticketOwnerMember?.user ||
    (await client.users.fetch(ticket.userId).catch(() => null));

  updateTicket(ticket.id, {
    reviewStatus: "requested",
    reviewRequestedAt: new Date().toISOString(),
    reviewRequestedBy: interaction.user.id,
  });

  await interaction.channel.send({
    content: `<@${ticket.userId}> sua otimizacao foi finalizada e sua avaliacao ja pode ser enviada.`,
    embeds: [
      buildReviewRequestEmbed(
        ticketOwnerUser || interaction.user,
        plan,
        interaction.user,
      ),
    ],
    components: buildReviewRequestComponents(ticket.id),
  });

  await interaction.reply({
    content: "Pedido de avaliacao enviado no ticket com sucesso.",
    ephemeral: true,
  });
}

async function openReviewModal(interaction, ticketId) {
  const ticket = getTicket(ticketId);

  if (!ticket) {
    await interaction.reply({
      content: "Nao encontrei esse ticket para abrir a avaliacao.",
      ephemeral: true,
    });
    return;
  }

  if (interaction.user.id !== ticket.userId) {
    await interaction.reply({
      content: "Somente o dono do ticket pode enviar a avaliacao.",
      ephemeral: true,
    });
    return;
  }

  if (ticket.reviewStatus === "submitted") {
    await interaction.reply({
      content: "Sua avaliacao deste ticket ja foi enviada.",
      ephemeral: true,
    });
    return;
  }

  await interaction.showModal(buildReviewModal(ticket));
}

async function submitReview(interaction, ticketId) {
  const ticket = getTicket(ticketId);

  if (!ticket) {
    await interaction.reply({
      content: "Esse ticket nao foi encontrado para enviar a avaliacao.",
      ephemeral: true,
    });
    return;
  }

  if (interaction.user.id !== ticket.userId) {
    await interaction.reply({
      content: "Somente o dono do ticket pode concluir a avaliacao.",
      ephemeral: true,
    });
    return;
  }

  const plan = getPlanByKey(ticket.planKey);

  if (!plan) {
    await interaction.reply({
      content: "Nao consegui localizar o plano deste ticket.",
      ephemeral: true,
    });
    return;
  }

  const reviewChannel = await fetchReviewChannel(interaction.guild);

  if (!reviewChannel?.isTextBased()) {
    await interaction.reply({
      content:
        "O canal de avaliacoes nao foi encontrado. Confira o REVIEW_CHANNEL_ID no .env.",
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const reviewData = {
    name: interaction.fields.getTextInputValue("name").trim(),
    attendant: interaction.fields.getTextInputValue("attendant").trim(),
    pcConfig: interaction.fields.getTextInputValue("pcConfig").trim(),
    realOrFake: interaction.fields.getTextInputValue("realOrFake").trim(),
    fpsMedia: interaction.fields.getTextInputValue("fpsMedia").trim(),
  };

  const reviewMessage = await reviewChannel.send({
    embeds: [
      buildReviewChannelEmbed({
        user: interaction.user,
        plan,
        reviewData,
        ticket,
      }),
    ],
  });

  updateTicket(ticket.id, {
    reviewStatus: "submitted",
    reviewSubmittedAt: new Date().toISOString(),
    reviewMessageId: reviewMessage.id,
    reviewChannelId: reviewChannel.id,
    reviewMessageUrl: `https://discord.com/channels/${interaction.guildId}/${reviewChannel.id}/${reviewMessage.id}`,
    reviewData,
  });

  await interaction.editReply({
    embeds: [buildReviewSentEmbed(plan)],
  });

  if (interaction.channel?.isTextBased()) {
    await interaction.channel.send({
      content: `<@${ticket.userId}> obrigado pela sua avaliacao.`,
      embeds: [buildReviewSentEmbed(plan)],
    });
  }
}

async function handleProofMessage(message) {
  if (message.author.bot || !message.guild || !message.channel) {
    return;
  }

  const ticket = getTicketByChannelId(message.channelId);

  if (!ticket || ticket.status === "paid") {
    return;
  }

  if (ticket.userId !== message.author.id) {
    return;
  }

  if (message.attachments.size === 0) {
    return;
  }

  await moveTicketToPaid(ticket.id, message);
}

client.once("clientReady", async () => {
  console.log(`[Bot] ${client.user.tag} conectado.`);
  await registerSlashCommands();
  console.log("[Bot] Comandos slash registrados e escuta de comprovantes ativa.");
});

client.on("interactionCreate", async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "setuppainel") {
        await interaction.deferReply({ ephemeral: true });
        const setupConfig = await runSetup(interaction.guild);

        await interaction.editReply({
          embeds: [
            buildSetupEmbed({
              panelChannelId: setupConfig.panelChannelId,
              ticketsCategoryId: setupConfig.ticketsCategoryId,
              paidCategoryId: setupConfig.paidCategoryId,
              reviewChannelId: config.reviewChannelId,
            }),
          ],
        });
      } else if (interaction.commandName === "finalizarotimizacao") {
        await requestReview(interaction);
      }

      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("review-open:")) {
      const [, ticketId] = interaction.customId.split(":");
      await openReviewModal(interaction, ticketId);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("review-submit:")
    ) {
      const [, ticketId] = interaction.customId.split(":");
      await submitReview(interaction, ticketId);
      return;
    }

    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "plan-select"
    ) {
      const [planKey] = interaction.values;
      await createTicketFromPlan(interaction, planKey);
    }
  } catch (error) {
    console.error("[Interaction] Erro:", error);

    const replyPayload = {
      content: "Algo deu errado ao processar essa acao. Tente novamente.",
      ephemeral: true,
    };

    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(replyPayload).catch(() => null);
      return;
    }

    await interaction.reply(replyPayload).catch(() => null);
  }
});

client.on("messageCreate", async (message) => {
  try {
    await handleProofMessage(message);
  } catch (error) {
    console.error("[Comprovante] Erro ao processar mensagem:", error);
  }
});

client.login(config.discordToken).catch((error) => {
  console.error("[Bot] Falha ao iniciar sessao no Discord:", error);
  process.exitCode = 1;
});
