"use client";

import { useLayoutEffect, type RefObject } from "react";

/** Place a portalled preview inside its trigger's visible window. */
export function useCardTooltipPlacement(
  triggerRef: RefObject<HTMLElement | null>,
  tooltipRef: RefObject<HTMLElement | null>,
  showTooltip: boolean,
  tooltipScale: number,
  imageUrl: string | undefined,
) {
  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const tooltip = tooltipRef.current;
    const view = trigger?.ownerDocument.defaultView;
    if (!showTooltip || !trigger || !tooltip || !view) return;

    const viewport = view.visualViewport;
    const updateTooltipPlacement = (event?: Event) => {
      if (event?.target === tooltip && event.type === "scroll") return;
      const margin = 16;
      const gap = 8;
      const left = (viewport?.offsetLeft ?? 0) + margin;
      const top = (viewport?.offsetTop ?? 0) + margin;
      const maxWidth = Math.max(
        1,
        (viewport?.width ?? view.innerWidth) - 2 * margin,
      );
      const maxHeight = Math.max(
        1,
        (viewport?.height ?? view.innerHeight) - 2 * margin,
      );
      const right = left + maxWidth;
      const bottom = top + maxHeight;
      const tooltipMaxWidth = Math.min(
        Math.round((imageUrl ? 220 : 300) * tooltipScale),
        maxWidth,
      );
      Object.assign(tooltip.style, {
        ...(imageUrl
          ? { width: `${tooltipMaxWidth}px` }
          : { width: "max-content" }),
        maxWidth: `${tooltipMaxWidth}px`,
        maxHeight: imageUrl ? "none" : `${maxHeight}px`,
      });

      // The card scales proportionally. Rarity and pool notes may wrap as
      // the preview narrows, so account for their rendered height as well.
      const image =
        imageUrl &&
        tooltip.querySelector<HTMLImageElement>(
          ".cardTooltipImage, .chronicleCardImage",
        );
      if (image && image.naturalHeight) {
        const ratio = image.naturalWidth / image.naturalHeight;
        let width = tooltipMaxWidth;
        while (width > 1) {
          const excess = tooltip.getBoundingClientRect().height - maxHeight;
          if (excess <= 0 || excess >= image.getBoundingClientRect().height)
            break;
          width = Math.max(1, width - Math.ceil(excess * ratio));
          tooltip.style.width = `${width}px`;
        }
      }
      if (imageUrl) tooltip.style.maxHeight = `${maxHeight}px`;

      const anchor = trigger.getBoundingClientRect();
      const { width, height } = tooltip.getBoundingClientRect();
      const besideLeft = anchor.left - gap - width;
      const besideRight = anchor.right + gap;
      let x = anchor.left;
      let y = anchor.bottom + gap;
      if (y + height > bottom) {
        if (anchor.top - gap - height >= top) {
          y = anchor.top - gap - height;
        } else if (besideLeft >= left || besideRight + width <= right) {
          x = besideLeft >= left ? besideLeft : besideRight;
          y = (anchor.top + anchor.bottom - height) / 2;
        } else if (anchor.top - top > bottom - anchor.bottom) {
          y = anchor.top - gap - height;
        }
      }
      tooltip.style.left = `${Math.max(left, Math.min(x, right - width))}px`;
      tooltip.style.top = `${Math.max(top, Math.min(y, bottom - height))}px`;
    };

    updateTooltipPlacement();
    const observer = new view.ResizeObserver(() => updateTooltipPlacement());
    observer.observe(tooltip);
    tooltip.addEventListener("load", updateTooltipPlacement, true);
    view.addEventListener("resize", updateTooltipPlacement);
    view.addEventListener("scroll", updateTooltipPlacement, true);
    viewport?.addEventListener("resize", updateTooltipPlacement);
    viewport?.addEventListener("scroll", updateTooltipPlacement);
    return () => {
      observer.disconnect();
      tooltip.removeEventListener("load", updateTooltipPlacement, true);
      view.removeEventListener("resize", updateTooltipPlacement);
      view.removeEventListener("scroll", updateTooltipPlacement, true);
      viewport?.removeEventListener("resize", updateTooltipPlacement);
      viewport?.removeEventListener("scroll", updateTooltipPlacement);
    };
  }, [triggerRef, tooltipRef, showTooltip, tooltipScale, imageUrl]);
}
