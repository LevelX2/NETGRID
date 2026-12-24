import type { CardInstanceId, GameState, Side } from "@netgrid/shared";
import { buildMatchPlayerOffer, getPlayerView } from "../index";

/**
 * A position in which two cards have changed places. Nothing else differs:
 * zones, slots, history, counters and the random stream stay as they are.
 *
 * The instance moves together with its definition. Exchanging only the
 * definition would leave every reference unchanged and could not reveal a
 * public value that was derived from the instance.
 */
export function hiddenTwin(
  state: GameState,
  left: CardInstanceId,
  right: CardInstanceId,
): GameState {
  const twin = JSON.parse(
    exchangeReferences(JSON.stringify(state), left, right),
  ) as GameState;
  const cardInstances: GameState["cardInstances"] = {};
  for (const id of Object.keys(state.cardInstances))
    cardInstances[id] = twin.cardInstances[id]!;
  for (const id of [left, right])
    cardInstances[id]!.definitionId = state.cardInstances[id]!.definitionId;
  return { ...twin, cardInstances };
}

/** The corresponding reference in a twin, for example inside an action ID. */
export function exchangeReferences(
  text: string,
  left: CardInstanceId,
  right: CardInstanceId,
): string {
  const reference = new RegExp(
    `(?<![A-Za-z0-9_])(?:${left}|${right})(?![A-Za-z0-9_])`,
    "g",
  );
  return text.replace(reference, (id) => (id === left ? right : left));
}

/** Everything the Engine hands to one player: view, chronicle, offers and the
 * numbered transport form, including all metadata. */
export function playerOutput(state: GameState, side: Side) {
  const view = getPlayerView(state, side, {
    ...(side === "runner" ? { includeRunnerRootObservations: true } : {}),
  });
  return JSON.parse(
    JSON.stringify({ view, offer: buildMatchPlayerOffer(view) }),
  ) as { view: typeof view; offer: ReturnType<typeof buildMatchPlayerOffer> };
}
