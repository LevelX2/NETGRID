"use client";

import { Move, PanelTopClose, Zap } from "lucide-react";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import { useTranslations } from "use-intl/react";

import {
  clampOverlayPosition,
  type OverlayPositionPreference,
} from "../../lib/overlay-position";

function anchoredStyle(position: OverlayPositionPreference): CSSProperties {
  if (position.kind === "default") return {};
  const right = position.anchor?.endsWith("right");
  const bottom = position.anchor?.startsWith("bottom");
  const x = `clamp(8px, ${position.xPercent}vw, 100vw - var(--action-panel-width) - 8px)`;
  const y = `clamp(8px, ${position.yPercent}dvh, 100dvh - 100px)`;
  return {
    left: right ? "auto" : x,
    right: right ? x : "auto",
    top: bottom ? "auto" : y,
    bottom: bottom ? y : "auto",
    maxHeight: `calc(100dvh - ${y} - 8px)`,
  };
}

export function FloatingActionPanelOverlay({
  position,
  onPosition,
  onDock,
  children,
}: {
  position: OverlayPositionPreference;
  onPosition(position: OverlayPositionPreference): void;
  onDock(): void;
  children: ReactNode;
}) {
  const t = useTranslations("Actions.controls");
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    height: number;
  } | null>(null);
  const [drag, setDrag] = useState<CSSProperties | null>(null);

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const overlay = overlayRef.current;
    if (!overlay || event.button !== 0 || dragOffsetRef.current) return;
    const rect = overlay.getBoundingClientRect();
    dragOffsetRef.current = {
      pointerId: event.pointerId,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      height: rect.height,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const dragOverlay = (event: ReactPointerEvent<HTMLDivElement>) => {
    const overlay = overlayRef.current;
    const offset = dragOffsetRef.current;
    if (!overlay || offset?.pointerId !== event.pointerId) return;
    const next = clampOverlayPosition(
      ((event.clientX - offset.x) / window.innerWidth) * 100,
      ((event.clientY - offset.y) / window.innerHeight) * 100,
      window.innerWidth,
      window.innerHeight,
      overlay.getBoundingClientRect().width,
      offset.height,
    );
    setDrag({
      left: `${next.xPercent}%`,
      top: `${next.yPercent}%`,
      height: offset.height,
      maxHeight: "calc(100dvh - 16px)",
    });
  };
  const stopDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragOffsetRef.current?.pointerId !== event.pointerId) return;
    dragOffsetRef.current = null;
    const rect = overlayRef.current?.getBoundingClientRect();
    if (event.type === "pointerup" && drag && rect) {
      const rightGap = window.innerWidth - rect.right;
      const bottomGap = window.innerHeight - rect.bottom;
      const right = rect.left > rightGap;
      const bottom = rect.top > bottomGap;
      onPosition({
        kind: "custom",
        anchor: `${bottom ? "bottom" : "top"}-${right ? "right" : "left"}`,
        xPercent: (Math.min(rect.left, rightGap) / window.innerWidth) * 100,
        yPercent: (Math.min(rect.top, bottomGap) / window.innerHeight) * 100,
      });
    }
    setDrag(null);
  };

  const overlay = (
    <div
      ref={overlayRef}
      className={`actionPanelFloatingOverlay ${position.kind === "custom" ? "custom" : ""}`}
      style={drag ?? anchoredStyle(position)}
      data-testid="floating-legal-actions"
    >
      <section className="actionPanelFloatingWindow" aria-label={t("possible")}>
        <div
          className="actionPanelFloatingHead actionPanelFloatingDragHandle"
          onPointerDown={startDrag}
          onPointerMove={dragOverlay}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
          onLostPointerCapture={stopDrag}
          title={t("move")}
          aria-label={t("move")}
        >
          <div className="actionPanelFloatingTitle">
            <Zap size={16} aria-hidden="true" />
            <strong>{t("possible")}</strong>
          </div>
          <div className="actionPanelFloatingControls">
            <Move size={14} aria-hidden="true" />
            <button
              className="button iconOnly"
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onDock}
              aria-label={t("dock")}
              title={t("dock")}
            >
              <PanelTopClose size={14} />
            </button>
          </div>
        </div>
        <div className="actionPanelFloatingBody">{children}</div>
      </section>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(overlay, document.body);
}
