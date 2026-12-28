import { listPublicCardViews } from "../../packages/cards/src/server/index";
import type { PublicGameEvent } from "../../packages/shared/src/index";
import { formatChronicleEvent, shouldSuppressChronicleEventItem, type ChronicleContext, type ChronicleViewer, type ChronicleTranslate } from "../../apps/web/features/chronicle/chronicle";
import type { PublicCardPresentationsById } from "../../apps/web/features/cards/public-card-presentation";

const publicCards: PublicCardPresentationsById = Object.fromEntries(
  listPublicCardViews().map(card => [card.cardDefinitionId, { title: card.localizations?.de?.title ?? card.title }]),
);

/** Prepare explicit presentation inputs for tests of the separate effect renderer. */
export function chroniclePresentationForTest(
  event: PublicGameEvent,
  side: ChronicleViewer = "runner",
  cards: PublicCardPresentationsById | undefined = undefined,
  translate: ChronicleTranslate | undefined = undefined,
  context: Omit<ChronicleContext, "side"> & { eventItemSuppressed?: boolean; nextEvent?: PublicGameEvent } = {},
) {
  const item = formatChronicleEvent(event, side, {
    ...context, cardPresentationsById: cards ?? publicCards, ...(translate ? { translate } : {}),
  });
  const suppressed = shouldSuppressChronicleEventItem(event, undefined, item.hasProjectedOutcome);
  return { event, side, cards, translate, item, context: {
    ...context,
    eventItemSuppressed: context.eventItemSuppressed === undefined ? suppressed : context.eventItemSuppressed,
  } };
}


/** Bind each test input once, including inline event fixtures. */
export function withChroniclePresentationForTest<T>(
  event: PublicGameEvent,
  check: (presentation: ReturnType<typeof chroniclePresentationForTest>) => T,
  side?: ChronicleViewer,
  cards?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
  context?: Parameters<typeof chroniclePresentationForTest>[4],
): T {
  return check(chroniclePresentationForTest(event, side, cards, translate, context));
}
