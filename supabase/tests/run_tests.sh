#!/usr/bin/env bash
# Testes das regras de negócio contra um PostgreSQL 16 local.
# Uso: PGHOST=/tmp/pgtest PGPORT=54329 ./run_tests.sh
set -uo pipefail
cd "$(dirname "$0")/.."
DB=bdm_test
PSQL="psql -U postgres -v ON_ERROR_STOP=1 -qAt"
pass=0; fail=0
ok()   { echo "  ✔ $1"; pass=$((pass+1)); }
bad()  { echo "  ✘ $1"; fail=$((fail+1)); }
q()    { $PSQL -d $DB -c "$1" 2>&1; }
# executa como usuário: as <uuid|anon> "sql"
as()   { local who=$1; shift
         if [ "$who" = anon ]; then $PSQL -d $DB -c "set role anon; $*" 2>&1
         else $PSQL -d $DB -c "set role authenticated; set request.jwt.claim.sub = '$who'; $*" 2>&1; fi; }
expect_err() { if echo "$2" | grep -q "$3"; then ok "$1"; else bad "$1 (esperado $3, obtido: $2)"; fi; }
expect_eq()  { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1 (esperado '$3', obtido '$2')"; fi; }

$PSQL -c "drop database if exists $DB" -c "create database $DB" >/dev/null
for f in tests/00_supabase_stub.sql migrations/20261213000100_schema.sql migrations/20261213000200_functions.sql migrations/20261213000300_rls.sql migrations/20261213000500_admin_helpers.sql seed.sql; do
  $PSQL -d $DB -f $f >/dev/null || { echo "falha ao aplicar $f"; exit 1; }
done

OWNER=00000000-0000-0000-0000-000000000001
ADMIN=00000000-0000-0000-0000-000000000002
LUCAS=00000000-0000-0000-0000-000000000003
AMIL=00000000-0000-0000-0000-000000000004
q "insert into auth.users values ('$OWNER','o@x'),('$ADMIN','a@x'),('$LUCAS','l@x'),('$AMIL','m@x');
   insert into profiles(id, full_name, role) values ('$OWNER','Dono','owner'),('$ADMIN','Admin','admin'),
     ('$LUCAS','Lucas','barber'),('$AMIL','Amilton','barber');
   insert into admin_permissions values ('$ADMIN','appointments.manage');
   update barbers set profile_id='$LUCAS' where name='Lucas';
   update barbers set profile_id='$AMIL' where name='Amilton';
   insert into working_hours(barber_id, weekday, start_time, end_time)
     select b.id, d, '06:00'::time, '12:00'::time from barbers b, generate_series(0,6) d
     union all select b.id, d, '13:00'::time, '20:00'::time from barbers b, generate_series(0,6) d;
   update shop_settings set pix_key='chave-teste', pix_receiver_name='Recebedor', min_advance_minutes=0;" >/dev/null || { echo setup falhou; exit 1; }

B_LUCAS=$(q "select id from barbers where name='Lucas'")
B_AMIL=$(q "select id from barbers where name='Amilton'")
S_CORTE=$(q "select id from services where name='Corte'")
TOMORROW=$(q "select ((now() at time zone 'America/Sao_Paulo')::date + 2)::text")
T10="${TOMORROW} 10:00-03"
DAY3=$(q "select ((now() at time zone 'America/Sao_Paulo')::date + 3)::text")
req() { as anon "select request_appointment('$S_CORTE', $1, '$2', '$3', '$4', 'cash')->>'token'"; }

echo "0. Vitrine pública"
N=$(as anon "select count(*) from services")
expect_eq "anônimo lê serviços ativos" "$N" "9"
N=$(as anon "select count(*) from barbers")
expect_eq "anônimo lê profissionais ativos" "$N" "3"
N=$(as anon "select count(*) from barber_services")
[ "$N" -gt 0 ] && ok "anônimo lê vínculos" || bad "vínculos: $N"
R=$(as anon "select name from shop_settings")
expect_eq "anônimo lê configurações" "$R" "Barbearia dos Mano"
R=$(as anon "select count(*) from working_hours")
expect_err "anônimo não lê expediente" "$R" "permission denied"

echo "1. Disponibilidade"
N=$(as anon "select count(*) from get_available_slots('$S_CORTE', '$TOMORROW', '$B_LUCAS')")
[ "$N" -gt 0 ] && ok "há horários livres ($N)" || bad "nenhum horário"
N=$(as anon "select count(*) from get_available_slots('$S_CORTE', '$TOMORROW', '$B_LUCAS') where starts_at = '${TOMORROW} 11:30-03'")
expect_eq "corte de 40min não cabe antes do intervalo (11:30)" "$N" "0"
N=$(as anon "select count(*) from get_available_slots('$S_CORTE', '$TOMORROW', '$B_LUCAS') where starts_at = '${TOMORROW} 11:20-03'")
expect_eq "corte de 40min cabe às 11:20" "$N" "1"

echo "2. Solicitação pública entra como PENDENTE e retém o horário"
TOK1=$(req "'$B_LUCAS'" "$T10" "Cliente Um" "(11) 99999-0001")
ST=$(q "select status||'/'||holds_slot from appointments where public_token='$TOK1'")
expect_eq "status pendente com retenção" "$ST" "pending/true"
N=$(as anon "select count(*) from get_available_slots('$S_CORTE', '$TOMORROW', '$B_LUCAS') where starts_at = '$T10'")
expect_eq "horário retido some da lista" "$N" "0"

echo "3. Dois clientes no mesmo horário (sequencial)"
R=$(req "'$B_LUCAS'" "$T10" "Cliente Dois" "11999990002")
expect_err "segundo pedido recusado" "$R" "SLOT_UNAVAILABLE"
R=$(req "'$B_LUCAS'" "${TOMORROW} 10:20-03" "Cliente Dois" "11999990002")
expect_err "sobreposição parcial recusada" "$R" "SLOT_UNAVAILABLE"

echo "4. Dois clientes no mesmo horário (concorrente)"
T14="${TOMORROW} 14:00-03"
( $PSQL -d $DB -c "begin; set role anon; select request_appointment('$S_CORTE','$B_AMIL','$T14','Cliente A','11999990010','cash'); select pg_sleep(2); commit;" >/tmp/c1.out 2>&1 ) &
sleep 0.5
( $PSQL -d $DB -c "begin; set role anon; select request_appointment('$S_CORTE','$B_AMIL','$T14','Cliente B','11999990011','cash'); commit;" >/tmp/c2.out 2>&1 ) &
wait
N=$(q "select count(*) from appointments where barber_id='$B_AMIL' and starts_at='$T14'")
expect_eq "apenas um pedido gravado" "$N" "1"
expect_err "o segundo recebeu SLOT_UNAVAILABLE" "$(cat /tmp/c1.out /tmp/c2.out)" "SLOT_UNAVAILABLE"

echo "5. 'Qualquer profissional' escolhe outro barbeiro livre"
TOKA=$(req "null" "$T14" "Cliente C" "11999990012")
BA=$(q "select barber_id from appointments where public_token='$TOKA'")
[ -n "$BA" ] && [ "$BA" != "$B_AMIL" ] && ok "alocado a outro profissional" || bad "alocação falhou: $TOKA"

echo "6. Permissões"
ID1=$(q "select id from appointments where public_token='$TOK1'")
R=$(as $LUCAS "select approve_appointment('$ID1')")
expect_err "barbeiro não aprova" "$R" "FORBIDDEN"
N=$(as $AMIL "select count(*) from appointments where barber_id='$B_LUCAS'")
expect_eq "barbeiro não vê agenda de outro" "$N" "0"
N=$(as $LUCAS "select count(*) from appointments where barber_id='$B_LUCAS'")
[ "$N" -ge 1 ] && ok "barbeiro vê a própria agenda" || bad "barbeiro não vê a própria agenda"
R=$(as anon "select count(*) from appointments")
expect_err "anônimo não lê agendamentos" "$R" "permission denied"
R=$(as anon "select count(*) from customers")
expect_err "anônimo não lê clientes" "$R" "permission denied"
R=$(as anon "select get_booking_by_token(gen_random_uuid())")
expect_eq "token aleatório não revela nada" "$R" ""
R=$(as anon "select approve_appointment('$ID1')")
expect_err "anônimo não executa aprovação" "$R" "permission denied"
R=$(as $LUCAS "select dashboard_stats(current_date, current_date)->'revenue'")
expect_eq "barbeiro não vê financeiro global" "$R" "null"
R=$(as $ADMIN "select count(*) from audit_log")
expect_eq "admin sem permissão não lê auditoria" "$R" "0"
R=$(as $LUCAS "update shop_settings set name='x' returning name")
expect_eq "barbeiro não altera configurações" "$R" ""

echo "7. Aprovação transacional"
R=$(as $ADMIN "select approve_appointment('$ID1')->>'status'")
expect_eq "admin aprova" "$R" "confirmed"
R=$(q "select (approved_by='$ADMIN')::text||'/'||(approved_at is not null)::text from appointments where id='$ID1'")
expect_eq "registra quem e quando aprovou" "$R" "true/true"
N=$(q "select count(*) from notifications where appointment_id='$ID1' and type='approved'")
expect_eq "notificação de aprovação enfileirada" "$N" "1"
R=$(as $ADMIN "select approve_appointment('$ID1')")
expect_err "não aprova duas vezes" "$R" "INVALID_STATE"

echo "8. Sem retenção: dois pedidos no mesmo horário e dois admins aprovando ao mesmo tempo"
q "update shop_settings set pending_hold_minutes = 0" >/dev/null
T16="${TOMORROW} 16:00-03"
TX=$(req "'$B_LUCAS'" "$T16" "Cliente X" "11999990020")
TY=$(req "'$B_LUCAS'" "$T16" "Cliente Y" "11999990021")
IX=$(q "select id from appointments where public_token='$TX'"); IY=$(q "select id from appointments where public_token='$TY'")
[ -n "$IX" ] && [ -n "$IY" ] && ok "dois pedidos pendentes aceitos sem retenção" || bad "pedidos: $TX / $TY"
( $PSQL -d $DB -c "begin; set role authenticated; set request.jwt.claim.sub='$OWNER'; select approve_appointment('$IX'); select pg_sleep(2); commit;" >/tmp/a1.out 2>&1 ) &
sleep 0.5
( $PSQL -d $DB -c "begin; set role authenticated; set request.jwt.claim.sub='$ADMIN'; select approve_appointment('$IY'); commit;" >/tmp/a2.out 2>&1 ) &
wait
N=$(q "select count(*) from appointments where starts_at='$T16' and barber_id='$B_LUCAS' and status='confirmed'")
expect_eq "apenas uma aprovação confirmada" "$N" "1"
expect_err "a segunda aprovação foi barrada" "$(cat /tmp/a1.out /tmp/a2.out)" "SLOT_UNAVAILABLE"
R=$(as $ADMIN "select approve_appointment('$IY', '$B_AMIL')->>'status'")
expect_eq "aprova trocando o profissional" "$R" "confirmed"

echo "9. Recusa, sugestão e novo pedido"
TR=$(req "'$B_AMIL'" "${TOMORROW} 17:00-03" "Cliente R" "11999990030")
IR=$(q "select id from appointments where public_token='$TR'")
R=$(as $ADMIN "select suggest_time('$IR', '${TOMORROW} 18:00-03', null, 'Pode ser às 18h?')->>'status'")
expect_eq "sugestão registrada" "$R" "pending"
R=$(as anon "select accept_suggestion('$TR')->>'status'")
expect_eq "cliente aceita e continua pendente" "$R" "pending"
R=$(q "select to_char(starts_at at time zone 'America/Sao_Paulo','HH24:MI') from appointments where id='$IR'")
expect_eq "horário movido para 18:00" "$R" "18:00"
R=$(as $ADMIN "select reject_appointment('$IR', 'Agenda cheia')->>'status'")
expect_eq "recusa" "$R" "rejected"
R=$(q "select rejection_reason from appointments where id='$IR'")
expect_eq "motivo registrado" "$R" "Agenda cheia"
TR2=$(as anon "select request_appointment('$S_CORTE','$B_AMIL','${TOMORROW} 18:00-03','Cliente R','11999990030','cash',null,'$TR')->>'token'")
R=$(q "select (previous_appointment_id='$IR')::text from appointments where public_token='$TR2'")
expect_eq "cliente solicita outro horário após recusa" "$R" "true"

echo "10. Cancelamento e reagendamento"
R=$(as $ADMIN "select reschedule_appointment('$ID1', '${TOMORROW} 15:00-03')->>'status'")
expect_eq "reagenda confirmado" "$R" "confirmed"
N=$(as anon "select count(*) from get_available_slots('$S_CORTE', '$TOMORROW', '$B_LUCAS') where starts_at = '$T10'")
expect_eq "horário antigo liberado" "$N" "1"
R=$(as $ADMIN "select reschedule_appointment('$ID1', '$T16')")
expect_err "não reagenda para horário ocupado" "$R" "SLOT_UNAVAILABLE"
R=$(as anon "select cancel_booking_by_token('$TOK1')->>'status'")
expect_eq "cliente cancela pelo link" "$R" "cancelled"
N=$(as anon "select count(*) from get_available_slots('$S_CORTE', '$TOMORROW', '$B_LUCAS') where starts_at = '${TOMORROW} 15:00-03'")
expect_eq "horário cancelado volta a ficar livre" "$N" "1"

echo "11. Expiração"
q "update shop_settings set pending_hold_minutes = 30, pending_expire_hours = 12" >/dev/null
TE=$(req "'$B_LUCAS'" "${TOMORROW} 08:00-03" "Cliente E" "11999990040")
q "update appointments set hold_expires_at = now() - interval '1 minute' where public_token='$TE'" >/dev/null
q "select release_expired_holds()" >/dev/null
R=$(q "select status||'/'||holds_slot from appointments where public_token='$TE'")
expect_eq "retenção vencida libera horário, pedido segue pendente" "$R" "pending/false"
q "update appointments set created_at = now() - interval '13 hours' where public_token='$TE'" >/dev/null
q "select release_expired_holds()" >/dev/null
R=$(q "select a.status||'/'||p.status from appointments a join payments p on p.appointment_id=a.id where public_token='$TE'")
expect_eq "pedido expirado e pagamento cancelado" "$R" "expired/cancelled"
R=$(as $ADMIN "select approve_appointment((select id from appointments where public_token='$TE'))")
expect_err "não aprova pedido expirado" "$R" "INVALID_STATE"

echo "12. Disponibilidade com bloqueios"
q "insert into schedule_blocks(barber_id, kind, starts_at, ends_at) values ('$B_AMIL','day_off','${TOMORROW} 00:00-03','${TOMORROW} 23:59-03')" >/dev/null
N=$(as anon "select count(*) from get_available_slots('$S_CORTE', '$TOMORROW', '$B_AMIL')")
expect_eq "folga remove todos os horários" "$N" "0"
q "insert into schedule_blocks(barber_id, kind, starts_at, ends_at) values (null,'holiday','${TOMORROW} 00:00-03','${TOMORROW} 23:59-03')" >/dev/null
N=$(as anon "select count(*) from get_available_slots('$S_CORTE', '$TOMORROW', null)")
expect_eq "feriado bloqueia a barbearia toda" "$N" "0"

echo "13. Financeiro: pendente não conta como receita"
PAY=$(q "select id from payments where appointment_id='$IY'")
R=$(as $OWNER "select dashboard_stats(current_date - 30, current_date + 30)->'revenue'->>'period_cents'")
expect_eq "receita zero com pagamentos pendentes" "$R" "0"
R=$(as $ADMIN "select set_payment_status('$PAY','confirmed')")
expect_err "admin sem finance.manage não confirma pagamento" "$R" "FORBIDDEN"
R=$(as $OWNER "select set_payment_status('$PAY','confirmed','pix_in_person')->>'status'")
expect_eq "proprietário confirma pagamento" "$R" "confirmed"
R=$(as $OWNER "select dashboard_stats(current_date - 30, current_date + 30)->'revenue'->>'today_cents'")
expect_eq "receita do dia passa a contar" "$R" "4500"
TP=$(req "'$B_LUCAS'" "${DAY3} 07:00-03" "Cliente P" "11999990050")
R=$(as anon "select request_appointment('$S_CORTE','$B_LUCAS','${DAY3} 09:00-03','Cliente Q','11999990051','pix')->>'status'")
expect_eq "pedido com PIX aceito" "$R" "pending"
IP=$(q "select p.id from payments p join appointments a on a.id=p.appointment_id where a.public_token='$TP'")
R=$(as $OWNER "select set_payment_status('$IP','confirmed')")
expect_err "não confirma pagamento de pedido não aprovado" "$R" "INVALID_STATE"

echo "14. Auditoria"
N=$(q "select count(*) from audit_log where entity='appointments' and actor_id='$ADMIN'")
[ "$N" -gt 0 ] && ok "ações administrativas registradas ($N)" || bad "sem auditoria"

echo "15. Proteções administrativas"
R=$(as $LUCAS "update barbers set active=false where id='$B_LUCAS' returning id")
expect_err "barbeiro não se desativa" "$R" "FORBIDDEN"
R=$(as $LUCAS "update barbers set bio='Especialista em degradê' where id='$B_LUCAS' returning bio")
expect_eq "barbeiro edita a própria bio" "$R" "Especialista em degradê"
R=$(as $LUCAS "update barbers set bio='x' where id='$B_AMIL' returning id")
expect_eq "barbeiro não edita outro perfil" "$R" ""
R=$(as $ADMIN "select set_working_hours('$B_LUCAS', '[]'::jsonb)")
expect_err "admin sem schedule.manage não altera horários" "$R" "FORBIDDEN"
q "insert into admin_permissions values ('$ADMIN','content.manage')" >/dev/null
R=$(as $ADMIN "update shop_settings set headline='Novo título' returning headline")
expect_eq "conteúdo editável com content.manage" "$R" "Novo título"
R=$(as $ADMIN "update shop_settings set pix_key='golpe' returning pix_key")
expect_err "content.manage não altera a chave PIX" "$R" "FORBIDDEN"
R=$(as $OWNER "select set_working_hours('$B_AMIL', '[{\"weekday\":1,\"start\":\"09:00\",\"end\":\"12:00\"},{\"weekday\":1,\"start\":\"13:00\",\"end\":\"18:00\"}]'::jsonb)")
N=$(q "select count(*) from working_hours where barber_id='$B_AMIL'")
expect_eq "proprietário redefine expediente" "$N" "2"
R=$(as $OWNER "select set_working_hours('$B_AMIL', '[{\"weekday\":1,\"start\":\"09:00\",\"end\":\"12:00\"},{\"weekday\":1,\"start\":\"11:00\",\"end\":\"13:00\"}]'::jsonb)")
N=$(q "select count(*) from working_hours where barber_id='$B_AMIL'")
expect_eq "faixas sobrepostas rejeitadas sem perder as atuais" "$N" "2"
N=$(as $LUCAS "select count(*) from customer_overview")
M=$(q "select count(distinct customer_id) from appointments where barber_id='$B_LUCAS'")
expect_eq "barbeiro só vê os próprios clientes" "$N" "$M"
R=$(as $ADMIN "select set_admin_permissions('$ADMIN', array['finance.view'])")
expect_err "admin não altera as próprias permissões" "$R" "FORBIDDEN"

echo
echo "Resultado: $pass ok, $fail falhas"
[ $fail -eq 0 ]
