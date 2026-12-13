import fs from "node:fs";
import { NextResponse, type NextRequest } from "next/server";
import { isDemoMode } from "@/lib/demo/mode";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", pdf: "application/pdf" };

/** Serve arquivos enviados no modo demonstração (fotos públicas e comprovantes com link assinado). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ bucket: string; path: string[] }> }) {
  if (!isDemoMode()) return new NextResponse("Not found", { status: 404 });
  const { bucket, path } = await params;
  const p = path.map(decodeURIComponent).join("/");
  const { demoFilePath, demoSignedOk } = await import("@/lib/demo/client");
  if (bucket !== "media" && bucket !== "receipts") return new NextResponse("Not found", { status: 404 });
  if (bucket === "receipts") {
    const exp = req.nextUrl.searchParams.get("exp") ?? "";
    const sig = req.nextUrl.searchParams.get("sig") ?? "";
    if (!demoSignedOk(bucket, p, exp, sig)) return new NextResponse("Forbidden", { status: 403 });
  }
  let file: string;
  try { file = demoFilePath(bucket, p); } catch { return new NextResponse("Not found", { status: 404 }); }
  if (!fs.existsSync(file)) return new NextResponse("Not found", { status: 404 });
  const ext = p.split(".").pop()?.toLowerCase() ?? "";
  return new NextResponse(fs.readFileSync(file), {
    headers: { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": bucket === "media" ? "public, max-age=3600" : "private, no-store" },
  });
}
