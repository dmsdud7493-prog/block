"use client";
/**
 * 돌려받은 보고서를 고치다가 내용을 잘못 지웠을 때 — 마지막으로 제출했던 내용으로 되돌린다 (2026-12-16 사용자 요청).
 * 잘못 누르지 않게 같은 자리에서 한 번 더 묻는다(브라우저 confirm 대신, 규칙 8). 되돌린 내용은 자동 저장된다.
 */
import { useState } from "react";
import type { ReportContent } from "@/lib/report/template";

export interface SubmittedCopy { content: Partial<ReportContent>; aiAssisted: string[] }

/** submissions.report_snapshot({content, ai_assisted_sections}) → 되돌릴 내용. 비어 있으면 null */
export function submittedCopyOf(snapshot: unknown): SubmittedCopy | null {
  if (typeof snapshot !== "object" || snapshot === null) return null;
  const snap = snapshot as { content?: unknown; ai_assisted_sections?: unknown };
  if (typeof snap.content !== "object" || snap.content === null || Object.keys(snap.content).length === 0) return null;
  const ai = Array.isArray(snap.ai_assisted_sections) ? snap.ai_assisted_sections.filter((x): x is string => typeof x === "string") : [];
  return { content: snap.content as Partial<ReportContent>, aiAssisted: ai };
}

export default function RestoreSubmitted({ onRestore }: { onRestore: () => void }) {
  const [step, setStep] = useState<"idle" | "asking" | "done">("idle");
  if (step === "asking") {
    return (
      <div role="group" aria-label="제출했던 내용으로 되돌리기" className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-amber-500 bg-amber-50 p-2 text-sm">
        <span role="status" aria-live="polite">지금 고친 내용은 사라지고, 선생님께 냈던 내용으로 바뀌어요. 되돌릴까요?</span>
        <button type="button" className="tap rounded-lg bg-amber-600 px-3 font-bold text-white" onClick={() => { onRestore(); setStep("done"); }}>↩ 네, 되돌릴래요</button>
        <button type="button" className="tap rounded-lg border border-line bg-white px-3" onClick={() => setStep("idle")}>취소</button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button type="button" className="tap rounded-lg border-2 border-amber-500 bg-white px-3 font-semibold text-amber-800" onClick={() => setStep("asking")}>↩ 제출했던 내용으로 되돌리기</button>
      {step === "done" ? <span role="status" className="text-ok">제출했던 내용으로 되돌렸어요. 여기서부터 다시 고쳐요. (자동 저장돼요)</span> : <span className="text-muted">실수로 지웠다면 눌러 보세요.</span>}
    </div>
  );
}
