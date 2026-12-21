"use client";

import { ChevronDown, ChevronUp, Move } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import { clampOverlayPosition } from "../../lib/overlay-position";

type Point = { x: number; y: number };

export function FloatingUpdateNotice({
  seconds,
  title,
  detail,
  reminder,
  offline,
}: {
  seconds: number;
  title: string;
  detail: string;
  reminder: string;
  offline: boolean;
}) {
  const t = useTranslations("Account.panel.update");
  const box = useRef<HTMLElement>(null);
  const drag = useRef<(Point & { id: number }) | null>(null);
  const position = useRef<Point | null>(null);
  const [compact, setCompact] = useState(false);
  const folded = compact && seconds > 0;
  function place() {
    const node = box.current;
    const point = position.current;
    if (!node || !point) return;
    const { xPercent, yPercent } = clampOverlayPosition(
      point.x,
      point.y,
      window.innerWidth,
      window.innerHeight,
      node.offsetWidth,
      node.offsetHeight,
    );
    node.style.left = xPercent + "vw";
    node.style.top = yPercent + "dvh";
    node.style.transform = "none";
  }
  function move(x: number, y: number) {
    position.current = {
      x: (x * 100) / window.innerWidth,
      y: (y * 100) / window.innerHeight,
    };
    place();
  }
  useLayoutEffect(() => {
    const observer = new ResizeObserver(place);
    observer.observe(box.current!);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);
  return (
    <aside
      ref={box}
      className="serverUpdateNotice"
      data-urgent={seconds <= 60}
      data-compact={folded}
    >
      <button
        type="button"
        className="updateGrip"
        aria-label={t("moveNotice")}
        title={t("moveNotice")}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || drag.current) return;
          const rect = box.current!.getBoundingClientRect();
          drag.current = {
            id: event.pointerId,
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const offset = drag.current;
          if (offset?.id === event.pointerId)
            move(event.clientX - offset.x, event.clientY - offset.y);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(event) => {
          if (
            ![
              "ArrowLeft",
              "ArrowRight",
              "ArrowUp",
              "ArrowDown",
              "Home",
            ].includes(event.key)
          )
            return;
          event.preventDefault();
          event.stopPropagation();
          const node = box.current!;
          if (event.key === "Home") {
            position.current = null;
            node.style.removeProperty("left");
            node.style.removeProperty("top");
            node.style.removeProperty("transform");
            return;
          }
          const rect = node.getBoundingClientRect();
          const step = event.shiftKey ? 48 : 12;
          move(
            rect.left +
              (event.key === "ArrowLeft"
                ? -step
                : event.key === "ArrowRight"
                  ? step
                  : 0),
            rect.top +
              (event.key === "ArrowUp"
                ? -step
                : event.key === "ArrowDown"
                  ? step
                  : 0),
          );
        }}
      >
        <Move size={17} aria-hidden />
      </button>
      <div>
        <strong key={reminder} role="alert">
          {title}
        </strong>
        {folded && <b aria-hidden="true">{t("title")}</b>}
        {!folded && seconds > 0 && <span>{detail}</span>}
        {offline && <span>{t("retry")}</span>}
      </div>
      {seconds > 0 && (
        <>
          <span role="timer">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
          <button
            type="button"
            aria-expanded={!folded}
            aria-label={t(folded ? "expandNotice" : "collapseNotice")}
            title={t(folded ? "expandNotice" : "collapseNotice")}
            onClick={() => setCompact(!compact)}
          >
            {folded ? (
              <ChevronDown size={18} aria-hidden />
            ) : (
              <ChevronUp size={18} aria-hidden />
            )}
          </button>
        </>
      )}
    </aside>
  );
}
