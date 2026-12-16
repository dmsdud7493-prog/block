/**
 * 조립판 "맨위로 / 맨아래로" 버튼 (2026-12-16 사용자 요청) — 태블릿에서 긴 블록 순서의 끝을 바로 보게.
 * 확대·축소 버튼(32px)의 1.5배(48px). Blockly의 위치 도우미(uiPosition)로 휴지통·확대·축소 위에 쌓이므로
 * 화면 크기·꾸러미가 바뀌어도 같은 자리를 지킨다. 손가락·마우스·키보드(Enter/Space) 모두 된다.
 */
import * as Blockly from "blockly/core";

const SIZE = 48;
const GAP = 8;
const HEIGHT = SIZE * 2 + GAP;
/** 확대·축소(폭 32, 오른쪽 여백 20)와 가운데를 맞춘다: 20 - (48 - 32) / 2 */
const MARGIN_H = 12;
const MARGIN_V = 12;
const NS = "http://www.w3.org/2000/svg";

type Dir = "top" | "bottom";
const LABEL: Record<Dir, string> = { top: "맨위로", bottom: "맨아래로" };
/** 막대 + 화살표 (48×48 안에서, 글자 위쪽) */
const ICON: Record<Dir, string> = {
  top: "M16.5 9.5 H31.5 M24 27 V14.5 M18.5 20 L24 14.5 L29.5 20",
  bottom: "M16.5 28.5 H31.5 M24 9.5 V23 M18.5 17.5 L24 23 L29.5 17.5",
};
/** 확대·축소 묶음은 숨겨 둔 '원래 크기' 버튼 자리(32 + 간격 11)까지 차지한다 — 그만큼 내려 + 버튼 바로 위에 붙인다 */
const HIDDEN_RESET = 40;
/** 맨 아래 블록 밑으로 이만큼(화면 px)도 보이게 — Blockly는 가로 막대 밑도 '보이는 곳'으로 세므로
 *  블록 끝만 넣으면 움직이지 않는다. 실제로 굴러가는 끝은 pinHead의 scrollRange가 정한다 */
const BELOW = 56;

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

/** 블록 전체의 맨 위(또는 맨 아래) 한 줄이 보이게 옮긴다 — 가로는 왼쪽 끝으로 */
export function scrollToEdge(ws: Blockly.WorkspaceSvg, dir: Dir): void {
  if (ws.getTopBlocks(false).length === 0) return;
  const b = ws.getBlocksBoundingBox();
  const edge = dir === "top" ? new Blockly.utils.Rect(b.top - 1, b.top, b.left, b.left + 1) : new Blockly.utils.Rect(b.bottom - 1, b.bottom + BELOW / ws.scale, b.left, b.left + 1);
  ws.scrollBoundsIntoView(edge, 16);
}

function button(ws: Blockly.WorkspaceSvg, dir: Dir, y: number): SVGGElement {
  const g = el("g", { class: `labScrollButton labScroll-${dir}`, transform: `translate(0,${y})`, role: "button", tabindex: "0", "aria-label": `블록 ${LABEL[dir]} 보기`, style: "cursor:pointer" });
  const title = el("title", {});
  title.textContent = LABEL[dir];
  const label = el("text", { x: "24", y: "39", "text-anchor": "middle", "font-size": "8.5", "font-weight": "700", "letter-spacing": "-0.3", fill: "#1d4ed8" });
  label.textContent = LABEL[dir];
  [
    title,
    el("circle", { cx: "24", cy: "24", r: "22.5", fill: "#ffffff", "fill-opacity": "0.95", stroke: "#2563eb", "stroke-width": "2.5" }),
    el("path", { d: ICON[dir], fill: "none", stroke: "#1d4ed8", "stroke-width": "3", "stroke-linecap": "round", "stroke-linejoin": "round" }),
    label,
  ].forEach((c) => g.appendChild(c));
  Blockly.browserEvents.conditionalBind(g, "pointerdown", null, (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
    scrollToEdge(ws, dir);
  });
  g.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    scrollToEdge(ws, dir);
  });
  return g;
}

export class ScrollButtons implements Blockly.IPositionable {
  readonly id = "labScrollButtons";
  private readonly group: SVGGElement;
  private top = 0;
  private left = 0;

  constructor(private readonly ws: Blockly.WorkspaceSvg) {
    this.group = el("g", { class: "labScrollButtons" });
    this.group.appendChild(button(ws, "top", 0));
    this.group.appendChild(button(ws, "bottom", SIZE + GAP));
  }

  /** 휴지통(1)·확대·축소(2) 다음 — 그 위에 쌓인다 */
  init(): void {
    this.ws.getParentSvg().appendChild(this.group);
    this.ws.getComponentManager().addComponent({ component: this, weight: 3, capabilities: [Blockly.ComponentManager.Capability.POSITIONABLE] });
    this.ws.resize();
  }

  dispose(): void {
    this.ws.getComponentManager().removeComponent(this.id);
    this.group.remove();
  }

  position(metrics: Blockly.MetricsManager.UiMetrics, saved: Blockly.utils.Rect[]): void {
    const corner = Blockly.uiPosition.getCornerOppositeToolbox(this.ws, metrics);
    const start = Blockly.uiPosition.getStartPositionRect(corner, new Blockly.utils.Size(SIZE, HEIGHT), MARGIN_H, MARGIN_V, metrics, this.ws);
    const bump = corner.vertical === Blockly.uiPosition.verticalPosition.TOP ? Blockly.uiPosition.bumpDirection.DOWN : Blockly.uiPosition.bumpDirection.UP;
    const rect = Blockly.uiPosition.bumpPositionRect(start, MARGIN_V, bump, saved);
    this.top = bump === Blockly.uiPosition.bumpDirection.UP && rect.top !== start.top ? rect.top + HIDDEN_RESET : rect.top;
    this.left = rect.left;
    this.group.setAttribute("transform", `translate(${this.left},${this.top})`);
  }

  getBoundingRectangle(): Blockly.utils.Rect {
    return new Blockly.utils.Rect(this.top, this.top + HEIGHT, this.left, this.left + SIZE);
  }
}
