/** 반 데이터 내려받기 주소: 교사만, 입력 검증, 표 하나는 CSV·여럿은 ZIP, 한글 파일 이름 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const user = vi.hoisted(() => ({ current: null as null | { id: string; role: string; displayName: string; consentOnFile: boolean } }));
const build = vi.hoisted(() => vi.fn());

vi.mock("@/lib/server/auth", () => ({ currentUser: async () => user.current }));
vi.mock("@/lib/server/exportCsv", () => ({ buildExport: build }));

import { GET } from "@/app/api/class/export/route";

const CID = "22222222-2222-4222-8222-222222222222";
const get = (qs: string) => GET(new Request(`http://x/api/class/export?${qs}`));
const file = (name: string) => ({ name, csv: "﻿a,b\r\n1,2\r\n" });

beforeEach(() => {
  user.current = { id: `t-${Math.random()}`, role: "teacher", displayName: "교사", consentOnFile: true };
  build.mockReset();
  build.mockResolvedValue({ className: "2-1", files: [file("세션요약")] });
});

describe("GET /api/class/export", () => {
  it("로그인이 없으면 401, 학생이면 403", async () => {
    user.current = null;
    expect((await get(`classId=${CID}&tables=sessions`)).status).toBe(401);
    user.current = { id: "s1", role: "student", displayName: "2701", consentOnFile: true };
    expect((await get(`classId=${CID}&tables=sessions`)).status).toBe(403);
    expect(build).not.toHaveBeenCalled();
  });

  it("반 id가 틀리거나 고른 표가 없으면 422", async () => {
    expect((await get("classId=abc&tables=sessions")).status).toBe(422);
    expect((await get(`classId=${CID}&tables=없는표`)).status).toBe(422);
    expect((await get(`classId=${CID}`)).status).toBe(422);
  });

  it("내 반이 아니면 404", async () => {
    build.mockResolvedValue(null);
    expect((await get(`classId=${CID}&tables=sessions`)).status).toBe(404);
  });

  it("표 하나는 BOM이 있는 CSV로, 한글 파일 이름과 함께 내려간다", async () => {
    const res = await get(`classId=${CID}&tables=sessions`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(decodeURIComponent(res.headers.get("content-disposition") ?? "")).toContain("2-1_세션요약_");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(Array.from(new Uint8Array(await res.arrayBuffer()).slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(build).toHaveBeenCalledWith(CID, ["sessions"], false);
  });

  it("여러 표는 ZIP으로, 연구용 번호를 켜면 이름에 표시된다", async () => {
    build.mockResolvedValue({ className: "2-1", files: [file("세션요약"), file("튜터대화")] });
    const res = await get(`classId=${CID}&tables=chat,sessions&anon=1`);
    expect(res.headers.get("content-type")).toBe("application/zip");
    expect(decodeURIComponent(res.headers.get("content-disposition") ?? "")).toMatch(/2-1_반데이터_\d{8}_연구용번호\.zip/);
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(build).toHaveBeenCalledWith(CID, ["sessions", "chat"], true);
  });

  it("조회가 실패하면 500이고 내부 내용은 응답에 없다", async () => {
    build.mockRejectedValue(new Error("export_failed"));
    const res = await get(`classId=${CID}&tables=sessions`);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("export_failed");
  });
});
