"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { ImageInput } from "@/components/ui/image-input";
import { BLOCK_LABEL, WEEKDAYS, fmtDateTime } from "@/lib/format";
import {
  addBlockAction, addOverrideAction, createBarberAction, deleteBlockAction, deleteOverrideAction,
  setBarberServicesAction, setHoursAction, updateBarberAction,
} from "./actions";

export function NewBarberForm() {
  return (
    <ActionForm action={createBarberAction} className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome"><Input name="name" required minLength={2} maxLength={80} placeholder="Como aparece no site" /></Field>
      <Field label="Especialidades" hint="Separe por vírgula. Ex.: Degradê, Barba"><Input name="specialties" /></Field>
      <Field label="Apresentação (opcional)" className="sm:col-span-2"><Textarea name="bio" maxLength={400} /></Field>
      <ImageInput name="photo" label="Foto de perfil (opcional)" aspect="aspect-[4/5]" removable={false} className="sm:col-span-2" hint="Retrato vertical funciona melhor. JPG, PNG ou WEBP até 12 MB." />
      <p className="text-xs text-smoke sm:col-span-2">Na próxima tela, defina os serviços e o expediente: o profissional só aparece no agendamento depois disso.</p>
      <div className="sm:col-span-2"><SubmitButton className="w-full sm:w-auto" pendingText="Cadastrando…">Cadastrar profissional</SubmitButton></div>
    </ActionForm>
  );
}

export function BarberProfileForm({ b, canManage, users }: {
  b: { id: string; name: string; bio: string | null; specialties: string[]; instagram_url: string | null; active: boolean; display_order: number; profile_id: string | null; photo_url: string | null };
  canManage: boolean; users: { id: string; full_name: string }[];
}) {
  return (
    <ActionForm action={updateBarberAction} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={b.id} />
      <Field label="Nome"><Input name="name" defaultValue={b.name} required /></Field>
      <Field label="Instagram (URL)"><Input name="instagram_url" type="url" defaultValue={b.instagram_url ?? ""} /></Field>
      <Field label="Apresentação" className="sm:col-span-2"><Textarea name="bio" defaultValue={b.bio ?? ""} maxLength={400} /></Field>
      <Field label="Especialidades" hint="Separe por vírgula. Ex.: Degradê, Platinado" className="sm:col-span-2"><Input name="specialties" defaultValue={b.specialties.join(", ")} /></Field>
      <ImageInput name="photo" label="Foto de perfil" currentUrl={b.photo_url} aspect="aspect-[4/5]" className="sm:col-span-2" hint="Retrato vertical. JPG, PNG ou WEBP até 12 MB; otimizada automaticamente." />
      {canManage && (
        <>
          <Field label="Usuário de acesso ao painel" hint="Vincule para o barbeiro ver a própria agenda.">
            <Select name="profile_id" defaultValue={b.profile_id ?? ""}>
              <option value="">Sem acesso</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
            </Select>
          </Field>
          <div className="flex items-end"><Checkbox name="active" label="Ativo (aparece no site e recebe agendamentos)" defaultChecked={b.active} /></div>
        </>
      )}
      <div className="sm:col-span-2"><SubmitButton className="w-full sm:w-auto">Salvar perfil</SubmitButton></div>
    </ActionForm>
  );
}

export function BarberServicesForm({ id, services, selected }: { id: string; services: { id: string; name: string }[]; selected: string[] }) {
  return (
    <ActionForm action={setBarberServicesAction} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-2 sm:grid-cols-2">
        {services.map((s) => <Checkbox key={s.id} name="service_ids" value={s.id} label={s.name} defaultChecked={selected.includes(s.id)} />)}
      </div>
      <SubmitButton size="sm">Salvar serviços</SubmitButton>
    </ActionForm>
  );
}

