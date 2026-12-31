import { useCallback } from "react";
import {
  affectsRowLayout,
  cardRowLines,
  useFittedRows,
  useScaleBounds,
} from "./card-row-fit";
import { CARD_SCALE_PERCENT_STEP as STEP } from "../settings/settings-model";

// From most to least readable. A step is the visible part of an overlapped
// card. The last two stages crop the cards to their heads or to a name plate.
export const RIG_STAGES = [
  { name: "full", step: 1 },
  { name: "stagger", step: 0.72 },
  { name: "stagger", step: 0.5 },
  { name: "heads", step: 1 },
  { name: "chips", step: 1 },
] as const;
export type RigStage = (typeof RIG_STAGES)[number];

// Below this size a further stage reads better than an even smaller card.
export const RIG_READABLE_PERCENT = 65;

// Take the largest scale of the first stage that fits. Name plates have a
// fixed size, so they may exceed the budget and let the page scroll.
export function chooseRigLayout(
  min: number,
  max: number,
  fits: (stage: RigStage, percent: number) => boolean,
): { stage: RigStage; percent: number } {
  const low = Math.min(max, Math.max(min, RIG_READABLE_PERCENT));
  for (const stage of RIG_STAGES) {
    if (stage.name === "chips") break;
    if (!fits(stage, low)) continue;
    let left = low;
    let right = max;
    while (left < right) {
      const mid = Math.min(
        right,
        left + Math.ceil((right - left) / (2 * STEP)) * STEP,
      );
      if (fits(stage, mid)) left = mid;
      else right = Math.max(left, mid - STEP);
    }
    return { stage, percent: left };
  }
  return { stage: RIG_STAGES[RIG_STAGES.length - 1]!, percent: low };
}

const BAY_CHROME_PX = 48;
// Share of the window height the Rig may take before it saves space. Phones
// scroll through the board, so readable cards matter more there.
const HEIGHT_SHARE = { own: 0.4, opponent: 0.3, phone: 0.8 } as const;

function overflows(track: HTMLElement) {
  if (!Number.isFinite(cardRowLines(track))) return true;
  return [...track.querySelectorAll<HTMLElement>(".rigGroupCards")].some(
    (row) => !Number.isFinite(cardRowLines(row)),
  );
}

export function useFittedRig(deck: boolean, viewer: "own" | "opponent") {
  const { min, max } = useScaleBounds("rigPercent");
  const fitRows = useFittedRows("rig");
  const fitDeck = useCallback(
    (track: HTMLElement | null) => {
      if (!track) return;
      const container =
        track.closest<HTMLElement>(".boardPanel") ?? track.parentElement!;
      track.dataset.adaptive = "rig";
      const apply = (stage: RigStage, percent: number) => {
        track.dataset.rigStage = stage.name;
        track.style.setProperty("--fitted-rig-scale", String(percent / 100));
        track.style.setProperty("--rig-step", String(stage.step));
      };
      const adjust = () => {
        // Trial sizes force synchronous layout. Keep the current space so the
        // browser can't clamp the page scroll meanwhile.
        const deckElement = track.closest<HTMLElement>(".cyberdeck") ?? track;
        const minHeight = deckElement.style.minHeight;
        const available = container.clientWidth;
        const share = matchMedia("(max-width: 600px)").matches
          ? HEIGHT_SHARE.phone
          : HEIGHT_SHARE[viewer];
        deckElement.style.minHeight =
          deckElement.getBoundingClientRect().height + "px";
        delete track.dataset.oneLine;
        try {
          const { stage, percent } = chooseRigLayout(
            min,
            max,
            (stage, percent) => {
              apply(stage, percent);
              // One row of cards always fits, whatever size is configured.
              const budget = Math.max(
                share * window.innerHeight,
                (151 * percent) / 100 + BAY_CHROME_PX,
              );
              return (
                available > 0 &&
                !overflows(track) &&
                track.getBoundingClientRect().height <= budget
              );
            },
          );
          apply(stage, percent);
          // Side by side, the programs sit in the middle of the deck.
          if (cardRowLines(track) === 1) track.dataset.oneLine = "";
        } finally {
          deckElement.style.minHeight = minHeight;
        }
      };
      adjust();
      let width = container.clientWidth;
      let height = window.innerHeight;
      const update = () => {
        // Collapsing browser bars on phones must not resize the Rig.
        if (
          width === container.clientWidth &&
          Math.abs(height - window.innerHeight) < 90
        )
          return;
        width = container.clientWidth;
        height = window.innerHeight;
        adjust();
      };
      const resize = new ResizeObserver(update);
      resize.observe(container);
      window.addEventListener("resize", update);
      const cards = new MutationObserver((changes) => {
        if (changes.some(affectsRowLayout)) adjust();
      });
      cards.observe(track, { childList: true, subtree: true });
      return () => {
        resize.disconnect();
        window.removeEventListener("resize", update);
        cards.disconnect();
        delete track.dataset.adaptive;
        delete track.dataset.rigStage;
        delete track.dataset.oneLine;
        track.style.removeProperty("--fitted-rig-scale");
        track.style.removeProperty("--rig-step");
      };
    },
    [min, max, viewer],
  );
  return deck ? fitDeck : fitRows;
}
