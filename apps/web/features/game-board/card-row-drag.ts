import type { PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";

type Point = Pick<PointerEvent, "clientX" | "clientY">;
type SlotRect = Pick<DOMRect, "left" | "top" | "width" | "height">;

export function moveCard<T>(cards: readonly T[], from: number, to: number) {
  const result = [...cards];
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}

function slots(row: HTMLElement) {
  return Array.from(
    row.querySelectorAll<HTMLElement>(
      ":scope > .cardSlot, :scope > .desktopHandFanCard, :scope > .handCardsSubrow > .cardSlot, :scope > .runnerHostedCardCluster",
    ),
  );
}

function center(rect: SlotRect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

// Use the original slot centers, not the animated cards passing under the mouse.
export function insertionIndex(
  rects: SlotRect[],
  point: Point,
  from: number,
  start: Point,
  grabbed = rects[from]!,
) {
  // The host can sit at the edge of a cluster several cards wide. Track
  // the card in the player's hand, keeping the whole cluster as one slot.
  const anchor = center(grabbed);
  const x = anchor.x + point.clientX - start.clientX;
  const y = anchor.y + point.clientY - start.clientY;
  let nearest = from;
  let distance = Infinity;
  rects.forEach((rect, index) => {
    const target = center(rect);
    // For wide hosts measure the card lane, including the hosted children.
    const dx = Math.max(0, Math.abs(x - target.x) - rect.width / 2);
    const dy = Math.max(0, Math.abs(y - target.y) - rect.height / 2);
    const score =
      Math.hypot(dx, dy) + Math.hypot(x - target.x, y - target.y) * 0.01;
    if (score < distance) {
      nearest = index;
      distance = score;
    }
  });
  return nearest;
}

export function startCardDrag(
  event: ReactPointerEvent<HTMLButtonElement>,
  from: number,
  count: number,
  preview: (index: number) => void,
  finish: (index: number | null) => void,
) {
  if (
    event.button !== 0 ||
    !event.isPrimary ||
    event.pointerType !== "mouse" ||
    (event.target instanceof Element &&
      event.target.closest(".counterHelpTooltipTrigger"))
  )
    return;
  const row = event.currentTarget.closest<HTMLElement>(
    ".handCardsRow, .phoneHandCards, .rigGroupCards",
  );
  if (!row) return;
  const original = slots(row);
  if (
    original.length !== count ||
    !original[from]?.contains(event.currentTarget)
  )
    return;
  const { pointerId, clientX, clientY } = event;
  const rects = original.map((item) => item.getBoundingClientRect());
  const origin = rects[from]!;
  const grabbed = event.currentTarget.getBoundingClientRect();
  const bounds = row.getBoundingClientRect();
  const wrapped = rects.some(
    (rect) => Math.abs(rect.top - origin.top) > origin.height / 2,
  );
  const controller = new AbortController();
  const listen = { capture: true, signal: controller.signal };
  const gap = document.createElement("div");
  gap.className = "cardOrderGap";
  gap.setAttribute("aria-hidden", "true");
  let lifted: HTMLElement | undefined;
  let slot = origin;
  let current = from;
  let animations: Animation[] = [];
  const inside = (e: Point) =>
    e.clientX >= bounds.left - 16 &&
    e.clientX <= bounds.right + 16 &&
    e.clientY >= bounds.top - 16 &&
    e.clientY <= bounds.bottom + 16;

  function lower() {
    if (!lifted) return;
    lifted.style.removeProperty("translate");
    lifted.removeAttribute("data-card-lifted");
    lifted = undefined;
  }

  function place(index: number) {
    lower();
    const before = slots(row!).map((item) => item.getBoundingClientRect());
    for (const animation of animations) animation.cancel();
    animations = [];
    if (current !== index) flushSync(() => preview(index));
    const items = slots(row!);
    const next = items.map((item) => item.getBoundingClientRect());
    if (
      current !== index &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      moveCard(before, current, index).forEach((box, i) => {
        if (i === index) return;
        const x = box.left - next[i]!.left;
        const y = box.top - next[i]!.top;
        if (x || y)
          animations.push(
            items[i]!.animate(
              [{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }],
              { duration: 155, easing: "ease-out" },
            ),
          );
      });
    }
    current = index;
    lifted = items[index]!;
    lifted.dataset.cardLifted = "";
    slot = next[index]!;
    Object.assign(gap.style, {
      left: slot.left + "px",
      top: slot.top + "px",
      width: slot.width + "px",
      height: slot.height + "px",
    });
  }

  function stop(commit: boolean) {
    if (controller.signal.aborted) return;
    controller.abort();
    if (lifted) {
      lower();
      gap.remove();
      document.body.removeAttribute("data-card-dragging");
      if (row!.hasPointerCapture(pointerId))
        row!.releasePointerCapture(pointerId);
      // Escape can precede mouseup by any amount of time. Only swallow the
      // trailing mouse click of this gesture. A new press starts a fresh one.
      const cleanup = new AbortController();
      const capture = { capture: true, signal: cleanup.signal };
      const swallow = (e: MouseEvent) => {
        if (e.detail === 0) return;
        cleanup.abort();
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      window.addEventListener("click", swallow, capture);
      window.addEventListener("pointerdown", () => cleanup.abort(), capture);
    }
    finish(commit && current !== from ? current : null);
  }

  const cancel = () => stop(false);
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    if (!(e.buttons & 1) || !row.isConnected) return cancel();
    if (!lifted) {
      if (
        Math.abs(e.clientX - clientX) < 7 &&
        (!wrapped || Math.abs(e.clientY - clientY) < 7)
      )
        return;
      row.setPointerCapture(pointerId);
      document.body.dataset.cardDragging = "";
      document.body.append(gap);
      place(from);
    }
    e.preventDefault();
    const target = insertionIndex(rects, e, from, event, grabbed);
    if (target !== current) place(target);
    gap.hidden = !inside(e);
    const dx = origin.left - slot.left + e.clientX - clientX;
    const dy = origin.top - slot.top + e.clientY - clientY - 8;
    lifted!.style.translate = `${dx}px ${dy}px`;
  };
  window.addEventListener("pointermove", move, listen);
  window.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId !== pointerId) return;
      if (lifted && inside(e)) {
        current = insertionIndex(rects, e, from, event, grabbed);
        stop(true);
      } else cancel();
    },
    listen,
  );
  const cancelPointer = (e: PointerEvent) => {
    if (e.pointerId === pointerId) cancel();
  };
  window.addEventListener("pointercancel", cancelPointer, listen);
  row.addEventListener("lostpointercapture", cancelPointer, listen);
  window.addEventListener("blur", cancel, { signal: controller.signal });
  window.addEventListener("resize", cancel, listen);
  window.addEventListener("scroll", cancel, listen);
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cancel();
      }
    },
    listen,
  );
  return cancel;
}
