// @vitest-environment jsdom
/**
 * 2026-12-16 사용자 요청 — 돌려받은 보고서를 '제출했던 내용으로 되돌리기'(두 번 확인), 제출 완료 확인창(다음 실험 안내)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";

const calls: { url: string; body: unknown }[] = [];
vi.mock("@/components/lab/api", () => ({
  postJson: vi.fn(async (url: string, body: unknown) => {
    calls.push({ url, body });
    return url.includes("submit") ? { data: { late: false, version: 2 }, error: null } : { data: null, error: null };
  }),
}));

import RestoreSubmitted, { submittedCopyOf } from "@/components/report/RestoreSubmitted";
import SubmitDone from "@/components/report/SubmitDone";
import { useReport } from "@/components/report/useReport";
import { emptyReport, type ReportContent } from "@/lib/report/template";

beforeEach(() => {
  calls.length = 0;
});
afterEach(() => cleanup());

describe("submittedCopyOf", () => {
  it("제출본에서 내용과 AI 표시를 꺼낸다", () => {
    expect(submittedCopyOf({ content: { title: "밀도" }, ai_assisted_sections: ["conclusion", 3] })).toEqual({ content: { title: "밀도" }, aiAssisted: ["conclusion"] });
  });
  it("제출본이 없거나 비어 있으면 null", () => {
    expect(submittedCopyOf(null)).toBeNull();
    expect(submittedCopyOf({})).toBeNull();
    expect(submittedCopyOf({ content: {} })).toBeNull();
    expect(submittedCopyOf("x")).toBeNull();
  });
});

describe("RestoreSubmitted", () => {
  it("한 번 누르면 묻기만 하고, '네'를 눌러야 되돌린다", () => {
    const onRestore = vi.fn();
    render(<RestoreSubmitted onRestore={onRestore} />);
    fireEvent.click(screen.getByRole("button", { name: /제출했던 내용으로 되돌리기/ }));
    expect(onRestore).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("지금 고친 내용은 사라지고");
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(onRestore).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /제출했던 내용으로 되돌리기/ }));
    fireEvent.click(screen.getByRole("button", { name: /네, 되돌릴래요/ }));
    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toContain("되돌렸어요");
  });
});

describe("useReport.replace", () => {
  it("내용과 AI 표시를 통째로 바꾸고 자동 저장한다", async () => {
    vi.useFakeTimers();
    try {
      const start: ReportContent = { ...emptyReport(), hypothesis: "" };
      const { result } = renderHook(() => useReport(start, { sessionId: "s1", locked: false, initialAi: [] }));
      const back: ReportContent = { ...emptyReport(), hypothesis: "밀도는 물질마다 달라요" };
      act(() => result.current.replace(back, ["conclusion"]));
      expect(result.current.content.hypothesis).toBe("밀도는 물질마다 달라요");
      expect(result.current.aiAssisted).toEqual(["conclusion"]);
      await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
      expect(calls.at(-1)).toMatchObject({ url: "/api/report/draft", body: { sessionId: "s1", aiAssisted: ["conclusion"] } });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("SubmitDone", () => {
  it("제출 완료를 알리고 다음 실험(실험 목록)으로 안내한다. 초점은 '다음 실험'에", () => {
    render(<SubmitDone resubmit={false} onClose={() => undefined} />);
    const dialog = screen.getByRole("dialog", { name: "제출 완료!" });
    expect(dialog.textContent).toContain("보고서가 선생님께 잘 전달됐어요");
    const next = screen.getByRole("link", { name: /다음 실험 하러 가기/ });
    expect(next.getAttribute("href")).toBe("/lab");
    expect(document.activeElement).toBe(next);
  });
  it("고쳐 냈을 때 문구, Esc와 '보고서 다시 보기'로 닫힌다", () => {
    const onClose = vi.fn();
    render(<SubmitDone resubmit onClose={onClose} />);
    expect(screen.getByRole("dialog").textContent).toContain("고친 보고서가");
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: /보고서 다시 보기/ }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
