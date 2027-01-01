"use client";

import { Move, PanelTopClose, Zap } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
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
    // Only the part that would cross the top margin shifts the panel down.
    // 100% in translateY is the panel's own height.
    transform: bottom
      ? `translateY(max(0px, 100% + ${y} + 8px - 100dvh))`
      : "none",
    maxHeight: bottom ? "calc(100dvh - 16px)" : `calc(100dvh - ${y} - 8px)`,
  };
}

function bottomLeft(rect: DOMRect): OverlayPositionPreference {
  return {
    kind: "custom",
    anchor: "bottom-left",
    xPercent: (rect.left / window.innerWidth) * 100,
    yPercent: ((window.innerHeight - rect.bottom) / window.innerHeight) * 100,
  };
}

function samePosition(a: OverlayPositionPreference, b: OverlayPositionPreference) {
  if (a.kind === "default" || b.kind === "default") return a.kind === b.kind;
  return a.anchor === b.anchor && a.xPercent === b.xPercent && a.yPercent === b.yPercent;
}

// Keep the first visible corner across temporary panel unmounts (e.g. runs).
// Only an explicit drag changes the stored preference.
export function useFloatingActionAnchor(source: OverlayPositionPreference) {
  const [initial, setInitial] = useState<{
    source: OverlayPositionPreference;
    corner: OverlayPositionPreference;
  } | null>(null);
  return {
    position: initial && samePosition(initial.source, source) ? initial.corner : source,
    onInitialPosition: (corner: OverlayPositionPreference) =>
      setInitial({ source, corner }),
  };
}

export function FloatingActionPanelOverlay({
  position,
  onInitialPosition,
  onPosition,
  onDock,
  children,
}: {
  position: OverlayPositionPreference;
  onInitialPosition(position: OverlayPositionPreference): void;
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

  useLayoutEffect(() => {
    if (position.kind === "custom" && position.anchor === "bottom-left") return;
    if (overlayRef.current)
      onInitialPosition(bottomLeft(overlayRef.current.getBoundingClientRect()));
  }, [position, onInitialPosition]);

  const bodyRef = useRef<HTMLDivElement>(null);
  const followEnd = useRef(true);
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (body && followEnd.current && body.querySelector("[data-preferred-action]:last-child"))
      body.scrollTop = body.scrollHeight;
  }, [children, position]);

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
      onPosition(bottomLeft(rect));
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
        <div
          ref={bodyRef}
          className="actionPanelFloatingBody"
          onScroll={({ currentTarget: body }) => {
            followEnd.current = body.scrollHeight - body.scrollTop - body.clientHeight < 1;
          }}
        >
          {children}
        </div>
      </section>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(overlay, document.body);
}
