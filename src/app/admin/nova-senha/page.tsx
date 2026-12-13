import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { updatePassword } from "./actions";

export const metadata = { title: "Definir senha", robots: { index: false } };

export default function NewPasswordPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-grain px-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/5 bg-graphite/80 p-6">
        <h1 className="mb-4 font-semibold">Definir nova senha</h1>
        <ActionForm action={updatePassword} className="space-y-4">
          <Field label="Nova senha" hint="Mínimo de 8 caracteres."><Input name="password" type="password" minLength={8} required autoComplete="new-password" /></Field>
          <SubmitButton className="w-full">Salvar senha</SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}
