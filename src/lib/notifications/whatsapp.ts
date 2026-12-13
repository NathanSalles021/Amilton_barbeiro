import "server-only";

/**
 * Integração com a WhatsApp Business Cloud API (Meta).
 * Fica ativa somente quando WHATSAPP_TOKEN e WHATSAPP_PHONE_NUMBER_ID estão configurados.
 *
 * Mensagens iniciadas pela empresa exigem MODELOS (templates) aprovados pela Meta.
 * Cada tipo de notificação usa um modelo cujo nome vem de variável de ambiente
 * (ex.: WHATSAPP_TEMPLATE_APPROVED) e recebe um único parâmetro de corpo {{1}} com o texto.
 * Sem modelo configurado para o tipo, a notificação permanece na fila para envio manual.
 */
const TEMPLATE_ENV: Record<string, string> = {
  request_received: "WHATSAPP_TEMPLATE_REQUEST_RECEIVED",
  approved: "WHATSAPP_TEMPLATE_APPROVED",
  rejected: "WHATSAPP_TEMPLATE_REJECTED",
  suggestion: "WHATSAPP_TEMPLATE_SUGGESTION",
  rescheduled: "WHATSAPP_TEMPLATE_RESCHEDULED",
  cancelled: "WHATSAPP_TEMPLATE_CANCELLED",
  reminder: "WHATSAPP_TEMPLATE_REMINDER",
};

export function whatsappConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}
export function templateFor(type: string): string | null {
  const k = TEMPLATE_ENV[type];
  return (k && process.env[k]) || null;
}

export async function sendWhatsAppTemplate(to: string, template: string, bodyText: string): Promise<{ id: string }> {
  const version = process.env.WHATSAPP_API_VERSION ?? "v21.0";
  const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: template,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG ?? "pt_BR" },
        components: [{ type: "body", parameters: [{ type: "text", text: bodyText.slice(0, 1000) }] }],
      },
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message ?? `HTTP ${res.status}`);
  return { id: json?.messages?.[0]?.id ?? "" };
}
