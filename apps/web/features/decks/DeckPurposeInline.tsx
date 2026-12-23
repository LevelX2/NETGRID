"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Reserve no horizontal or vertical space for the optional purpose label.
 * Show it only when the unchanged name occupies one line with room to spare. */
export function DeckPurposeInline({
  text,
  purpose,
}: {
  text: string;
  purpose?: string | undefined;
}) {
  const name = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const cell = useRef<HTMLSpanElement>(null);
  const [fits, setFits] = useState(false);

  useLayoutEffect(() => {
    const n = name.current,
      l = label.current,
      c = cell.current;
    if (!n || !l || !c || !purpose) {
      setFits(false);
      return;
    }
    let disposed = false;
    const update = () => {
      if (disposed) return;
      const lines = n.getClientRects();
      const bounds = l.getBoundingClientRect();
      setFits(
        lines.length === 1 &&
          bounds.width > 0 &&
          lines[0]!.right + 8 <= bounds.left &&
          bounds.left >= c.getBoundingClientRect().left,
      );
    };
    update();
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(update);
    observer?.observe(c);
    void document.fonts?.ready.then(update);
    return () => {
      disposed = true;
      observer?.disconnect();
    };
  }, [text, purpose]);

  return (
    <span ref={cell} className="deckPurposeSpace">
      <span ref={name}>{text}</span>
      {purpose ? (
        <span
          ref={label}
          aria-hidden="true"
          className="deckPurposeInline"
          data-fits={fits}
        >
          {purpose}
        </span>
      ) : null}
    </span>
  );
}
