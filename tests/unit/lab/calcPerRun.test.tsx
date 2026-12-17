// @vitest-environment jsdom
/**
 * 2026-12-17 수업 중 발견: 용해도 미션 ①을 끝냈는데 '미션 2 하러 가기'가 안 보임.
 * 녹은 양은 1회차, 물 100 g에 녹는 양은 2회차에서 맞혀 두 칸이 모두 ✓로 보였지만, 미션은 같은 실행에서 모두 맞혀야 인정된다.
 * → 계산 기록을 '칸 이름 + 실행 번호'로 따로 둔다.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { solubilityCatalog } from "@/lib/engine/experiments/solubility/catalog";
import { solubilityPhysics } from "@/lib/engine/experiments/solubility/physics";
import { simulate, type PhysicsSource } from "@/lib/engine/simulator/run";
import { NO_NOISE } from "@/lib/engine/rng";
import { missionProgress } from "@/components/lab/missions";
import { initialLabState, labReducer } from "@/components/lab/state";
import type { CalcEntry, LabState, RunRecord } from "@/components/lab/types";
import DataTable from "@/components/data/DataTable";
import { calcId, calcOfRun, entryFor } from "@/lib/calcEntries";
import { E, Q, S, prog } from "../engine/helpers";

afterEach(() => cleanup());

const src: PhysicsSource = { params: solubilityPhysics.sessionParams(null, { textbookMode: true }), rng: NO_NOISE, noisy: false };
const p = prog("solubility", [S("a1", E("tube_a"), E("water"), Q(10, "g")), S("a2", E("scale"), E("weighing_paper")), S("a3", E("kno3"), Q(2, "g"), E("spatula")), S("a4", E("kno3"), E("tube_a")), S("a5", E("kno3"), Q(0.1, "g")), S("a6", E("kno3"))]);
const rec = (n: number) => ({ ...simulate(p, solubilityCatalog, src), runNo: n, program: p, changedVars: [] }) as unknown as RunRecord;
const entry = (key: string, runNo: number, correct = true): CalcEntry => ({ key, runNo, value: "1", unit: "g", attempts: 1, correct, errorType: null, hint: null });
const start = (runs: RunRecord[]): LabState => ({ ...initialLabState("solubility"), runs } as LabState);
const put = (s: LabState, e: CalcEntry): LabState => labReducer(s, { type: "calc", entry: e });
const done1 = (s: LabState) => missionProgress(solubilityCatalog, s).done[0];

describe("계산 기록은 실행마다 따로", () => {
  it("1회차 기록이 2회차 입력에 덮이지 않는다", () => {
    const s = put(put(start([rec(1), rec(2)]), entry("diss.kno3.t1", 1)), entry("diss.kno3.t1", 2, false));
    expect(entryFor(s.calc, "diss.kno3.t1", 1)?.correct).toBe(true);
    expect(entryFor(s.calc, "diss.kno3.t1", 2)?.correct).toBe(false);
    expect(s.calc[calcId("diss.kno3.t1", 1)]).toBeDefined();
  });

  it("두 칸을 서로 다른 실행에서 맞히면 아직 미완료 — 새 실행 표에는 앞 실행 ✓가 보이지 않아 그 실행에서 다시 계산한다", () => {
    const split = put(put(start([rec(1), rec(2)]), entry("diss.kno3.t1", 1)), entry("sol.kno3.t1", 2));
    expect(done1(split)).toBe(false);
    expect(Object.keys(calcOfRun(split.calc, split.runs[1]))).toEqual(["sol.kno3.t1"]);
    const fixed = put(split, entry("diss.kno3.t1", 2));
    expect(done1(fixed)).toBe(true);
  });

  it("한 실행에서 두 칸을 맞히면 미션 ① 완료, 다음 실행에서 일부만 고쳐도 도로 풀리지 않는다", () => {
    const s = put(put(start([rec(1), rec(2)]), entry("diss.kno3.t1", 1)), entry("sol.kno3.t1", 1));
    expect(done1(s)).toBe(true);
    expect(done1(put(s, entry("diss.kno3.t1", 2, false)))).toBe(true);
  });

  it("표: 앞 실행에서 맞힌 칸은 새 실행 표에서 잠기지 않고 입력할 수 있다", () => {
    const s = put(start([rec(1), rec(2)]), entry("diss.kno3.t1", 1));
    render(<DataTable catalog={solubilityCatalog} run={s.runs[1]} calc={s.calc} onCheck={async () => undefined} graphReady={false} shownNo={2} />);
    const inputs = screen.getAllByRole("textbox");
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    inputs.forEach((i) => expect((i as HTMLInputElement).disabled).toBe(false));
  });

  it("표: 그 실행에서 맞힌 칸은 ✓로 잠긴다", () => {
    const s = put(start([rec(1)]), entry("diss.kno3.t1", 1));
    render(<DataTable catalog={solubilityCatalog} run={s.runs[0]} calc={s.calc} onCheck={async () => undefined} graphReady={false} shownNo={1} />);
    expect(screen.getAllByRole("textbox").filter((i) => (i as HTMLInputElement).disabled)).toHaveLength(1);
  });
});
