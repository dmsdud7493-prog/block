/** 반 데이터 내려받기 — 표 목록. 화면(체크박스)과 서버(조회)가 함께 쓰며 서버 전용 코드는 없다 */

export const EXPORT_KEYS = ["sessions", "calc", "runs", "predictions", "chat", "reports", "events"] as const;
export type ExportTable = (typeof EXPORT_KEYS)[number];

export const EXPORT_INFO: Record<ExportTable, { label: string; file: string; hint: string }> = {
  sessions: { label: "학생·세션 요약", file: "세션요약", hint: "누가 어느 실험을 언제 시작·제출·반환했는지" },
  calc: { label: "계산값 입력", file: "계산값입력", hint: "입력한 값, 맞았는지, 시도 횟수, 오류 유형" },
  runs: { label: "실행 기록", file: "실행기록", hint: "실행 회차별 측정값과 바꾼 변수" },
  predictions: { label: "예측(POE)", file: "예측", hint: "예측 선택·이유와 실행 뒤 이유" },
  chat: { label: "AI 튜터 대화", file: "튜터대화", hint: "학생 말, 튜터 답, claude/local 응답자" },
  reports: { label: "보고서·채점", file: "보고서채점", hint: "보고서 내용, 루브릭, 교사 코멘트" },
  events: { label: "활동 로그", file: "활동로그", hint: "블록 편집·실행 등 모든 기록(양이 많아 오래 걸려요)" },
};

/** "sessions,chat" 같은 쉼표 목록에서 알려진 표만 골라 고정된 순서로 돌려준다 */
export function parseTables(raw: string): ExportTable[] {
  const wanted = raw.split(",");
  return EXPORT_KEYS.filter((key) => wanted.includes(key));
}
