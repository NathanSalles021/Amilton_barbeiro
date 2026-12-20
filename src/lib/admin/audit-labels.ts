/** Nomes amigáveis do histórico de alterações (audit_log). */
export const AUDIT_ENTITY: Record<string, string> = {
  appointments: "Agendamento", payments: "Pagamento", customers: "Cliente", barbers: "Profissional", services: "Serviço",
  barber_services: "Serviço x profissional", working_hours: "Expediente", schedule_blocks: "Bloqueio", schedule_overrides: "Horário excepcional",
  shop_settings: "Configurações do site", profiles: "Usuário", admin_permissions: "Permissão", gallery_images: "Galeria", reviews: "Avaliação", payment_receipts: "Comprovante",
};
export const AUDIT_ACTION: Record<string, string> = { insert: "criou", update: "alterou", delete: "excluiu" };
