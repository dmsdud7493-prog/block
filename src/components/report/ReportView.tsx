"use client";
/**
 * S-06~S-08 탐구 보고서 화면 (요구사항 11·12·14). 왼쪽: 9항목 보고서·성찰·제출 / 오른쪽: 내 기록·AI 도우미
 */
import { useCallback, useMemo, useState } from "react";
import type { AnyCatalog } from "@/lib/engine/experiments/types";
import type { LabController } from "@/components/lab/useLabController";
import { initialReport } from "@/lib/report/transcribe";
import type { ReportContent } from "@/lib/report/template";
import ReportForm from "./ReportForm";
import SubmitGate from "./SubmitGate";
import MyRecordsPanel from "./MyRecordsPanel";
import FeedbackBox, { type FeedbackData } from "./ReturnNoteBox";
import { useReport } from "./useReport";
import RestoreSubmitted, { type SubmittedCopy } from "./RestoreSubmitted";
import SubmitDone from "./SubmitDone";

export interface ReportViewProps {
  ctl: LabController;
  catalog: AnyCatalog;
  mode: "demo" | "session";
  sessionId?: string;
  saved: { content: Partial<ReportContent>; aiAssisted: string[] } | null;
  /** 돌려받은 보고서일 때 마지막 제출본 — '제출했던 내용으로 되돌리기' (2026-12-16) */
  submittedCopy?: SubmittedCopy | null;
  status: string;
  /** 선생님이 반환한 루브릭·코멘트 (세션 모드, 반환 후에만) */
  returnNote?: FeedbackData | null;
  onBack: () => void;
  /** 제출자 학번(번호) — 보고서 제목 아래, 인쇄물에도 */
  author?: string;
  tutor: (section: string | null) => React.ReactNode;
}

const SAVE_TEXT = { idle: "", saving: "저장 중…", saved: "자동 저장됨", error: "저장하지 못했어요 · 연결을 확인해 주세요" };

function StatusBar({ locked, graded, submitted, saved, mode }: { locked: boolean; graded: boolean; submitted: { late: boolean } | null; saved: keyof typeof SAVE_TEXT; mode: string }) {
  if (locked && graded) return <p role="status" className="rounded bg-emerald-100 p-2 text-sm font-semibold text-emerald-900">🏁 선생님이 채점을 마쳤어요. 아래 피드백을 확인해요.</p>;
  if (submitted) return <p role="status" className="rounded bg-emerald-100 p-2 text-sm font-semibold text-emerald-900">✅ 제출했어요{submitted.late ? " (마감 뒤 제출)" : ""}. 선생님이 확인하면 피드백이 와요.</p>;
  if (locked) return <p role="status" className="rounded bg-slate-100 p-2 text-sm">제출한 보고서예요. 선생님이 돌려주면 다시 고칠 수 있어요.</p>;
  return <p className="text-xs text-muted" aria-live="polite">{mode === "session" ? SAVE_TEXT[saved] : "체험 모드 — 저장되지 않아요"}</p>;
}

/** 보고서 제목과 제출자(학번) — 인쇄물 맨 위 */
function Title({ title, author }: { title: string; author?: string }) {
  return (
    <div className="print:w-full print:text-center">
      <h1 className="text-xl font-bold print:text-2xl">📝 {title} 탐구 보고서</h1>
      {author ? <p className="text-sm font-semibold text-muted print:mt-1 print:text-base print:text-ink">제출자: {author}</p> : null}
    </div>
  );
}

function Editor({ r, readOnly, mode, onFocusSection, resubmit }: { r: ReturnType<typeof useReport>; readOnly: boolean; mode: "demo" | "session"; onFocusSection: (s: string) => void; resubmit: boolean }) {
  return (
    <div className="space-y-4">
      <ReportForm content={r.content} update={r.update} readOnly={readOnly} onFocusSection={onFocusSection} />
      <div className="print:hidden"><SubmitGate content={r.content} aiAssisted={r.aiAssisted} setAi={r.setAi} onSubmit={() => void r.submit()} error={r.submitError} mode={mode} locked={readOnly} resubmit={resubmit} /></div>
    </div>
  );
}

export default function ReportView({ ctl, catalog, mode, sessionId, saved, submittedCopy = null, status, returnNote = null, onBack, tutor, author }: ReportViewProps) {
  const locked = status === "submitted" || status === "resubmitted";
  const initial = useMemo(() => initialReport(catalog, ctl.state, saved?.content ?? null), [catalog, ctl.state, saved]);
  const r = useReport(initial, { sessionId, locked, initialAi: saved?.aiAssisted ?? [] });
  const [section, setSection] = useState<string | null>(null);
  const readOnly = locked || Boolean(r.submitted);
  const [doneClosed, setDoneClosed] = useState(false);
  const closeDone = useCallback(() => setDoneClosed(true), []);
  const restore = submittedCopy && !readOnly ? () => r.replace(initialReport(catalog, ctl.state, submittedCopy.content), submittedCopy.aiAssisted) : null;
  return (
    <div className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Title title={catalog.title} author={author} />
        <div className="flex gap-2 print:hidden"><button type="button" className="tap rounded border border-line px-3 text-sm" onClick={onBack}>← 실험으로 돌아가기</button><button type="button" className="tap rounded border border-line px-3 text-sm" onClick={() => window.print()}>🖨 인쇄</button></div>
      </header>
      <div className="print:hidden"><StatusBar locked={locked} graded={Boolean(returnNote)} submitted={r.submitted} saved={r.saved} mode={mode} /></div>
      {returnNote ? <div className="print:hidden"><FeedbackBox data={returnNote} /></div> : null}
      {restore ? <div className="print:hidden"><RestoreSubmitted onRestore={restore} /></div> : null}
      {r.submitted && !doneClosed ? <SubmitDone resubmit={status === "returned"} onClose={closeDone} /> : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] print:block">
        <Editor r={r} readOnly={readOnly} mode={mode} onFocusSection={setSection} resubmit={status === "returned"} />
        <div className="space-y-3 print:hidden"><MyRecordsPanel catalog={catalog} state={ctl.state} />{tutor(section)}</div>
      </div>
    </div>
  );
}
