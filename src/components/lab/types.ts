/** 실험실 화면 상태 타입 (클라이언트) */
import type { CalcRequest, Diagnostic, Frame, Measurement, Program, Series } from "@/lib/engine/types";
import type { ErrorType } from "@/lib/engine/grader/errorTypes";

export type Phase = "design" | "predict" | "run" | "interpret" | "report";

export const PHASES: { id: Phase; label: string }[] = [
  { id: "design", label: "설계" },
  { id: "predict", label: "예측" },
  { id: "run", label: "실험" },
  { id: "interpret", label: "결과 해석" },
  { id: "report", label: "보고서" },
];

export interface PredictionRecord {
  target: string;
  choice: string;
  rationale: string;
  hintsUsed: number;
  matched?: boolean | null;
  rationaleAfter?: string;
  /** 곡선 예측 그리기 값 (SketchSpec.points개, 빈 점은 null) */
  sketch?: (number | null)[];
}

export interface RunRecord {
  runNo: number;
  ok: boolean;
  frames: Frame[];
  measurements: Measurement[];
  calcRequests: CalcRequest[];
  series: Series[];
  diagnostics: Diagnostic[];
  program: Program;
  changedVars: string[];
}

export interface CalcEntry {
  key: string;
  runNo: number;
  value: string;
  unit: string;
  attempts: number;
  correct: boolean | null;
  errorType: ErrorType | null;
  hint: string | null;
}

export interface InquiryText {
  problem: string;
  hypothesis: string;
}

export interface LabState {
  phase: Phase;
  program: Program;
  blockly: object | null;
  diagnostics: Diagnostic[];
  predictions: PredictionRecord[];
  gateTarget: string | null;
  /** 예측 창을 연 곳 — 실행 전(run)이면 저장 뒤 실행하고, 그래프 전(graph)이면 그래프를 연다 */
  gateFor?: "run" | "graph";
  runs: RunRecord[];
  running: boolean;
  runError: string | null;
  calc: Record<string, CalcEntry>;
  inquiry: InquiryText;
  graphOpened: boolean;
  programVersion: number;
}

/** 서버가 불러온 세션 화면 상태 (lib/server/hydrate.ts가 만든다) */
export interface SessionView {
  sessionId: string;
  slug: string;
  status: string;
  classSettings: Record<string, unknown>;
  hydrate: Partial<LabState>;
  blockly: object | null;
  report: { content: Record<string, unknown>; aiAssisted: string[]; version: number } | null;
  chat: { role: "user" | "assistant"; content: string; hintLevel?: number; source?: string; nudge?: boolean }[];
  /** report_snapshot: 학생 자신의 마지막 제출본 — 돌려받은 보고서를 '제출했던 내용으로 되돌리기'(2026-12-16) */
  submission: { rubric_scores: unknown; teacher_feedback: string | null; returned_at: string | null; submitted_at: string; late: boolean; version: number; report_snapshot?: unknown } | null;
}
