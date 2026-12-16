/** 태블릿에서 조립판 스크롤 막대가 손가락으로 잡을 만큼 굵다 (2026-12-16 사용자 요청) — 데스크톱은 Blockly 기본 */
import { expect, test } from "@playwright/test";
import { item, qty, workspace } from "./workspace";

const D = "density";

test("조립판 세로 스크롤 막대 굵기: 태블릿 40px, 데스크톱 기본", async ({ page }, info) => {
  await page.goto("/demo/density");
  const bar = page.locator(".blocklyMainWorkspaceScrollbar.blocklyScrollbarVertical").first();
  await expect(bar).toBeAttached();
  const width = Number(await bar.getAttribute("width"));
  if (info.project.name === "galaxy-tab") expect(width).toBe(40);
  else expect(width).toBeLessThanOrEqual(25);
  const fill = await page.locator(".blocklyMainWorkspaceScrollbar .blocklyScrollbarHandle").first().evaluate((el) => getComputedStyle(el).fill);
  expect(fill).toBe("rgb(100, 116, 139)");
});

test("맨위로·맨아래로 버튼: 확대·축소 위에 1.5배 크기, 누르면 긴 순서의 끝·처음이 보인다", async ({ page }) => {
  await page.goto("/demo/density");
  await page.waitForFunction(() => typeof (window as unknown as { __labLoad?: unknown }).__labLoad === "function");
  const set = (liq: string) => [
    { action: "a1", inputs: [item(D, "cylinder"), item(D, "scale")] },
    { action: "a2", inputs: [item(D, liq), qty("mL", 50)] },
    { action: "a3", inputs: [item(D, liq)] },
    { action: "a4", inputs: [item(D, liq)] },
    { action: "a5" },
  ];
  const steps = [...set("water"), ...set("oil"), ...set("water"), ...set("oil")];
  await page.evaluate((s) => (window as unknown as { __labLoad: (x: object) => void }).__labLoad(s), workspace(D, steps));
  await page.waitForTimeout(600);

  const down = page.getByRole("button", { name: "블록 맨아래로 보기" });
  const up = page.getByRole("button", { name: "블록 맨위로 보기" });
  await expect(down).toBeVisible();
  // 크기: 확대 버튼(32)의 1.5배 = 48, 확대·축소보다 위
  const btn = await down.boundingBox();
  const trash = await page.locator(".blocklyTrash").first().boundingBox();
  expect(btn!.width).toBeGreaterThan(44);
  expect(btn!.width).toBeLessThan(52);
  expect(btn!.y + btn!.height).toBeLessThan(trash!.y);

  /** 조립판 블록의 맨 위·맨 아래 화면 좌표, 가로 막대 위쪽, 조립판 위쪽 */
  const edges = () => page.evaluate(() => {
    const rs = [...document.querySelectorAll(".blocklyWorkspace > .blocklyBlockCanvas > .blocklyDraggable")].map((e) => e.getBoundingClientRect());
    const all = [...document.querySelectorAll(".blocklyBlockCanvas .blocklyDraggable")].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
    const host = document.querySelector(".injectionDiv")!.getBoundingClientRect();
    const bar = document.querySelector(".blocklyMainWorkspaceScrollbar.blocklyScrollbarHorizontal")!.getBoundingClientRect();
    return { top: Math.min(...(rs.length ? rs : all).map((r) => r.top)), bottom: Math.max(...all.map((r) => r.bottom)), hostTop: host.top, hostBottom: host.bottom, barTop: bar.top };
  });
  expect((await edges()).bottom).toBeGreaterThan((await edges()).hostBottom);
  await down.click();
  await expect.poll(async () => { const e = await edges(); return e.bottom <= e.barTop + 1; }).toBe(true);
  await up.click();
  await expect.poll(async () => { const e = await edges(); return e.top >= e.hostTop - 1; }).toBe(true);
});
