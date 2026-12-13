import { Badge } from "@/components/ui/badge";
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE, STATUS_LABEL, STATUS_TONE } from "@/lib/format";
import type { AppointmentStatus, PaymentStatus } from "@/lib/types";
export const StatusBadge = ({ s }: { s: AppointmentStatus }) => <Badge className={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Badge>;
export const PayBadge = ({ s }: { s: PaymentStatus }) => <Badge className={PAYMENT_STATUS_TONE[s]}>{PAYMENT_STATUS_LABEL[s]}</Badge>;
