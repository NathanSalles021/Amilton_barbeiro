"use server";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, optStr, run } from "@/lib/admin/run";
import { removeMedia, uploadMedia, type MediaFolder } from "@/lib/admin/upload";
import { HOME_SECTIONS, type ActionResult, type HomeSection } from "@/lib/types";

const RV = ["/admin", "/", "/agendar"];
const lines = (v: string | null) => (v ?? "").split("\n").map((l) => l.trim()).filter(Boolean);

/** Link de botão: rota do site (/agendar), âncora (#servicos), https://, tel: ou mailto:. Nada de javascript:. */
function href(fd: FormData, k: string, label: string): string | null {
  const v = optStr(fd, k);
  if (!v) return null;
  if (/^(\/(?!\/)[\w\-./?=&%#]*|#[\w-]+|https:\/\/[^\s<>"']+|tel:\+?[\d\s()-]+|mailto:[^\s<>"']+)$/i.test(v)) return v;
  throw new Error(`Campo inválido: link do botão "${label}". Use /agendar, #servicos, https://… ou tel:…`);
}

function text(fd: FormData, k: string, max: number, label: string): string | null {
  const v = optStr(fd, k);
  if (v && v.length > max) throw new Error(`Campo inválido: ${label} (máx. ${max} caracteres)`);
  return v;
}

/** Troca/remoção de uma imagem do site. Devolve o caminho antigo para apagar depois de salvar. */
async function image(fd: FormData, field: string, col: string, folder: MediaFolder, patch: Record<string, unknown>, old: Record<string, string | null>) {
  const p = await uploadMedia(fd.get(field), folder);
  if (p) patch[col] = p;
  else if (fd.get(`remove_${field}`) === "on") patch[col] = null;
  return col in patch ? old[col] : null;
}

/**
 * Salva UMA parte da personalização (cada bloco da tela tem o próprio formulário).
 * Só os campos daquele bloco são alterados.
 */
export async function saveSiteAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    const sb = await createClient();
    const section = String(fd.get("section") ?? "");
    const { data: cur } = await sb.from("shop_settings")
      .select("logo_path, hero_image_path, about_image_path, cta_background_path").eq("id", true).single();
    const old = (cur ?? {}) as Record<string, string | null>;
    const patch: Record<string, unknown> = {};
    const toRemove: (string | null)[] = [];

    switch (section) {
      case "topo":
        Object.assign(patch, {
          tagline: text(fd, "tagline", 60, "selo do topo"),
          headline: text(fd, "headline", 80, "título principal"),
          subheadline: text(fd, "subheadline", 240, "subtítulo"),
          hero_cta_label: text(fd, "hero_cta_label", 40, "texto do botão principal"),
          hero_cta_href: href(fd, "hero_cta_href", "principal"),
          hero_secondary_label: text(fd, "hero_secondary_label", 40, "texto do segundo botão"),
          hero_secondary_href: href(fd, "hero_secondary_href", "secundário"),
        });
        toRemove.push(await image(fd, "hero", "hero_image_path", "home", patch, old));
        break;
      case "secoes": {
        const on = new Set(fd.getAll("sections").map(String));
        patch.home_sections = Object.fromEntries((Object.keys(HOME_SECTIONS) as HomeSection[]).map((k) => [k, on.has(k)]));
        break;
      }
      case "sobre":
        Object.assign(patch, {
          about_text: text(fd, "about_text", 400, "texto de destaque"),
          history_text: text(fd, "history_text", 2000, "história"),
          differentials: lines(optStr(fd, "differentials")).slice(0, 8).map((l) => {
            const [title, ...rest] = l.split("|");
            return { title: title.trim().slice(0, 60), text: rest.join("|").trim().slice(0, 200) };
          }).filter((d) => d.title),
        });
        toRemove.push(await image(fd, "about_image", "about_image_path", "home", patch, old));
        break;
      case "chamada":
        Object.assign(patch, { cta_title: text(fd, "cta_title", 80, "título da chamada"), cta_text: text(fd, "cta_text", 240, "texto da chamada") });
        toRemove.push(await image(fd, "cta_background", "cta_background_path", "home", patch, old));
        break;
      case "identidade":
        patch.seo_description = text(fd, "seo_description", 160, "descrição para o Google");
        toRemove.push(await image(fd, "logo", "logo_path", "logo", patch, old));
        break;
      case "horarios":
        patch.opening_hours = lines(optStr(fd, "opening_hours")).slice(0, 10).map((l) => {
          const [label, ...rest] = l.split("|");
          return { label: label.trim().slice(0, 40), value: rest.join("|").trim().slice(0, 60) };
        }).filter((h) => h.label);
        break;
      default:
        throw new Error("Bloco desconhecido.");
    }
    check(await sb.from("shop_settings").update(patch).eq("id", true));
    await removeMedia(...toRemove); // imagens substituídas não ficam ocupando espaço
  }, { revalidate: RV, message: "Alterações publicadas no site." });
}
