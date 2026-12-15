/** CSV 만들기 — 엑셀·한글에서 바로 열리게 UTF-8 BOM, 쉼표·따옴표·줄바꿈 처리, 수식 주입 방지 */

export type Cell = string | number | boolean | null | undefined;

export const BOM = "﻿";

/** 엑셀이 수식으로 읽는 시작 글자(=, +, @, 글자가 뒤따르는 -)는 작은따옴표를 앞에 붙여 글자로 둔다 */
function guard(text: string): string {
  return /^[=+@\t\r]|^-(?![\d.])/.test(text) ? `'${text}` : text;
}

export function csvCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  const text = typeof value === "string" ? guard(value) : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly Cell[])[]): string {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(","));
  return `${BOM}${lines.join("\r\n")}\r\n`;
}
