/**
 * 반 데이터 내려받기 (교사 전용) — 교사 쿠키 세션 + RLS로 읽으므로 다른 교사의 반은 0행이다.
 * DB는 읽기만 한다. 1,000행씩 끝까지 나눠 읽는다(Supabase max_rows).
 */
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { EXPORT_INFO, type ExportTable } from "@/lib/exportTables";
import { toCsv } from "@/lib/report/csv";
import {
  calcTable, chatTable, eventsTable, makeCtx, predictionsTable, reportsTable, runsTable, sessionsTable, studentLabeler,
  type Ctx, type Enroll, type Row, type SessionMeta, type Table,
} from "@/lib/report/exportRows";

type Db = Awaited<ReturnType<typeof createClient>>;

const PAGE = 1000;
const CHUNK = 50;
const ROW_LIMIT = 200_000;

export interface ExportFile { name: string; csv: string }
export interface ExportResult { className: string; files: ExportFile[] }
interface Base { className: string; sessions: SessionMeta[]; ctx: Ctx }

async function fetchPages(db: Db, table: string, columns: string, ids: string[], order: string, from: number): Promise<Row[]> {
  const { data, error } = await db.from(table).select(columns).in("session_id", ids).order(order).range(from, from + PAGE - 1);
  if (error) throw new Error("export_query_failed");
  const rows = (data ?? []) as unknown as Row[];
  if (rows.length < PAGE || from + PAGE >= ROW_LIMIT) return rows;
  return [...rows, ...(await fetchPages(db, table, columns, ids, order, from + PAGE))];
}

/** 세션 id를 50개씩 묶어(주소가 길어지지 않게) 동시에 읽고 한 줄로 합친다 */
async function fetchAll(db: Db, table: string, columns: string, sessionIds: string[], order: string): Promise<Row[]> {
  const groups = Array.from({ length: Math.ceil(sessionIds.length / CHUNK) }, (_, i) => sessionIds.slice(i * CHUNK, (i + 1) * CHUNK));
  return (await Promise.all(groups.map((g) => fetchPages(db, table, columns, g, order, 0)))).flat();
}

type Embedded<T> = T | T[] | null;
const first = <T,>(v: Embedded<T>): T | null => (Array.isArray(v) ? v[0] ?? null : v);

async function loadBase(db: Db, classId: string, anon: boolean): Promise<Base | null> {
  const [cls, enr, ses] = await Promise.all([
    db.from("classes").select("name").eq("id", classId).single(),
    db.from("enrollments").select("student_id, student_no").eq("class_id", classId),
    db.from("sessions").select("id, student_id, status, current_step, started_at, updated_at, submitted_at, experiments(title)").eq("class_id", classId),
  ]);
  if (!cls.data || ses.error || enr.error) return null;
  const sessions = ((ses.data ?? []) as unknown as (Record<string, string | null> & { experiments: Embedded<{ title: string }> })[]).map((s): SessionMeta => ({
    id: String(s.id), studentId: String(s.student_id), experiment: first(s.experiments)?.title ?? "", status: String(s.status),
    step: String(s.current_step), startedAt: String(s.started_at), updatedAt: String(s.updated_at), submittedAt: s.submitted_at,
  }));
  const who = studentLabeler((enr.data ?? []) as Enroll[], anon);
  return { className: String(cls.data.name), sessions, ctx: makeCtx(sessions, who) };
}

const SUB_COLS = "session_id, submitted_at, late, returned_at";
const SUB_FULL = `${SUB_COLS}, rubric_scores, teacher_feedback, report_snapshot`;

async function tableFor(db: Db, key: ExportTable, base: Base): Promise<Table> {
  const ids = base.sessions.map((s) => s.id);
  const get = (table: string, cols: string, order = "id") => fetchAll(db, table, cols, ids, order);
  switch (key) {
    case "sessions": return sessionsTable(base.sessions, await get("submissions", SUB_COLS), base.ctx);
    case "calc": return calcTable(await get("measurements", "session_id, key, value, unit, is_student_input, is_correct, error_type, attempt, created_at"), base.ctx);
    case "runs": return runsTable(await get("runs", "session_id, run_no, program_version, ok, changed_vars, measurements, diagnostics, created_at"), base.ctx);
    case "predictions": return predictionsTable(await get("predictions", "session_id, target, choice, rationale, hints_used, matched, rationale_after, created_at"), base.ctx);
    case "chat": return chatTable(await get("chat_messages", "session_id, role, content, meta, flagged, created_at"), base.ctx);
    case "reports": return reportsTable(await get("reports", "session_id, content, ai_assisted_sections", "session_id"), await get("submissions", SUB_FULL), base.ctx);
    case "events": return eventsTable(await get("events", "session_id, event_type, payload, ts"), base.ctx);
  }
}

/** 고른 표를 CSV로 만든다. 반이 없거나 내 반이 아니면 null */
export async function buildExport(classId: string, tables: ExportTable[], anon: boolean): Promise<ExportResult | null> {
  try {
    const db = await createClient();
    const base = await loadBase(db, classId, anon);
    if (!base) return null;
    const files = await Promise.all(tables.map(async (key): Promise<ExportFile> => {
      const table = await tableFor(db, key, base);
      return { name: EXPORT_INFO[key].file, csv: toCsv(table.headers, table.rows) };
    }));
    return { className: base.className, files };
  } catch {
    // 학생 자료나 DB 내용이 오류 문구에 섞이지 않게 고정 문구로 바꿔 던진다
    throw new Error("export_failed");
  }
}
