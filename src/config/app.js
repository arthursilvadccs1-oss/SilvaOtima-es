const path = require("path");

const projectRoot = path.resolve(__dirname, "..", "..");

require("dotenv").config({
  path: path.resolve(projectRoot, ".env"),
  quiet: true,
});

function isDiscordId(value) {
  return /^\d{17,20}$/.test(String(value || "").trim());
}

function resolveDiscordTarget(value, fallbackName) {
  if (isDiscordId(value)) {
    return {
      id: String(value).trim(),
      name: fallbackName,
    };
  }

  return {
    id: "",
    name: value || fallbackName,
  };
}

const salesCategoryTarget = resolveDiscordTarget(
  process.env.SALES_CATEGORY_NAME,
  "💜・silva-otimizacoes",
);
const panelChannelTarget = resolveDiscordTarget(
  process.env.PANEL_CHANNEL_NAME,
  "🛒・painel",
);
const logChannelTarget = resolveDiscordTarget(
  process.env.LOG_CHANNEL_NAME,
  "📦・logs-pagamento",
);
const ticketsCategoryTarget = resolveDiscordTarget(
  process.env.TICKETS_CATEGORY_NAME,
  "🎫・tickets",
);
const paidCategoryTarget = resolveDiscordTarget(
  process.env.PAID_CATEGORY_NAME,
  "💸・pagos",
);

const config = {
  discordToken: process.env.DISCORD_TOKEN || "",
  discordClientId: process.env.DISCORD_CLIENT_ID || "",
  discordGuildId: process.env.DISCORD_GUILD_ID || "",
  staffRoleId: process.env.STAFF_ROLE_ID || "",
  reviewChannelId: process.env.REVIEW_CHANNEL_ID || "1437181203907346455",
  brandName: process.env.BRAND_NAME || "Silva Otimizacoes",
  brandDisplayName: process.env.BRAND_DISPLAY_NAME || "Silva Otimizacoes",
  brandColor: process.env.BRAND_COLOR || "#8E44AD",
  panelGifUrl: process.env.PANEL_GIF_URL || "",
  pixKey: process.env.PIX_KEY || "61999092639",
  pixKeyLabel: process.env.PIX_KEY_LABEL || "61999092639",
  pixInstructions:
    process.env.PIX_INSTRUCTIONS ||
    "Pague na chave Pix abaixo e envie o comprovante em imagem ou PDF neste ticket para mover automaticamente para a categoria de pagos.",
  salesCategoryId: salesCategoryTarget.id,
  salesCategoryName: salesCategoryTarget.name,
  panelChannelId: panelChannelTarget.id,
  panelChannelName: panelChannelTarget.name,
  logChannelId: logChannelTarget.id,
  logChannelName: logChannelTarget.name,
  ticketsCategoryId: ticketsCategoryTarget.id,
  ticketsCategoryName: ticketsCategoryTarget.name,
  paidCategoryId: paidCategoryTarget.id,
  paidCategoryName: paidCategoryTarget.name,
};

function ensureDiscordConfig() {
  const missing = [];

  if (!config.discordToken || config.discordToken.includes("COLE_O_TOKEN")) {
    missing.push("DISCORD_TOKEN");
  }

  if (
    !config.discordClientId ||
    config.discordClientId.includes("COLE_O_CLIENT_ID")
  ) {
    missing.push("DISCORD_CLIENT_ID");
  }

  if (
    !config.discordGuildId ||
    config.discordGuildId.includes("COLE_O_ID_DO_SERVIDOR")
  ) {
    missing.push("DISCORD_GUILD_ID");
  }

  if (missing.length) {
    throw new Error(
      `Preencha estas variaveis no .env antes de iniciar: ${missing.join(", ")}`,
    );
  }
}

module.exports = {
  config,
  ensureDiscordConfig,
};
