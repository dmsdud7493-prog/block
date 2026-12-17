/** 밀도 미션 ②: 큰·작은 철조각 밀도가 소수 첫째 자리까지 같고 둘째 자리만 다르다 (2026-12-17 사용자 요청) */
import { describe, expect, it } from "vitest";
import { densityCatalog } from "@/lib/engine/experiments/density/catalog";
import { densityPhysics } from "@/lib/engine/experiments/density/physics";
import { paramsForSeed } from "@/lib/engine/experiments/physicsRegistry";
import { simulate } from "@/lib/engine/simulator/run";
import { checkCalc } from "@/lib/engine/grader/check";
import { createRng } from "@/lib/engine/rng";
import { E, Q, S, prog } from "./helpers";

const solid = (s: string, water = 50) => [S("a4", E(s)), S("a2", E("water"), Q(water, "mL")), S("a7", E(s), E("cylinder")), S("a8", E(s)), S("a5")];
const trunc2 = (x: number) => Math.floor(x * 100 + 1e-9) / 100;

function measure(seed: string, water = 50) {
  const params = paramsForSeed("density", seed);
  const r = simulate(prog("density", [...solid("iron_big", water), ...solid("iron_small", water)]), densityCatalog, { params, rng: createRng(seed), noisy: true });
  const v = (k: string) => r.measurements.find((m) => m.key === k)!.value;
  return { r, big: v("mass.iron_big.t1") / v("volume.iron_big.t1"), small: v("mass.iron_small.t2") / v("volume.iron_small.t2") };
}

describe("철조각 밀도", () => {
  it("학생 200명: 큰 조각 7.87~7.89, 작은 조각 7.85~7.86 — 7.8까지 같고 둘째 자리만 다르다", () => {
    const seen = new Set<string>();
    Array.from({ length: 200 }, (_, i) => `s${i}`).forEach((seed) => {
      const { big, small } = measure(seed, 40 + (seed.length % 3) * 7.3);
      expect(trunc2(big)).toBeGreaterThanOrEqual(7.87);
      expect(trunc2(big)).toBeLessThanOrEqual(7.89);
      expect(trunc2(small)).toBeGreaterThanOrEqual(7.85);
      expect(trunc2(small)).toBeLessThanOrEqual(7.86);
      expect(Math.round(big * 10) / 10).toBe(7.9);
      expect(Math.round(small * 10) / 10).toBe(7.9);
      seen.add(`${big.toFixed(4)}|${small.toFixed(4)}`);
    });
    expect(seen.size).toBeGreaterThan(10); // 학생마다 시료 크기는 여전히 다르다
  });

  it("교과서 모드(seed 없음)도 같은 범위", () => {
    const p = densityPhysics.sessionParams(null, { textbookMode: true });
    expect(trunc2(p["iron_big.mass"] / p["iron_big.volume"])).toBe(7.89);
    expect(trunc2(p["iron_small.mass"] / p["iron_small.volume"])).toBe(7.86);
  });

  it("채점: 7.9·두 자리 값은 정답, 8.1·7.7은 아직 (±0.05)", () => {
    const { r, small } = measure("s7");
    const req = r.calcRequests.find((c) => c.subject === "iron_small")!;
    const ok = (v: number) => checkCalc({ request: req, value: v, unit: "g/mL", rules: densityPhysics.answers, measurements: r.measurements, params: {} }).correct;
    expect(ok(7.9)).toBe(true);
    expect(ok(Number(small.toFixed(2)))).toBe(true);
    expect(ok(8.1)).toBe(false);
    expect(ok(7.7)).toBe(false);
  });

  it("물·식용유는 예전 허용 범위(±3%) 그대로", () => {
    const rule = densityPhysics.answers.find((a) => "density.water.t1".startsWith(a.prefix))!;
    expect(rule.tolerance).toEqual({ rel: 0.03, abs: 0.02 });
  });
});
