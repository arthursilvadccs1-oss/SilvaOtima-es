const plans = {
  basica: {
    key: "basica",
    emoji: "⚙️",
    name: "OTIMIZAÇÃO BÁSICA",
    price: 15,
    description:
      "Remove arquivos temporários, melhora a inicialização do sistema e faz uma limpeza geral para deixar o PC mais leve e rápido.",
    shortDescription: "Limpeza geral e inicialização mais leve.",
  },
  media: {
    key: "media",
    emoji: "🚀",
    name: "OTIMIZAÇÃO MÉDIA",
    price: 20,
    description:
      "Ajustes mais avançados no desempenho do sistema, incluindo otimização de processos em segundo plano, cache e serviços desnecessários.",
    shortDescription: "Processos, cache e serviços ajustados.",
  },
  extrema: {
    key: "extrema",
    emoji: "💣",
    name: "OTIMIZAÇÃO EXTREMA",
    price: 25,
    description:
      "Inclui tweaks avançados, desfragmentação profunda e configuração de performance máxima para buscar o maior desempenho possível.",
    shortDescription: "Performance máxima com ajustes avançados.",
  },
  permanente: {
    key: "permanente",
    emoji: "♾️",
    name: "OTIMIZAÇÃO PERMANENTE",
    price: 40,
    description:
      "Pacote definitivo com otimização completa, revisões mensais e manutenção remota para manter o desempenho sempre no topo.",
    shortDescription: "Otimização definitiva com revisões mensais.",
  },
  vip_mensal: {
    key: "vip_mensal",
    emoji: "👑",
    name: "VIP MENSAL",
    price: 50,
    description:
      "Assinatura mensal com 1 otimização extrema por mês, otimizações médias ilimitadas e 1 otimização gratuita para um amigo.",
    shortDescription: "Assinatura mensal com suporte prioritário.",
  },
};

const orderedPlans = [
  plans.basica,
  plans.media,
  plans.extrema,
  plans.permanente,
  plans.vip_mensal,
];

function getPlanByKey(planKey) {
  return plans[planKey] || null;
}

function formatPriceBRL(price) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(price);
}

module.exports = {
  plans,
  orderedPlans,
  getPlanByKey,
  formatPriceBRL,
};
