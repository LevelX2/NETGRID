"use client";

import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

import { observeMatchViewport } from "../app-shell/ActiveMatchChrome";

/** Shows the accessible name of hovered or focused `data-deck-help` elements. */
export function DeckHelpTooltipArea({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const tooltip = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const tip = tooltip.current;
    if (!tip || !anchor || !anchor.isConnected) return;
    // Read the accessible name after React has committed the current locale.
    tip.textContent = anchor.getAttribute("aria-label");
    tip.showPopover();
    const update = () => {
      const box = anchor.getBoundingClientRect();
      const gap = 8;
      const left = box.left + (box.width - tip.offsetWidth) / 2;
      const top =
        box.bottom + gap + tip.offsetHeight <= window.innerHeight
          ? box.bottom + gap
          : box.top - tip.offsetHeight - gap;
      tip.style.left = `${Math.max(gap, Math.min(left, window.innerWidth - tip.offsetWidth - gap))}px`;
      tip.style.top = `${Math.max(gap, top)}px`;
    };
    const stop = observeMatchViewport(update);
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAnchor(null);
    };
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("keydown", dismiss);
      stop();
      if (tip.matches(":popover-open")) tip.hidePopover();
    };
  }, [anchor, children]);

  return (
    <div
      className={className}
      onPointerOver={(event) => {
        if (event.pointerType === "mouse")
          setAnchor(
            event.target instanceof Element
              ? event.target.closest<HTMLElement>("[data-deck-help]")
              : null,
          );
      }}
      onPointerLeave={() => setAnchor(null)}
      onFocus={(event) => {
        if (
          event.target instanceof HTMLElement &&
          event.target.matches("[data-deck-help]:focus-visible")
        )
          setAnchor(event.target);
      }}
      onBlur={() => setAnchor(null)}
      onClickCapture={() => setAnchor(null)}
    >
      {children}
      {anchor && (
        <span
          ref={tooltip}
          role="tooltip"
          className="deckHelpTooltip"
          popover="manual"
        />
      )}
    </div>
  );
}
