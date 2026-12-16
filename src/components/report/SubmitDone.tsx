"use client";
/**
 * 제출 완료 확인창 (2026-12-16 사용자 요청) — 보고서가 잘 전달됐다고 알리고 다음 실험으로 안내한다.
 * 키보드: 열리면 '다음 실험' 단추에 초점, Esc나 '보고서 다시 보기'로 닫는다.
 */
import { useEffect, useRef } from "react";
import Link from "next/link";

export default function SubmitDone({ resubmit, onClose }: { resubmit: boolean; onClose: () => void }) {
  const go = useRef<HTMLAnchorElement | null>(null);
  useEffect(() => {
    go.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:hidden">
      <div role="dialog" aria-modal="true" aria-labelledby="done-title" aria-describedby="done-desc" className="pop-in w-full max-w-sm rounded-3xl border-4 border-emerald-500 bg-white px-5 py-5 text-center shadow-2xl">
        <p aria-hidden="true" className="text-5xl">📮</p>
        <h2 id="done-title" className="mt-2 text-xl font-extrabold text-emerald-800">제출 완료!</h2>
        <p id="done-desc" className="mt-2 text-base">{resubmit ? "고친 보고서가" : "보고서가"} 선생님께 잘 전달됐어요.<br />다음 실험을 하러 가 볼까요?</p>
        <Choices go={go} onClose={onClose} />
      </div>
    </div>
  );
}

function Choices({ go, onClose }: { go: React.RefObject<HTMLAnchorElement | null>; onClose: () => void }) {
  return (
    <div className="mt-4 flex flex-col gap-2">
      <Link ref={go} href="/lab" className="tap flex items-center justify-center rounded-full bg-brand px-4 font-bold text-white">🧪 다음 실험 하러 가기</Link>
      <button type="button" onClick={onClose} className="tap rounded-full border-2 border-brand bg-white px-4 font-bold text-brand">📝 보고서 다시 보기</button>
    </div>
  );
}
