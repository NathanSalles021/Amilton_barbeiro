const MESSAGES: Record<string, string> = {
  SLOT_UNAVAILABLE: "Esse horário acabou de ficar indisponível. Escolha outro horário.",
  SLOT_TAKEN: "Esse horário já está ocupado.",
  OUTSIDE_WORKING_HOURS: "Fora do expediente do profissional.",
  BLOCKED: "O profissional não atende nesse período (folga, férias ou bloqueio).",
  TOO_SOON: "Esse horário está muito próximo. Escolha um horário mais tarde.",
  TOO_FAR: "Ainda não abrimos a agenda para essa data.",
  IN_THE_PAST: "Esse horário já passou.",
  BARBER_UNAVAILABLE: "Profissional indisponível.",
  BARBER_DOES_NOT_OFFER_SERVICE: "Esse profissional não realiza o serviço escolhido.",
  SERVICE_UNAVAILABLE: "Serviço indisponível no momento.",
  INVALID_PHONE: "Informe um celular válido com DDD.",
  INVALID_NAME: "Informe seu nome completo.",
  NOTES_TOO_LONG: "A observação é muito longa.",
  PAYMENT_METHOD_NOT_ACCEPTED: "Forma de pagamento indisponível.",
  TOO_MANY_PENDING: "Você já tem solicitações aguardando aprovação. Aguarde a resposta antes de pedir outra.",
  TOO_LATE_TO_CANCEL: "O prazo para cancelar pelo site terminou. Fale com a barbearia pelo WhatsApp.",
  TOO_MANY_RECEIPTS: "Limite de comprovantes atingido.",
  INVALID_STATE: "Essa ação não é possível no status atual. Atualize a página.",
  NOT_STARTED_YET: "O atendimento ainda não começou.",
  NOT_FOUND: "Registro não encontrado.",
  FORBIDDEN: "Você não tem permissão para essa ação.",
  INVALID_AMOUNT: "Valor inválido.",
  COUPON_INVALID: "Cupom não encontrado ou inativo.",
  COUPON_EXPIRED: "Esse cupom está fora do período de validade.",
  COUPON_NOT_APPLICABLE: "Esse cupom não vale para o serviço escolhido.",
  COUPON_LIMIT: "Esse cupom atingiu o limite de usos.",
  SUPABASE_NOT_CONFIGURED: "O sistema ainda não foi configurado (Supabase).",
  SUPABASE_SERVICE_ROLE_NOT_CONFIGURED: "O sistema ainda não foi configurado (chave secreta do Supabase).",
};

/** Traduz erros do banco (códigos de negócio, constraints) em mensagens amigáveis. */
export function friendlyError(err: unknown): string {
  const e = err as { message?: string; details?: string; code?: string } | null;
  const msg = e?.message ?? String(err ?? "");
  if (e?.code === "23P01") return MESSAGES.SLOT_UNAVAILABLE;
  if (e?.code === "23503") return "Não é possível excluir: existem registros vinculados. Desative em vez de excluir.";
  if (e?.code === "23505") return "Já existe um registro com esses dados.";
  if (e?.code === "42501" || /row-level security/i.test(msg)) return MESSAGES.FORBIDDEN;
  if (MESSAGES[msg]) {
    if (msg === "SLOT_UNAVAILABLE" && e?.details && MESSAGES[e.details]) return MESSAGES[e.details];
    return MESSAGES[msg];
  }
  if (/^(Campo inválido|Imagem muito grande|Formato de imagem|Informe|Selecione)/.test(msg)) return msg;
  console.error("[erro]", err);
  return "Algo deu errado. Tente novamente em instantes.";
}
