const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const projectRoot = path.resolve(__dirname, "..", "..");
const storeFilePath = path.resolve(projectRoot, "data", "store.json");

const defaultStore = {
  guilds: {},
  tickets: {},
};

function ensureStoreFile() {
  const directory = path.dirname(storeFilePath);

  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, { recursive: true });
  }

  if (!fs.existsSync(storeFilePath)) {
    fs.writeFileSync(
      storeFilePath,
      JSON.stringify(defaultStore, null, 2),
      "utf8",
    );
  }
}

function readStore() {
  ensureStoreFile();

  try {
    const raw = fs.readFileSync(storeFilePath, "utf8");
    const parsed = JSON.parse(raw);

    return {
      guilds: parsed.guilds || {},
      tickets: parsed.tickets || {},
    };
  } catch (_error) {
    fs.writeFileSync(storeFilePath, JSON.stringify(defaultStore, null, 2));
    return { ...defaultStore };
  }
}

function writeStore(store) {
  fs.writeFileSync(storeFilePath, JSON.stringify(store, null, 2), "utf8");
}

function updateStore(mutator) {
  const store = readStore();
  const result = mutator(store);
  writeStore(store);
  return result;
}

function getGuildConfig(guildId) {
  return readStore().guilds[guildId] || null;
}

function saveGuildConfig(guildId, patch) {
  return updateStore((store) => {
    const now = new Date().toISOString();
    const current = store.guilds[guildId] || {
      guildId,
      createdAt: now,
    };

    const nextConfig = {
      ...current,
      ...patch,
      guildId,
      updatedAt: now,
    };

    store.guilds[guildId] = nextConfig;
    return nextConfig;
  });
}

function createTicket(ticketData) {
  return updateStore((store) => {
    const now = new Date().toISOString();
    const ticketId = ticketData.id || randomUUID();
    const ticket = {
      id: ticketId,
      status: "open",
      createdAt: now,
      updatedAt: now,
      ...ticketData,
    };

    store.tickets[ticketId] = ticket;
    return ticket;
  });
}

function getTicket(ticketId) {
  return readStore().tickets[ticketId] || null;
}

function getTicketByChannelId(channelId) {
  const tickets = Object.values(readStore().tickets);
  return tickets.find((ticket) => ticket.channelId === channelId) || null;
}

function updateTicket(ticketId, patch) {
  return updateStore((store) => {
    const current = store.tickets[ticketId];

    if (!current) {
      return null;
    }

    const nextTicket = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };

    store.tickets[ticketId] = nextTicket;
    return nextTicket;
  });
}

function findActiveTicketByUser(guildId, userId) {
  const tickets = Object.values(readStore().tickets);

  return (
    tickets.find(
      (ticket) =>
        ticket.guildId === guildId &&
        ticket.userId === userId &&
        !["paid", "closed"].includes(ticket.status),
    ) || null
  );
}

module.exports = {
  ensureStoreFile,
  getGuildConfig,
  saveGuildConfig,
  createTicket,
  getTicket,
  getTicketByChannelId,
  updateTicket,
  findActiveTicketByUser,
};
