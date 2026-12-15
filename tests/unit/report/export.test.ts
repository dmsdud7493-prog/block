/** 반 데이터 내려받기 — CSV·ZIP·표 행 만들기 (순수 함수) */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BOM, csvCell, toCsv } from "@/lib/report/csv";
import { crc32, zipStore } from "@/lib/report/zip";
import { chatTable, kst, makeCtx, reportsTable, sessionsTable, studentLabeler, type SessionMeta } from "@/lib/report/exportRows";
import { EXPORT_KEYS, parseTables } from "@/lib/exportTables";

describe("csv", () => {
  it("쉼표·따옴표·줄바꿈이 있는 칸은 따옴표로 감싼다", () => {
    expect(csvCell('a,"b"\nc')).toBe('"a,""b""\nc"');
    expect(csvCell("그냥 글")).toBe("그냥 글");
    expect(csvCell(null)).toBe("");
    expect(csvCell(0)).toBe("0");
  });

  it("엑셀 수식으로 읽히는 글자는 작은따옴표로 막고, 음수 숫자는 그대로 둔다", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("@sum")).toBe("'@sum");
    expect(csvCell("-abc")).toBe("'-abc");
    expect(csvCell("-3.5")).toBe("-3.5");
    expect(csvCell(-3.5)).toBe("-3.5");
  });

  it("BOM으로 시작하고 줄은 CRLF로 끝난다", () => {
    const csv = toCsv(["a", "b"], [[1, "x"]]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.slice(1)).toBe("a,b\r\n1,x\r\n");
  });
});

describe("zip", () => {
  it("crc32는 알려진 값과 같다", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("실제 unzip으로 열어 한글 파일 이름과 내용이 그대로 나온다", () => {
    const dir = mkdtempSync(join(tmpdir(), "zip-test-"));
    const data = zipStore([
      { name: "세션요약.csv", data: new TextEncoder().encode(toCsv(["학생"], [["2701"]])) },
      { name: "튜터대화.csv", data: new TextEncoder().encode(toCsv(["내용"], [["안녕, 반가워"]])) },
    ]);
    const file = join(dir, "t.zip");
    writeFileSync(file, data);
    expect(execFileSync("unzip", ["-tq", file]).toString()).toContain("No errors");
    expect(execFileSync("unzip", ["-Z1", file]).toString().trim().split("\n")).toEqual(["세션요약.csv", "튜터대화.csv"]);
    expect(execFileSync("unzip", ["-p", file, "튜터대화.csv"]).toString()).toContain("안녕, 반가워");
  });
});

const sessions: SessionMeta[] = [
  { id: "s1", studentId: "u10", experiment: "밀도", status: "submitted", step: "report", startedAt: "2026-12-15T01:00:00Z", updatedAt: "2026-12-15T02:00:00Z", submittedAt: "2026-12-15T02:00:00Z" },
  { id: "s2", studentId: "u2", experiment: "밀도", status: "in_progress", step: "design", startedAt: "2026-12-15T01:05:00Z", updatedAt: "2026-12-15T01:30:00Z", submittedAt: null },
];
const enrollments = [{ student_id: "u10", student_no: "2710" }, { student_id: "u2", student_no: "2702" }];

describe("표 만들기", () => {
  it("한국 시간으로 바꾼다", () => {
    expect(kst("2026-12-15T07:38:00Z")).toBe("2026-12-15 16:38:00");
    expect(kst(null)).toBe("");
  });

  it("연구용 번호는 학번 순서대로 S01부터이고 학번이 들어가지 않는다", () => {
    const who = studentLabeler(enrollments, true);
    expect(who("u2")).toBe("S01");
    expect(who("u10")).toBe("S02");
    expect(who("없는학생")).toBe("(삭제된 학생)");
    expect(studentLabeler(enrollments, false)("u2")).toBe("2702");
    const table = sessionsTable(sessions, [], makeCtx(sessions, who));
    expect(JSON.stringify(table.rows)).not.toContain("27");
  });

  it("세션 요약에 제출·지각·반환이 들어간다", () => {
    const ctx = makeCtx(sessions, studentLabeler(enrollments, false));
    const subs = [{ session_id: "s1", submitted_at: "2026-12-15T02:00:00Z", late: false, returned_at: null }];
    const { rows } = sessionsTable(sessions, subs, ctx);
    expect(rows[0]).toEqual(["2702", "밀도", "in_progress", "design", "2026-12-15 10:05:00", "2026-12-15 10:30:00", "", "", ""]);
    expect(rows[1].slice(6)).toEqual(["2026-12-15 11:00:00", "아니오", ""]);
  });

  it("튜터 대화는 응답자와 실패 이유를 남긴다", () => {
    const ctx = makeCtx(sessions, studentLabeler(enrollments, false));
    const data = [
      { session_id: "s2", role: "assistant", content: "함께 보자", flagged: false, created_at: "2026-12-15T01:10:00Z", meta: { source: "local", hint_level: 1, violations: ["claude_unavailable"], risk: null } },
      { session_id: "s2", role: "user", content: "모르겠어", flagged: false, created_at: "2026-12-15T01:09:00Z", meta: {} },
    ];
    const { rows } = chatTable(data, ctx);
    expect(rows.map((r) => r[3])).toEqual(["학생", "튜터"]);
    expect(rows[1].slice(6, 9)).toEqual(["local", "1", "claude_unavailable"]);
  });

  it("보고서는 제출본이 있으면 제출본을, 없으면 작성 중 내용을 쓴다", () => {
    const ctx = makeCtx(sessions, studentLabeler(enrollments, false));
    const reports = [{ session_id: "s1", content: { a: 1 }, ai_assisted_sections: [] }, { session_id: "s2", content: { b: 2 }, ai_assisted_sections: ["conclusion"] }];
    const subs = [{ session_id: "s1", submitted_at: "2026-12-15T02:00:00Z", late: false, returned_at: null, rubric_scores: null, teacher_feedback: null, report_snapshot: { a: 9 } }];
    const { rows } = reportsTable(reports, subs, ctx);
    expect(rows[0][2]).toBe("작성 중");
    expect(rows[0][9]).toBe('{"b":2}');
    expect(rows[1][2]).toBe("제출");
    expect(rows[1][9]).toBe('{"a":9}');
  });
});

describe("표 고르기", () => {
  it("알려진 표만 고정된 순서로 고른다", () => {
    expect(parseTables("chat,없는표,sessions")).toEqual(["sessions", "chat"]);
    expect(parseTables("")).toEqual([]);
    expect(EXPORT_KEYS).toContain("events");
  });
});
