/**
 * 계산값 기록은 '칸 이름 + 실행 번호'로 따로 둔다 (2026-12-17).
 * 예전에는 칸 이름(diss.kno3.t1)만으로 이어져, 앞 실행에서 맞힌 칸이 새 실행 표에도 ✓로 잠겨 보였고
 * 미션 판정(같은 실행에서 모두 맞혔는가)과 어긋나 '미션 2 하러 가기'가 나오지 않았다.
 */
export const calcId = (key: string, runNo: number): string => `${key}#${runNo}`;

/** 그 실행의 그 칸 기록(없으면 undefined) */
export function entryFor<T>(calc: Record<string, T>, key: string, runNo: number): T | undefined {
  return calc[calcId(key, runNo)];
}

/** 한 실행의 칸 기록만 칸 이름으로 — 표·보고서처럼 실행 하나를 보여 줄 때 */
export function calcOfRun<T>(calc: Record<string, T>, run: { runNo: number; calcRequests: { key: string }[] }): Record<string, T> {
  return Object.fromEntries(run.calcRequests.flatMap((r) => {
    const e = entryFor(calc, r.key, run.runNo);
    return e === undefined ? [] : [[r.key, e] as const];
  }));
}
