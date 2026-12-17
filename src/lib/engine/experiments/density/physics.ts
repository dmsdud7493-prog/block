/**
 * 밀도 측정 — 물성 수치(server-only). 프로토타입 MATERIALS 값을 그대로 쓰고,
 * 세션 seed로 시료 크기·액체 밀도를 조금씩 바꿔 학생마다 측정값이 다르게 한다(평가 무결성).
 */
import "server-only";
import type { Rng } from "../../rng";
import { jitter } from "../../rng";
import type { AnswerRule, PhysicsModule } from "../physicsTypes";

/**
 * 철조각: 학생이 잰 질량 ÷ 부피가 큰 조각 7.87~7.89, 작은 조각 7.85~7.86이 되게 —
 * 소수 첫째 자리(7.8)까지 같고 둘째 자리만 달라, 크기에 따라 밀도가 다르다는 오개념을 만들지 않는다 (2026-12-17 사용자 요청).
 * 저울(0.1 g)·눈금(0.1 mL) 값이 그대로 읽히도록 부피와 질량 모두 0.1 단위로 정한다.
 */
const IRON_BAND: Record<"iron_big" | "iron_small", [number, number]> = { iron_big: [7.875, 7.895], iron_small: [7.85, 7.865] };
const tenth = (x: number) => Math.round(x * 10) / 10;

export function ironPiece(id: "iron_big" | "iron_small", base: number, f: number): { volume: number; mass: number } {
  const [lo, hi] = IRON_BAND[id];
  const mid = (lo + hi) / 2;
  const fits = (v: number) => {
    const mass = tenth(v * mid);
    return mass / v >= lo && mass / v < hi ? { volume: v, mass } : null;
  };
  const start = Math.round(base * f * 10);
  const found = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((d) => fits((start + d) / 10)).find((x) => x !== null);
  return found ?? fits(base) ?? { volume: base, mass: tenth(base * mid) };
}

const BIG = ironPiece("iron_big", 10, 1);
const SMALL = ironPiece("iron_small", 5, 1);

const BASE: Record<string, number> = {
  "water.density": 1.0,
  "oil.density": 0.92,
  "iron_big.mass": BIG.mass,
  "iron_big.volume": BIG.volume,
  "iron_small.mass": SMALL.mass,
  "iron_small.volume": SMALL.volume,
  "beaker.mass": 120,
  "cylinder.mass": 90,
};

function sessionParams(rng: Rng | null): Record<string, number> {
  if (!rng) return { ...BASE };
  const fBig = 1 + 0.05 * jitter(rng);
  const fSmall = 1 + 0.05 * jitter(rng);
  const dWater = 1 + 0.004 * jitter(rng);
  const dOil = 1 + 0.004 * jitter(rng);
  return {
    ...BASE,
    "water.density": 1.0 * dWater,
    "oil.density": 0.92 * dOil,
    ...ironParams(ironPiece("iron_big", 10, fBig), ironPiece("iron_small", 5, fSmall)),
  };
}

const ironParams = (big: { volume: number; mass: number }, small: { volume: number; mass: number }) => ({
  "iron_big.volume": big.volume,
  "iron_big.mass": big.mass,
  "iron_small.volume": small.volume,
  "iron_small.mass": small.mass,
});

const answers: AnswerRule[] = [
  // 철조각은 ±0.05 — 7.9로 반올림한 답은 둘 다 맞고, 8.1처럼 첫째 자리가 달라지는 답은 '아직' (2026-12-17 사용자 요청). 먼저 맞는 규칙이 쓰인다
  { prefix: "density.iron_", family: "ratio", label: "밀도", unit: "g/mL", tolerance: { abs: 0.05 }, unitChoices: ["g/mL", "mL/g", "g"] },
  { prefix: "density.", family: "ratio", label: "밀도", unit: "g/mL", tolerance: { rel: 0.03, abs: 0.02 }, unitChoices: ["g/mL", "mL/g", "g"] },
];

export const densityPhysics: PhysicsModule = { slug: "density", sessionParams, answers };
