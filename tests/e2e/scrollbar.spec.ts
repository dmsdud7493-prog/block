/** 태블릿에서 조립판 스크롤 막대가 손가락으로 잡을 만큼 굵다 (2026-12-16 사용자 요청) — 데스크톱은 Blockly 기본 */
import { expect, test } from "@playwright/test";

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
