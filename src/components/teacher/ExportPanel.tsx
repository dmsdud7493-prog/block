"use client";
/** 반 데이터 내려받기 — 받을 자료를 고르고 한 번에 받는다(표 하나면 CSV, 여럿이면 ZIP). 읽기만 하며 DB는 바뀌지 않는다 */
import { useState } from "react";
import { EXPORT_INFO, EXPORT_KEYS, type ExportTable } from "@/lib/exportTables";

const toggle = (list: ExportTable[], key: ExportTable): ExportTable[] => (list.includes(key) ? list.filter((k) => k !== key) : EXPORT_KEYS.filter((k) => k === key || list.includes(k)));

function Option({ id, checked, onChange, label, hint }: { id: string; checked: boolean; onChange: () => void; label: string; hint: string }) {
  return (
    <label htmlFor={id} className="tap flex cursor-pointer items-start gap-2 rounded border border-line px-3 py-2 text-sm">
      <input id={id} type="checkbox" className="mt-1 h-4 w-4" checked={checked} onChange={onChange} />
      <span><b>{label}</b><br /><span className="text-muted">{hint}</span></span>
    </label>
  );
}

export default function ExportPanel({ classId }: { classId: string }) {
  const [picked, setPicked] = useState<ExportTable[]>([...EXPORT_KEYS]);
  const [anon, setAnon] = useState(false);
  const href = `/api/class/export?classId=${classId}&tables=${picked.join(",")}${anon ? "&anon=1" : ""}`;
  const empty = picked.length === 0;
  return (
    <section aria-labelledby="export-title" className="space-y-3 rounded-lg border border-line p-4">
      <h2 id="export-title" className="text-lg font-bold">💾 반 데이터 내려받기 (백업 · 연구 분석용)</h2>
      <p className="text-sm text-muted">이 반의 학생 자료를 엑셀·한글에서 열리는 CSV 파일로 받아요. 읽기만 하므로 학생 자료는 그대로 남아요. 수업이 끝날 때마다 받아 두면 백업이 돼요.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {EXPORT_KEYS.map((key) => <Option key={key} id={`exp-${key}`} checked={picked.includes(key)} onChange={() => setPicked((p) => toggle(p, key))} label={EXPORT_INFO[key].label} hint={EXPORT_INFO[key].hint} />)}
      </div>
      <Option id="exp-anon" checked={anon} onChange={() => setAnon((v) => !v)} label="연구용 번호로 바꾸기" hint="학번 대신 S01, S02…(학번 순서)로 적어요. 논문 분석·공유용" />
      {empty ? <p role="status" className="text-sm text-muted">받을 자료를 하나 이상 골라 주세요.</p> : null}
      <a href={empty ? undefined : href} download aria-disabled={empty} className={`tap inline-flex items-center rounded-lg border-2 px-4 text-sm font-bold ${empty ? "pointer-events-none border-line text-muted" : "border-brand bg-brand text-white shadow-sm"}`}>
        {picked.length === 1 ? "⬇ CSV 파일로 받기" : `⬇ ${picked.length}개 자료 ZIP으로 받기`}
      </a>
    </section>
  );
}
