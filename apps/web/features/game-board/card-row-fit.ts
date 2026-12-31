import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { isCardActionSurfaceTarget } from "../../app/card-action-menu-ui";
import {
  HAND_CARD_MINIMUM_VISIBLE_STEP_PX,
  HAND_CARD_ROW_GAP_PX,
  handCardRowPreferredWidth,
  handCardRowLayout,
} from "./hand-card-layout";
import { useCardScaleSettings } from "../cards/card-display-settings";
import {
  CARD_SCALE_PERCENT_STEP as STEP,
  type ScalableZone,
} from "../settings/settings-model";

// Increasing the width can only reduce the capacity of an ordered row.
// Compare every candidate with the row budget at the lower bound.
export function largestFittingPercent(
  low: number,
  high: number,
  rows: (percent: number) => number,
) {
  if (low === high) return high;
  const budget = rows(low);
  if (!Number.isFinite(budget)) return low;
  let left = low;
  let right = high;
  while (left < right) {
    const mid = left + Math.ceil((right - left) / (2 * STEP)) * STEP;
    if (rows(mid) <= budget) left = mid;
    else right = mid - STEP;
  }
  return left;
}

export function useScaleBounds(zone: ScalableZone) {
  const settings = useCardScaleSettings();
  const max = settings[zone];
  const min = settings.minimums?.[zone] ?? max;
  return { min, max, adaptive: min < max };
}

export function useZoneCardStyle(fixed?: CSSProperties) {
  const { max, adaptive } = useScaleBounds("zonePercent");
  return useMemo(() => {
    if (!adaptive && fixed) return fixed;
    return {
      ...fixed,
      "--zone-card-scale": adaptive
        ? `var(--fitted-zone-scale, ${max / 100})`
        : String(max / 100),
    } as CSSProperties;
  }, [fixed, adaptive, max]);
}

export function cardRowCount(
  available: number,
  width: number,
  gap: number,
  count: number,
) {
  if (!count) return 0;
  const capacity = Math.floor((available + gap) / (width + gap));
  return capacity > 0 ? Math.ceil(count / capacity) : Infinity;
}

// Flex groups can contain nested hosts, labels and differently sized piles.
// Read the actual line breaks instead of assuming every child is a card.
export function cardRowLines(row: HTMLElement) {
  const reverse = getComputedStyle(row).flexWrap === "wrap-reverse";
  const bounds = row.getBoundingClientRect();
  const rig = row.classList.contains("rigGroupCards");
  const edges = new Set<number>();
  for (const child of row.children) {
    const rect = child.getBoundingClientRect();
    if (!rect.width) continue;
    // A drag and its reorder animation translate the cards in pixels. Measure
    // their layout slots so the Rig keeps its scale under the player’s finger.
    if (rig) {
      const translate = getComputedStyle(child).translate;
      if (translate !== "none") {
        const [dx, dy = 0] = translate.split(" ").map(parseFloat);
        rect.x -= dx!;
        rect.y -= dy;
      }
    }
    // Measure slots, not scrollWidth. An instance marker or action badge
    // can extend beyond its card without taking any space in the row.
    if (
      bounds.width &&
      (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)
    )
      return Infinity;
    edges.add(Math.round(reverse ? rect.bottom : rect.top));
  }
  return edges.size;
}

// Fort columns form one line, left-aligned on overflow. Measure the forts
// themselves, since scrollWidth also includes protruding marker tooltips.
export function fortColumnsOverflow(row: Element) {
  const last = row.lastElementChild;
  return (
    last !== null &&
    last.getBoundingClientRect().right > row.getBoundingClientRect().right + 1
  );
}

// Same condition as the two-fort columns in fort-columns.css. Phones scroll
// through the forts anyway, so fit the cards to half the width instead of
// shrinking them until every fort would be visible at once.
const PHONE_FORTS = "(max-width: 600px) and (orientation: portrait)";

function fortsExceedHalf(row: Element) {
  const fort = row.firstElementChild;
  return (
    fort !== null &&
    fort.getBoundingClientRect().width >
      row.parentElement!.getBoundingClientRect().width / 2
  );
}

function cost(row: HTMLElement, inner: string) {
  let total = cardRowLines(row);
  for (const group of row.querySelectorAll<HTMLElement>(inner)) {
    total += Math.max(0, cardRowLines(group) - 1);
  }
  return total;
}

type Region = "board" | "rig" | "zone";

