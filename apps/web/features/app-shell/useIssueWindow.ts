import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { clampOverlayPosition } from "../../lib/overlay-position";

export function useIssueWindow(open: boolean, busy: boolean) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node || !open) return;
    if (!node.open) node.show();
    const fit = () => {
      if (!node.style.left) return;
      const rect = node.getBoundingClientRect();
      position(node, rect.left, rect.top);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    window.addEventListener("resize", fit);
    // Keep wheel, touch scrolling and hover available behind the report.
    const guard = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!busy) node.close();
        return;
      }
      if (node.contains(event.target as Node)) return;
      event.stopImmediatePropagation();
      if (
        event.type === "click" ||
        event.type === "submit" ||
        (event instanceof KeyboardEvent && ["Enter", " "].includes(event.key))
      )
        event.preventDefault();
    };
    const events = [
      "pointerdown",
      "pointerup",
      "mousedown",
      "mouseup",
      "click",
      "dblclick",
      "submit",
      "keydown",
      "keyup",
    ];
    for (const name of events) window.addEventListener(name, guard, true);
    return () => {
      for (const name of events) window.removeEventListener(name, guard, true);
      observer.disconnect();
      window.removeEventListener("resize", fit);
      drag.current = null;
    };
  }, [open, busy]);
  return {
    dialog,
    handle: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0 || !event.isPrimary || !dialog.current) return;
        const rect = dialog.current.getBoundingClientRect();
        drag.current = {
          id: event.pointerId,
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const offset = drag.current;
        if (dialog.current && offset?.id === event.pointerId)
          position(
            dialog.current,
            event.clientX - offset.x,
            event.clientY - offset.y,
          );
      },
      onLostPointerCapture() {
        drag.current = null;
      },
    },
  };
}

function position(node: HTMLDialogElement, x: number, y: number) {
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  const next = clampOverlayPosition(
    (x / width) * 100,
    (y / height) * 100,
    width,
    height,
    node.offsetWidth,
    node.offsetHeight,
  );
  Object.assign(node.style, {
    margin: "0",
    left: next.xPercent + "%",
    top: next.yPercent + "%",
    right: "auto",
    bottom: "auto",
  });
}
