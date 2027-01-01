import { useLayoutEffect, type RefObject } from "react";

// The header, group labels and any service counters use real layout space.
// Each group starts a new row, but all cards share one width.
export function useDiscardLayout(
  dialog: RefObject<HTMLDialogElement | null>,
  open: boolean,
  count: number,
) {
  useLayoutEffect(() => {
    const panel = dialog.current;
    const content = panel?.querySelector("section");
    if (!open || !panel || !content || !count) return;
    const fit = () => {
      const groups = Array.from(
        content.querySelectorAll<HTMLElement>(".discardCards"),
      );
      const first = groups[0];
      if (!first || !first.clientWidth) return;
      const style = getComputedStyle(first);
      const gap = parseFloat(style.columnGap);
      const width =
        first.getBoundingClientRect().width -
        2 * parseFloat(style.paddingInlineStart);
      const sizes = groups.map((group) => group.childElementCount);
      const overhead =
        content.getBoundingClientRect().height -
        groups.reduce(
          (sum, group) => sum + group.getBoundingClientRect().height,
          0,
        ) +
        groups.length * 2 * parseFloat(style.paddingBlockStart);
      const height =
        parseFloat(getComputedStyle(panel).maxHeight) - overhead - 2;
      // Preserve a readable minimum and scroll vertically for large piles.
      let best = 144;
      for (let columns = 1; columns <= Math.max(...sizes); columns++) {
        const across = (width + gap) / columns - gap;
        if (across <= best) break;
        const rows = sizes.reduce(
          (sum, size) => sum + Math.ceil(size / columns),
          0,
        );
        const down = (((height - (rows - groups.length) * gap) / rows) * 5) / 7;
        best = Math.max(best, Math.min(across, down));
      }
      panel.style.setProperty("--discard-card-width", Math.floor(best) + "px");
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(content);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [dialog, open, count]);
}
