"use client";

import { useLayoutEffect, useState } from "react";

export function useObservedElementHeight<T extends HTMLElement>(
  resetKey: string,
) {
  // Authentication may finish after the first render, and switching shells
  // can replace the node without changing the current match.
  const [element, elementRef] = useState<T | null>(null);
  const [heightPx, setHeightPx] = useState(0);

  useLayoutEffect(() => {
    if (!element) {
      setHeightPx(0);
      return;
    }
    const updateHeight = () =>
      setHeightPx(Math.ceil(element.getBoundingClientRect().height));
    updateHeight();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateHeight);
      return () => window.removeEventListener("resize", updateHeight);
    }
    const observer = new ResizeObserver(updateHeight);
    observer.observe(element);
    window.addEventListener("resize", updateHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateHeight);
    };
  }, [element, resetKey]);

  return { elementRef, heightPx };
}
