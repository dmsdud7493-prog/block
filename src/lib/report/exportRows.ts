/** 반 데이터 내려받기 — 표별 머리글·행 만들기 (순수 함수: DB·서버 코드 없음, 단위 테스트 대상) */
import type { Cell } from "./csv";

export type Row = Record<string, unknown>;
export interface Table { headers: string[]; rows: Cell[][] }
export interface SessionMeta { id: string; studentId: string; experiment: string; status: string; step: string; startedAt: string; updatedAt: string; submittedAt: string | null }
export interface Ctx { who: (sessionId: string) => string; exp: (sessionId: string) => string }
export interface Enroll { student_id: string; student_no: string }

const txt = (v: unknown): string => (v === null || v === undefined ? "" : String(v));
const yn = (v: unknown): string => (v === true ? "예" : v === false ? "아니오" : "");
const json = (v: unknown): string => (v === null || v === undefined ? "" : JSON.stringify(v));
const cmp = (a: string, b: string): number => a.localeCompare(b, "ko", { numeric: true });
const sid = (r: Row): string => txt(r.session_id);
const metaOf = (r: Row): Row => (typeof r.meta === "object" && r.meta !== null ? (r.meta as Row) : {});
const firstOf = (v: unknown): string => (Array.isArray(v) && v.length > 0 ? txt(v[0]) : "");

/** 한국 시간 "2026-12-15 16:38:00" (비어 있으면 빈칸) */
export function kst(iso: unknown): string {
  return typeof iso === "string" && iso ? new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }) : "";
}

/** 학생 표시 이름: 기본은 학번, 연구용이면 학번 순서대로 S01, S02… (이름·학번이 파일에 남지 않는다) */
export function studentLabeler(enrollments: Enroll[], anon: boolean): (studentId: string) => string {
  const sorted = [...enrollments].sort((a, b) => cmp(a.student_no, b.student_no));
  const labels = new Map(sorted.map((e, i) => [e.student_id, anon ? `S${String(i + 1).padStart(2, "0")}` : e.student_no]));
  return (studentId) => labels.get(studentId) ?? "(삭제된 학생)";
}

export function makeCtx(sessions: SessionMeta[], who: (studentId: string) => string): Ctx {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  return { who: (id) => who(byId.get(id)?.studentId ?? ""), exp: (id) => byId.get(id)?.experiment ?? "" };
}

/** 학생 → 시간 순으로 가지런히 (같은 날 여러 번 받아도 줄 순서가 같다) */
const ordered = (rows: Row[], ctx: Ctx, time: string): Row[] => [...rows].sort((a, b) => cmp(ctx.who(sid(a)), ctx.who(sid(b))) || cmp(txt(a[time]), txt(b[time])));

export function sessionsTable(sessions: SessionMeta[], subs: Row[], ctx: Ctx): Table {
  const sub = new Map(subs.map((s) => [sid(s), s]));
  const sorted = [...sessions].sort((a, b) => cmp(ctx.who(a.id), ctx.who(b.id)) || cmp(a.startedAt, b.startedAt));
  const rows = sorted.map((s): Cell[] => {
    const x = sub.get(s.id);
    return [ctx.who(s.id), s.experiment, s.status, s.step, kst(s.startedAt), kst(s.updatedAt), kst(x?.submitted_at ?? s.submittedAt), yn(x?.late), kst(x?.returned_at)];
  });
  return { headers: ["학생", "실험", "상태", "현재 단계", "시작", "마지막 저장", "제출 시각", "지각", "반환 시각"], rows };
}

export function calcTable(data: Row[], ctx: Ctx): Table {
  const rows = ordered(data, ctx, "created_at").map((r): Cell[] => [ctx.who(sid(r)), ctx.exp(sid(r)), txt(r.key), txt(r.value), txt(r.unit), yn(r.is_student_input), yn(r.is_correct), txt(r.error_type), txt(r.attempt), kst(r.created_at)]);
  return { headers: ["학생", "실험", "항목", "입력값", "단위", "학생이 입력", "맞음", "오류 유형", "시도 번호", "시각"], rows };
}

export function runsTable(data: Row[], ctx: Ctx): Table {
  const rows = ordered(data, ctx, "created_at").map((r): Cell[] => [ctx.who(sid(r)), ctx.exp(sid(r)), txt(r.run_no), kst(r.created_at), yn(r.ok), txt((r.changed_vars as unknown[] | null)?.join(" · ")), txt(r.program_version), json(r.measurements), json(r.diagnostics)]);
  return { headers: ["학생", "실험", "실행 회차", "시각", "성공", "바꾼 변수", "블록 버전", "측정값(JSON)", "진단(JSON)"], rows };
}

export function predictionsTable(data: Row[], ctx: Ctx): Table {
  const rows = ordered(data, ctx, "created_at").map((r): Cell[] => [ctx.who(sid(r)), ctx.exp(sid(r)), txt(r.target), txt(r.choice), txt(r.rationale), txt(r.hints_used), yn(r.matched), txt(r.rationale_after), kst(r.created_at)]);
  return { headers: ["학생", "실험", "예측 대상", "선택", "이유", "힌트 사용", "결과와 일치", "실행 뒤 이유", "시각"], rows };
}

export function chatTable(data: Row[], ctx: Ctx): Table {
  const rows = ordered(data, ctx, "created_at").map((r): Cell[] => {
    const m = metaOf(r);
    return [ctx.who(sid(r)), ctx.exp(sid(r)), kst(r.created_at), r.role === "user" ? "학생" : "튜터", txt(r.content), yn(r.flagged), txt(m.source), txt(m.hint_level), firstOf(m.violations), txt(m.risk)];
  });
  return { headers: ["학생", "실험", "시각", "말한 사람", "내용", "교사 알림 표시", "응답자(claude/local)", "힌트 수준", "실패 이유", "위험 신호"], rows };
}

/** 보고서: 제출본이 있으면 제출본, 없으면 작성 중인 내용. 루브릭·코멘트는 반환한 것만 들어 있다 */
export function reportsTable(reports: Row[], subs: Row[], ctx: Ctx): Table {
  const sub = new Map(subs.map((s) => [sid(s), s]));
  const ids = [...new Set([...reports.map(sid), ...subs.map(sid)])];
  const rep = new Map(reports.map((r) => [sid(r), r]));
  const rows = ids
    .sort((a, b) => cmp(ctx.who(a), ctx.who(b)))
    .map((id): Cell[] => {
      const s = sub.get(id);
      const r = rep.get(id);
      return [ctx.who(id), ctx.exp(id), s ? "제출" : "작성 중", kst(s?.submitted_at), yn(s?.late), kst(s?.returned_at), json(s?.rubric_scores), txt(s?.teacher_feedback), (r?.ai_assisted_sections as string[] | undefined)?.join(" · ") ?? "", json(s?.report_snapshot ?? r?.content)];
    });
  return { headers: ["학생", "실험", "상태", "제출 시각", "지각", "반환 시각", "루브릭(JSON)", "교사 코멘트", "AI 도움 받은 부분", "보고서 내용(JSON)"], rows };
}

export function eventsTable(data: Row[], ctx: Ctx): Table {
  const rows = ordered(data, ctx, "ts").map((r): Cell[] => [ctx.who(sid(r)), ctx.exp(sid(r)), kst(r.ts), txt(r.event_type), json(r.payload)]);
  return { headers: ["학생", "실험", "시각", "종류", "내용(JSON)"], rows };
}
