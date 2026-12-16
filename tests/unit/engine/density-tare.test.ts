/** 밀도: 액체를 붓고 나서 영점조정하면 질량이 0.0 g으로 나와 0을 밀도로 내도 맞게 채점되던 허점 (2026-12-16 사용자 요청) */
import { describe, expect, it } from "vitest";
import { densityCatalog } from "@/lib/engine/experiments/density/catalog";
import { densityPhysics } from "@/lib/engine/experiments/density/physics";
import { dryRun, simulate, type PhysicsSource } from "@/lib/engine/simulator/run";
import { NO_NOISE } from "@/lib/engine/rng";
import { E, Q, S, prog } from "./helpers";

const src: PhysicsSource = { params: densityPhysics.sessionParams(null, { textbookMode: true }), rng: NO_NOISE, noisy: false };
const run = (steps: ReturnType<typeof S>[]) => simulate(prog("density", steps), densityCatalog, src);
const codes = (steps: ReturnType<typeof S>[]) => run(steps).diagnostics.map((d) => d.code);
const dryCodes = (steps: ReturnType<typeof S>[]) => dryRun(prog("density", steps), densityCatalog).map((d) => d.code);

const tareAfterPour = [S("a2", E("water"), Q(50, "mL")), S("a1", E("cylinder"), E("scale")), S("a3", E("water")), S("a4", E("water")), S("a5")];
const topUp = [S("a2", E("oil"), Q(30, "mL")), S("a1", E("cylinder"), E("scale")), S("a2", E("oil"), Q(20, "mL")), S("a3", E("oil")), S("a4", E("oil")), S("a5")];
const right = [S("a1", E("cylinder"), E("scale")), S("a2", E("water"), Q(50, "mL")), S("a3", E("water")), S("a4", E("water")), S("a5")];

describe("밀도: 영점조정은 빈 용기로", () => {
  it("물을 부은 뒤 영점조정하고 질량을 재면 멈추고 순서를 안내한다 — 0.0 g 측정값·계산 요청이 생기지 않는다", () => {
    const r = run(tareAfterPour);
    expect(r.ok).toBe(false);
    expect(r.diagnostics.map((d) => d.code)).toEqual(["mass_tared_with_liquid"]);
    expect(r.diagnostics[0].message).toContain("빈 눈금실린더를 먼저 저울에 올려 영점조정을 한 다음 물을 부어 보세요");
    expect(r.measurements.some((m) => m.key.startsWith("mass."))).toBe(false);
    expect(r.calcRequests).toEqual([]);
  });

  it("조금 붓고 영점조정한 뒤 더 부어도(일부만 재짐) 같은 안내", () => {
    expect(codes(topUp)).toEqual(["mass_tared_with_liquid"]);
  });

  it("dryRun(물성 없음)과 simulate의 진단이 같다 (규칙 7)", () => {
    expect(dryCodes(tareAfterPour)).toEqual(codes(tareAfterPour));
    expect(dryCodes(topUp)).toEqual(codes(topUp));
  });

  it("바른 순서(빈 눈금실린더로 영점조정 → 붓기)는 그대로 된다", () => {
    const r = run(right);
    expect(r.ok).toBe(true);
    expect(r.measurements.find((m) => m.key === "mass.water.t1")!.value).toBe(50);
  });

  it("다음 액체는 다시 빈 눈금실린더로 영점조정하면 된다(계산 블록 뒤 도구 정리)", () => {
    const oil = [S("a1", E("cylinder"), E("scale")), S("a2", E("oil"), Q(50, "mL")), S("a3", E("oil")), S("a4", E("oil")), S("a5")];
    expect(run([...right, ...oil]).ok).toBe(true);
  });

  it("철조각 질량은 영향받지 않는다(물이 든 눈금실린더로 영점조정했어도 따로 올려 잰다)", () => {
    const iron = [S("a2", E("water"), Q(50, "mL")), S("a1", E("cylinder"), E("scale")), S("a4", E("iron_big")), S("a7", E("iron_big"), E("cylinder")), S("a8", E("iron_big")), S("a5")];
    expect(run(iron).ok).toBe(true);
  });
});
