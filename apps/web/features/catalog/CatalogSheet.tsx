import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";

export function CatalogSheet({
  full,
  setFull,
  close,
  index,
  count,
  select,
  children,
}: {
  full: boolean;
  setFull(value: boolean): void;
  close(): void;
  index: number;
  count: number;
  select(index: number): void;
  children: ReactNode;
}) {
  const t = useTranslations("Catalog.sheet");
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const drag = useRef<{ y: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const node = dialog.current!;
    if (full) node.showModal();
    else node.show();
    return () => node.close();
  }, [full]);
  useLayoutEffect(() => {
    content.current!.scrollTop = 0;
  }, [index, full]);

  function step(delta: number) {
    const next = index + delta;
    if (next >= 0 && next < count) select(next);
  }
  function down() {
    if (full) setFull(false);
    else close();
  }
  return (
    <dialog
      ref={dialog}
      className="catalogDetail catalogSheet"
      data-size={full ? "full" : "peek"}
      aria-label={t("details")}
      onCancel={(event) => {
        event.preventDefault();
        down();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !full) {
          event.preventDefault();
          close();
        }
        if (full && event.key === "ArrowLeft") step(-1);
        if (full && event.key === "ArrowRight") step(1);
      }}
    >
      <div className="catalogSheetBar">
        <button
          type="button"
          aria-label={t("previous")}
          disabled={index === 0}
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </button>
        <span aria-live="polite">
          {index + 1} / {count}
        </span>
        <button
          type="button"
          aria-label={t("next")}
          disabled={index === count - 1}
          onClick={() => step(1)}
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          className="catalogSheetGrip"
          aria-label={t(full ? "collapse" : "expand")}
          aria-expanded={full}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              y: event.clientY,
              height: dialog.current!.getBoundingClientRect().height,
            };
          }}
          onPointerMove={(event) => {
            if (!event.isPrimary || !drag.current) return;
            const height = drag.current.height + drag.current.y - event.clientY;
            dialog.current!.style.height = Math.max(52, height) + "px";
          }}
          onPointerCancel={() => {
            drag.current = null;
            dialog.current!.style.removeProperty("height");
          }}
          onPointerUp={(event) => {
            if (!event.isPrimary || !drag.current) return;
            const dy = event.clientY - drag.current.y;
            drag.current = null;
            dialog.current!.style.removeProperty("height");
            if (dy > 32) down();
            else if (dy < -32) setFull(true);
            else if (Math.abs(dy) < 10) setFull(!full);
          }}
          onClick={(event) => {
            if (event.detail === 0) setFull(!full);
          }}
        >
          {full ? <ChevronDown /> : <ChevronUp />}
        </button>
        <button type="button" aria-label={t("close")} onClick={close}>
          <X />
        </button>
      </div>
      <div
        className="catalogSheetContent"
        ref={content}
        onTouchStart={(event) => {
          const point = event.touches[0];
          start.current =
            full && event.touches.length === 1 && point
              ? { x: point.clientX, y: point.clientY }
              : null;
        }}
        onTouchCancel={() => {
          start.current = null;
        }}
        onTouchEnd={(event) => {
          const origin = start.current;
          start.current = null;
          const end = event.changedTouches[0];
          if (!origin || !end) return;
          const dx = end.clientX - origin.x;
          if (
            Math.abs(dx) > 50 &&
            Math.abs(dx) > 1.5 * Math.abs(end.clientY - origin.y)
          )
            step(dx < 0 ? 1 : -1);
        }}
      >
        {children}
      </div>
    </dialog>
  );
}
