/**
 * 반 데이터 내려받기 (교사 전용, 읽기 전용) — 표 하나면 CSV, 여러 개면 ZIP.
 * GET /api/class/export?classId=…&tables=sessions,chat&anon=1  (anon=1이면 학번 대신 S01, S02…)
 */
import { z } from "zod";
import { classIdSchema } from "@/lib/server/schemas";
import { fail } from "@/lib/server/respond";
import { currentUser } from "@/lib/server/auth";
import { allow } from "@/lib/server/rateLimit";
import { buildExport, type ExportResult } from "@/lib/server/exportCsv";
import { parseTables } from "@/lib/exportTables";
import { zipStore } from "@/lib/report/zip";
import { kst } from "@/lib/report/exportRows";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const querySchema = z.object({ classId: classIdSchema.shape.classId, tables: z.string().max(120), anon: z.enum(["1"]).optional() });

const safe = (name: string) => name.replace(/[\\/:*?"<>|]/g, "_");

function download(name: string, body: string | Uint8Array, type: string): Response {
  return new Response(typeof body === "string" ? body : new Uint8Array(body), {
    headers: { "content-type": type, "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`, "cache-control": "no-store" },
  });
}

function respond(result: ExportResult, anon: boolean): Response {
  const day = kst(new Date().toISOString()).slice(0, 10).replaceAll("-", "");
  const cls = safe(result.className);
  const only = result.files[0];
  if (result.files.length === 1) return download(`${cls}_${only.name}_${day}${anon ? "_연구용번호" : ""}.csv`, only.csv, "text/csv; charset=utf-8");
  const zip = zipStore(result.files.map((f) => ({ name: `${f.name}.csv`, data: new TextEncoder().encode(f.csv) })));
  return download(`${cls}_반데이터_${day}${anon ? "_연구용번호" : ""}.zip`, zip, "application/zip");
}

export async function GET(req: Request) {
  try {
    const user = await currentUser();
    if (!user) return fail("unauthorized", "다시 로그인해 주세요.");
    if (user.role !== "teacher" && user.role !== "admin") return fail("forbidden");
    const params = new URL(req.url).searchParams;
    const parsed = querySchema.safeParse({ classId: params.get("classId"), tables: params.get("tables") ?? "", anon: params.get("anon") ?? undefined });
    const tables = parsed.success ? parseTables(parsed.data.tables) : [];
    if (!parsed.success || tables.length === 0) return fail("invalid_input", "내려받을 자료를 하나 이상 골라 주세요.");
    if (!allow(`export:${user.id}`, 10, 60_000)) return fail("rate_limited", "잠깐 쉬었다가 다시 눌러 주세요.");
    const result = await buildExport(parsed.data.classId, tables, parsed.data.anon === "1");
    return result ? respond(result, parsed.data.anon === "1") : fail("not_found", "반을 찾을 수 없어요.");
  } catch {
    return fail("server_error", "내려받기를 만들지 못했어요. 잠시 뒤 다시 해 보세요.");
  }
}
