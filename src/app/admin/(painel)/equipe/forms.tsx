"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { PERMISSION_LABEL } from "@/lib/format";
import { PERMISSIONS } from "@/lib/types";
import { inviteUserAction, updateMemberAction } from "./actions";

const ROLES = { owner: "Proprietário", admin: "Administrador", barber: "Barbeiro" };

export function InviteForm({ barbers }: { barbers: { id: string; name: string }[] }) {
  return (
    <ActionForm action={inviteUserAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Nome"><Input name="full_name" required /></Field>
      <Field label="E-mail"><Input name="email" type="email" required /></Field>
      <Field label="Papel"><Select name="role" defaultValue="barber">{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <Field label="Vincular ao profissional (barbeiro)">
        <Select name="barber_id" defaultValue=""><option value="">—</option>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
      </Field>
      <Field label="Senha inicial (opcional)" hint="Sem senha, um convite é enviado por e-mail."><Input name="password" type="password" minLength={8} autoComplete="new-password" /></Field>
      <div className="flex items-end"><SubmitButton>Criar acesso</SubmitButton></div>
    </ActionForm>
  );
}

export function MemberForm({ m, perms, isSelf }: { m: { id: string; full_name: string; email: string | null; role: string; active: boolean }; perms: string[]; isSelf: boolean }) {
  return (
    <ActionForm action={updateMemberAction} className="space-y-3">
      <input type="hidden" name="id" value={m.id} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Nome"><Input name="full_name" defaultValue={m.full_name} required /></Field>
        <Field label="Papel"><Select name="role" defaultValue={m.role} disabled={isSelf}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <div className="flex items-end"><Checkbox name="active" label="Acesso ativo" defaultChecked={m.active} disabled={isSelf} /></div>
      </div>
      {isSelf && <><input type="hidden" name="role" value={m.role} /><input type="hidden" name="active" value="on" /></>}
      {m.role === "admin" && (
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-smoke">Permissões do administrador</legend>
          <div className="grid gap-2 sm:grid-cols-2">{PERMISSIONS.map((p) => <Checkbox key={p} name="perms" value={p} label={PERMISSION_LABEL[p]} defaultChecked={perms.includes(p)} />)}</div>
        </fieldset>
      )}
      <SubmitButton size="sm" variant="subtle">Salvar</SubmitButton>
    </ActionForm>
  );
}