export function useFittedHandStyle(
  ref: RefObject<HTMLElement | null>,
  style: CSSProperties | undefined,
  count: number,
  mode: "phone" | "fan" | "inline",
  maxRows = 1,
  minimumVisibleStep = HAND_CARD_MINIMUM_VISIBLE_STEP_PX,
) {
  const { min, max, adaptive } = useScaleBounds("handPercent");
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent || !adaptive) return;
    const update = () => {
      const css = getComputedStyle(parent);
      const available =
        mode === "fan"
          ? Math.min(1120, document.documentElement.clientWidth - 24)
          : parent.clientWidth -
            parseFloat(css.paddingLeft) -
            parseFloat(css.paddingRight);
      if (available <= 0) return;
      const widthAt = (percent: number) => Math.round((108 * percent) / 100);
      const selected = largestFittingPercent(min, max, (percent) => {
        const cardWidth = widthAt(percent);
        const cardGap = HAND_CARD_ROW_GAP_PX;
        if (mode === "phone")
          return cardWidth * count + cardGap * (count - 1) + 12 <= available
            ? 1
            : Infinity;
        if (maxRows > 1)
          return handCardRowLayout({
            availableWidth: available,
            cardWidth,
            cardGap,
            count,
            maxRows,
            minimumVisibleStep,
          }).rowCount;
        const padding = mode === "fan" ? 24 + 0.3 * cardWidth : 0;
        return handCardRowPreferredWidth({ cardWidth, cardGap, count }) +
          padding <=
          available
          ? 1
          : Infinity;
      });
      setWidth(widthAt(selected));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(mode === "fan" ? document.documentElement : parent);
    return () => observer.disconnect();
  }, [ref, count, mode, maxRows, minimumVisibleStep, min, max, adaptive]);
  return useMemo(
    () =>
      adaptive && width
        ? ({ ...style, "--cards-min-width": width + "px" } as CSSProperties)
        : style,
    [adaptive, width, style],
  );
}

// A card's markers, choices and menus share its slot. A group of cards
// (e.g. ICE reserves) can itself be a slot, so only skip individual cards.
export function affectsRowLayout(change: MutationRecord) {
  if (
    change.target instanceof Element &&
    change.target.closest(".cardSlot:has(> .card)")
  )
    return false;
  if (isCardActionSurfaceTarget(change.target)) return false;
  return [...change.addedNodes, ...change.removedNodes].some(
    (node) => !isCardActionSurfaceTarget(node),
  );
}

export function useFittedRows(region: Region) {
  const { min, max } = useScaleBounds(`${region}Percent`);
  const { min: archiveMin, max: archiveMax } = useScaleBounds("archivePercent");
  return useCallback(
    (root: HTMLElement | null) => {
      const forts = region === "board";
      if (!root || (min === max && (!forts || archiveMin === archiveMax)))
        return;
      const container = root.closest(".boardPanel") ?? root.parentElement!;
      root.dataset.adaptive = region;
      const variable = `--fitted-${region}-scale`;
      const phone = matchMedia(PHONE_FORTS);
      const fitRows = () => {
        const rows = forts
          ? root.querySelectorAll<HTMLElement>(".serverRow")
          : [root];
        for (const row of rows) {
          const archive =
            forts && row.querySelector('[data-server-id="archives"]');
          const apply = (size: number, archiveSize: number) => {
            row.style.setProperty(variable, String(size / 100));
            if (archive)
              row.style.setProperty(
                "--fitted-archive-scale",
                String(archiveSize / 100),
              );
          };
          const measure = () => {
            if (forts && row.classList.contains("columns"))
              return (
                phone.matches ? fortsExceedHalf(row) : fortColumnsOverflow(row)
              )
                ? Infinity
                : 1;
            return cost(
              row,
              forts
                ? ".pairedServerLanes, .rootLane, .iceLane, .archivesOverlapRow"
                : region === "rig"
                  ? ".rigGroupCards"
                  : ".runnerHeapOverlapRow, .runnerOpponentGripPreview",
            );
          };
          // Enlarge the Forts and Archives together before using any space
          // left when one of the two reaches its maximum.
          const span = Math.max(
            max - min,
            archive ? archiveMax - archiveMin : 0,
          );
          const delta = largestFittingPercent(0, span, (step) => {
            apply(
              Math.min(max, min + step),
              Math.min(archiveMax, archiveMin + step),
            );
            return measure();
          });
          const size = Math.min(max, min + delta);
          const archiveSize = Math.min(archiveMax, archiveMin + delta);
          apply(size, archiveSize);
        }
      };
      const adjust = () => {
        // Trial sizes force synchronous layout. Keep the current space until
        // the final scale is applied so the browser can't clamp page scroll.
        const minHeight = root.style.minHeight;
        root.style.minHeight = root.getBoundingClientRect().height + "px";
        try {
          fitRows();
        } finally {
          root.style.minHeight = minHeight;
        }
      };
      adjust();
      let width = container.clientWidth;
      const resize = new ResizeObserver(() => {
        if (width === container.clientWidth) return;
        width = container.clientWidth;
        adjust();
      });
      resize.observe(container);
      const cards = new MutationObserver((changes) => {
        if (changes.some(affectsRowLayout)) adjust();
      });
      cards.observe(root, { childList: true, subtree: true });
      return () => {
        resize.disconnect();
        cards.disconnect();
        delete root.dataset.adaptive;
        for (const row of forts
          ? root.querySelectorAll<HTMLElement>(".serverRow")
          : [root]) {
          row.style.removeProperty(variable);
          if (forts) row.style.removeProperty("--fitted-archive-scale");
        }
      };
    },
    [region, min, max, archiveMin, archiveMax],
  );
}
