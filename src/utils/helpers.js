function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function truncate(value, limit) {
  const text = String(value || "");
  return text.length > limit ? `${text.slice(0, limit - 3)}...` : text;
}

function buildTicketChannelName(username, planKey) {
  const base = `ticket-${slugify(username)}-${slugify(planKey)}`;
  return truncate(base, 90) || "ticket-cliente";
}

function buildPaidChannelName(username) {
  const base = `pago-${slugify(username)}`;
  return truncate(base, 90) || "pago-cliente";
}

function formatDiscordTimestamp(value) {
  if (!value) {
    return "Nao informado";
  }

  const timestamp = Math.floor(new Date(value).getTime() / 1000);

  if (!Number.isFinite(timestamp)) {
    return "Nao informado";
  }

  return `<t:${timestamp}:F>`;
}

function humanizePaymentStatus(status) {
  const map = {
    pending: "Aguardando pagamento",
    in_process: "Em processamento",
    approved: "Pagamento aprovado",
    rejected: "Pagamento recusado",
    cancelled: "Pagamento cancelado",
    refunded: "Pagamento reembolsado",
    charged_back: "Pagamento estornado",
  };

  return map[status] || status || "Status desconhecido";
}

function normalizeCpf(value) {
  return String(value || "").replace(/\D/g, "");
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

module.exports = {
  slugify,
  truncate,
  buildTicketChannelName,
  buildPaidChannelName,
  formatDiscordTimestamp,
  humanizePaymentStatus,
  normalizeCpf,
  isValidEmail,
};
