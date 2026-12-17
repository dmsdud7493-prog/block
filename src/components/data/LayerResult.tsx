"use client";
/**
 * 밀도 결과 칸 — 미션 ②의 크기가 다른 두 철조각 밀도 비교.
 * 미션 ①(물·식용유)은 각각 밀도만 구한다 — 한 비커에 층을 이룬 그림은 미션 ③에서 직접 보므로 여기서는 보이지 않는다(2026-12-16 사용자 요청).
 * 정답값은 쓰지 않는다(규칙 3): 학생이 맞힌 계산값만 그린다.
 */
import type { AnyCatalog } from "@/lib/engine/experiments/types";
import type { CalcEntry, RunRecord } from "@/components/lab/types";
import { fixJosa } from "@/lib/engine/format";
import { calcOfRun } from "@/lib/calcEntries";

interface Layer { id: string; label: string; density: number; shown: string }

/** 물질별 학생이 맞힌 밀도 값 */
function solved(catalog: AnyCatalog, run: RunRecord, all: Record<string, CalcEntry>, liquids: string[]): Layer[] {
  const calc = calcOfRun(all, run);
  return liquids.flatMap((id) => {
    const req = run.calcRequests.find((r) => r.subject === id && calc[r.key]?.correct);
    const label = catalog.items.find((i) => i.id === id)?.label ?? id;
    return req ? [{ id, label, density: Number(calc[req.key].value), shown: calc[req.key].value }] : [];
  });
}

/** 고체 하나 — 크기는 실제 크기 차이대로, 아래에 학생이 맞힌 밀도 */
function Piece({ l, size, x }: { l: Layer; size: number; x: number }) {
  return (
    <g>
      <rect x={x - size / 2} y={110 - size} width={size} height={size} rx="4" fill="#9aa5b1" stroke="#4b5563" strokeWidth="2" />
      <text x={x} y="132" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1e293b">{l.label}</text>
      <text x={x} y="150" textAnchor="middle" fontSize="13" fill="#334155">{l.shown} g/mL</text>
    </g>
  );
}

function Compare({ pieces }: { pieces: Layer[] }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-3">
      <svg viewBox="0 0 300 160" className="h-auto w-full max-w-[360px]" role="img" aria-label={pieces.map((p) => `${p.label} ${p.shown} g/mL`).join(", ")}>
        {pieces.map((p, i) => <Piece key={p.id} l={p} size={i === 0 ? 70 : 40} x={i === 0 ? 85 : 220} />)}
      </svg>
      <p className="min-w-[180px] flex-1 text-sm leading-relaxed">크기는 다르지만 밀도는 어떤가요? 두 값을 비교해 보고, 보고서의 <b>‘알 수 있는 점’</b>에 써 봐요.</p>
    </div>
  );
}

/** 미션 ②(같은 물질, 크기만 다른 고체): 두 조각의 밀도 비교 — 결론은 학생이 쓴다 */
function SolidCard({ catalog, run, calc, solids }: { catalog: AnyCatalog; run: RunRecord; calc: Record<string, CalcEntry>; solids: string[] }) {
  const pieces = solved(catalog, run, calc, solids);
  const names = solids.map((id) => catalog.items.find((i) => i.id === id)?.label ?? id).join("과 ");
  const ready = pieces.length === solids.length && pieces.length > 1;
  return (
    <section aria-labelledby="solid-title" className="rounded-xl border-2 border-[#4c97ff] bg-[#f4f8ff] p-3">
      <h3 id="solid-title" className="font-bold text-nav">🔩 {fixJosa(`${names}의`)} 밀도는 어떨까?</h3>
      {ready ? <Compare pieces={pieces} /> : <p className="mt-1 text-sm text-muted">표에서 {names}의 밀도를 모두 맞게 계산하면 두 조각을 비교한 그림이 나타나요.</p>}
    </section>
  );
}

/**
 * 결과 칸 — 고체를 쟀으면 두 조각 비교. 액체(물·식용유)만 잰 실행과 밀도를 재지 않은 실행(네 물질을 한 비커에)은 표·모니터로 충분해 숨긴다.
 */
export default function LayerResult({ catalog, run, calc, liquids }: { catalog: AnyCatalog; run: RunRecord; calc: Record<string, CalcEntry>; liquids: string[] }) {
  const subjects = [...new Set(run.calcRequests.map((r) => r.subject))];
  const solids = subjects.filter((id) => !liquids.includes(id));
  return solids.length > 0 ? <SolidCard catalog={catalog} run={run} calc={calc} solids={solids} /> : null;
}