export function HoursForm({ id, byDay }: { id: string; byDay: string[] }) {
  return (
    <ActionForm action={setHoursAction} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <p className="text-xs text-smoke">Informe uma ou mais faixas por dia, separadas por vírgula (ex.: <code>09:00-12:00, 13:00-19:00</code>). Deixe vazio nos dias de folga fixa.</p>
      <div className="grid gap-2">
        {WEEKDAYS.map((w, d) => (
          <label key={d} className="grid grid-cols-[120px_1fr] items-center gap-3 text-sm">
            <span className="text-smoke">{w}</span>
            <Input name={`day_${d}`} defaultValue={byDay[d]} placeholder="Folga" />
          </label>
        ))}
      </div>
      <SubmitButton size="sm">Salvar horários</SubmitButton>
    </ActionForm>
  );
}

export function OverridesForm({ id, items }: { id: string; items: { id: string; date: string; start_time: string; end_time: string; note: string | null }[] }) {
  return (
    <div className="space-y-3">
      {items.length > 0 && (
        <ul className="space-y-1 text-sm">
          {items.map((o) => (
            <li key={o.id} className="flex items-center justify-between rounded-lg bg-coal px-3 py-2">
              <span>{o.date.split("-").reverse().join("/")} · {o.start_time.slice(0, 5)}–{o.end_time.slice(0, 5)} {o.note && <span className="text-smoke">· {o.note}</span>}</span>
              <ActionForm action={deleteOverrideAction} confirm="Remover este horário excepcional?" confirmLabel="Remover">
                <input type="hidden" name="override_id" value={o.id} />
                <button className="text-xs text-red-300 hover:underline">Remover</button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
      <ActionForm action={addOverrideAction} className="grid gap-2 sm:grid-cols-5 sm:items-end">
        <input type="hidden" name="id" value={id} />
        <Field label="Data"><Input type="date" name="date" required /></Field>
        <Field label="Início"><Input type="time" name="start" required /></Field>
        <Field label="Fim"><Input type="time" name="end" required /></Field>
        <Field label="Nota"><Input name="note" maxLength={80} /></Field>
        <SubmitButton size="sm" variant="outline">Adicionar</SubmitButton>
      </ActionForm>
      <p className="text-xs text-smoke">Numa data com horário excepcional, o expediente semanal é substituído pelas faixas cadastradas aqui.</p>
    </div>
  );
}

export function BlocksForm({ barberId, items, barbers }: {
  barberId: string | null;
  items: { id: string; kind: keyof typeof BLOCK_LABEL; starts_at: string; ends_at: string; reason: string | null; barber_name?: string | null }[];
  barbers?: { id: string; name: string }[];
}) {
  return (
    <div className="space-y-3">
      {items.length > 0 && (
        <ul className="space-y-1 text-sm">
          {items.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 rounded-lg bg-coal px-3 py-2">
              <span><strong>{BLOCK_LABEL[b.kind]}</strong>{b.barber_name !== undefined && ` · ${b.barber_name ?? "Toda a barbearia"}`} · {fmtDateTime(b.starts_at)} → {fmtDateTime(b.ends_at)}{b.reason && <span className="text-smoke"> · {b.reason}</span>}</span>
              <ActionForm action={deleteBlockAction} confirm="Remover este bloqueio?" confirmLabel="Remover">
                <input type="hidden" name="block_id" value={b.id} />
                <button className="text-xs text-red-300 hover:underline">Remover</button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
      <ActionForm action={addBlockAction} className="grid gap-2 sm:grid-cols-3 sm:items-end">
        {barbers ? (
          <Field label="Profissional">
            <Select name="barber_id" defaultValue="">
              <option value="">Toda a barbearia</option>
              {barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
        ) : <input type="hidden" name="barber_id" value={barberId ?? ""} />}
        <Field label="Tipo">
          <Select name="kind" defaultValue={barbers ? "holiday" : "day_off"}>
            {Object.entries(BLOCK_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Motivo"><Input name="reason" maxLength={120} /></Field>
        <Field label="Data inicial"><Input type="date" name="start_date" required /></Field>
        <Field label="Hora inicial" hint="Vazio = dia todo"><Input type="time" name="start_time" /></Field>
        <div />
        <Field label="Data final" hint="Vazio = mesma data"><Input type="date" name="end_date" /></Field>
        <Field label="Hora final" hint="Vazio = fim do dia"><Input type="time" name="end_time" /></Field>
        <SubmitButton size="sm" variant="outline">Adicionar bloqueio</SubmitButton>
      </ActionForm>
    </div>
  );
}
