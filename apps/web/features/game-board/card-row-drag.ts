import type { PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";

type Point = Pick<PointerEvent, "clientX" | "clientY">;
type SlotRect = Pick<DOMRect, "left" | "top" | "width" | "height">;
const PHONE_HOLD_MS = 400;

// Register before contact. Changing touch-action after a hold is too late
// to keep the browser from taking over the drag as a scroll.
export function bindPhoneCardRow(row: HTMLElement | null) {
  if (!row) return;
  const keepDrag = (event: TouchEvent) => {
    if (event.cancelable && row.querySelector("[data-card-lifted]"))
      event.preventDefault();
  };
  row.dataset.phoneCardRow = "";
  row.addEventListener("touchmove", keepDrag, { passive: false });
  return () => {
    row.removeEventListener("touchmove", keepDrag);
    row.removeAttribute("data-phone-card-row");
  };
}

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

function phoneEdgeScroll(
  panel: HTMLElement,
  bounds: DOMRect,
  follow: (point: Point) => void,
  signal: AbortSignal,
) {
  // The lifted card can extend the scroll area. Stop at the original last slot.
  const limit = panel.scrollWidth - panel.clientWidth;
  let timer: number | undefined;
  let step = 0;
  let point: Point;
  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
  };
  signal.addEventListener("abort", stop);
  return (next: Point, inside: boolean) => {
    point = next;
    const x = point.clientX;
    step = x < bounds.left + 28 ? -8 : x > bounds.right - 28 ? 8 : 0;
    if (!inside || !step || limit <= 0) return stop();
    if (timer !== undefined) return;
    timer = window.setInterval(() => {
      const before = panel.scrollLeft;
      panel.scrollLeft = Math.min(limit, Math.max(0, before + step));
      if (panel.scrollLeft === before) return stop();
      follow(point);
    }, 25);
  };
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
  const touch = event.pointerType === "touch";
  if (
    event.button !== 0 ||
    !event.isPrimary ||
    (!touch && event.pointerType !== "mouse") ||
    (event.target instanceof Element &&
      event.target.closest(".counterHelpTooltipTrigger"))
  )
    return;
  const row = event.currentTarget.closest<HTMLElement>(
    ".handCardsRow, .phoneHandCards, .rigGroupCards",
  );
  if (!row || (touch && !row.hasAttribute("data-phone-card-row"))) return;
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
  const scroller = touch ? row.closest<HTMLElement>(".phoneHand") : null;
  const initialScroll = scroller?.scrollLeft ?? 0;
  const scrollDelta = () => (scroller?.scrollLeft ?? 0) - initialScroll;
  const bounds = (scroller ?? row).getBoundingClientRect();
  const wrapped = rects.some(
    (rect) => Math.abs(rect.top - origin.top) > origin.height / 2,
  );
  const controller = new AbortController();
  const listen = { capture: true, signal: controller.signal };
  const gap = document.createElement("div");
  gap.className = "cardOrderGap";
  gap.setAttribute("aria-hidden", "true");
  let lifted: HTMLElement | undefined;
  let slotLeft = origin.left;
  let slotTop = origin.top;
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
    const slot = next[index]!;
    slotLeft = slot.left + scrollDelta();
    slotTop = slot.top;
    Object.assign(gap.style, {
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
      // Only swallow the trailing click. A new press starts a fresh gesture.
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
  const targetAt = (point: Point) =>
    insertionIndex(
      rects,
      { clientX: point.clientX + scrollDelta(), clientY: point.clientY },
      from,
      event,
      grabbed,
    );
  const follow = (point: Point) => {
    const target = targetAt(point);
    if (target !== current) place(target);
    gap.hidden = !inside(point);
    const left = slotLeft - scrollDelta();
    gap.style.left = left + "px";
    const dx = origin.left - left + point.clientX - clientX;
    const dy = origin.top - slotTop + point.clientY - clientY - (touch ? 4 : 8);
    lifted!.style.translate = `${dx}px ${dy}px`;
  };
  const lift = () => {
    if (!row.isConnected || !row.getClientRects().length) return cancel();
    row.setPointerCapture(pointerId);
    document.body.dataset.cardDragging = "";
    document.body.append(gap);
    place(from);
    if (touch) follow(event);
  };
  const scrollAtEdge = scroller
    ? phoneEdgeScroll(scroller, bounds, follow, controller.signal)
    : undefined;
  if (touch) {
    const hold = window.setTimeout(lift, PHONE_HOLD_MS);
    window.addEventListener("pointerdown", cancel, listen);
    row.addEventListener("contextmenu", (e) => e.preventDefault(), listen);
    controller.signal.addEventListener("abort", () => clearTimeout(hold));
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    if (!(e.buttons & 1) || !row.isConnected) return cancel();
    if (!lifted) {
      if (touch) {
        if (Math.hypot(e.clientX - clientX, e.clientY - clientY) >= 8) cancel();
        return;
      }
      if (
        Math.abs(e.clientX - clientX) < 7 &&
        (!wrapped || Math.abs(e.clientY - clientY) < 7)
      )
        return;
      lift();
      if (controller.signal.aborted) return;
    }
    e.preventDefault();
    follow(e);
    scrollAtEdge?.(e, inside(e));
  };
  window.addEventListener("pointermove", move, listen);
  window.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId !== pointerId) return;
      if (touch && lifted) e.stopPropagation();
      if (lifted && inside(e)) {
        current = targetAt(e);
        stop(true);
      } else cancel();
    },
    listen,
  );
  const cancelPointer = (e: PointerEvent) => {
    if (e.pointerId === pointerId) cancel();
  };
  window.addEventListener("pointercancel", cancelPointer, listen);
  row.addEventListener(
    "lostpointercapture",
    (e) => {
      // Touch transfers implicit capture from the pressed card to the stable row.
      if (e.target === row) cancelPointer(e);
    },
    listen,
  );
  window.addEventListener("blur", cancel, { signal: controller.signal });
  window.addEventListener("resize", cancel, listen);
  window.addEventListener(
    "scroll",
    (e) => {
      if (!lifted || e.target !== scroller) cancel();
    },
    listen,
  );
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
