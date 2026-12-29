import {
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type PurgeableRunnerVirusCounterType,
  type ResolvedGameEffect,
  type ServerId,
  bindChoiceSource,
} from "@netgrid/shared";
import {
  CARD_IMPLEMENTATIONS,
  cardImplementationForDefinitionId,
} from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { nextRandom } from "../state/draw-random";

// The counters outlive the installed programs. Keep the existing HQ-before-R&D order.
const lookSources = CARD_IMPLEMENTATIONS.flatMap(
  ({ virusCounter, cardDefinitionId }) => {
    const kind = virusCounter?.startOfRunnerTurn?.kind;
    if (
      virusCounter?.addOnSuccessfulRun?.counterScope.kind !== "shared_corp_pool"
    )
      return [];
    if (kind === "random_reveal_hq_cards_per_two_counters")
      return [{ id: cardDefinitionId, order: 0 }];
    if (kind === "private_look_top_rd_at_threshold")
      return [{ id: cardDefinitionId, order: 1 }];
    return [];
  },
)
  .sort((a, b) => a.order - b.order)
  .map((source) => source.id);

export function dueVirusLook(state: GameState, id: CardDefinitionId) {
  const virus = cardImplementationForDefinitionId(id)?.virusCounter;
  const start = virus?.startOfRunnerTurn;
  if (
    !start ||
    virus?.addOnSuccessfulRun?.counterScope.kind !== "shared_corp_pool"
  )
    return;
  const counters =
    state.purgeableRunnerVirusCounters?.corp?.[
      virus.counterKind as PurgeableRunnerVirusCounterType
    ] ?? 0;
  if (start.kind === "random_reveal_hq_cards_per_two_counters") {
    const count = Math.min(
      state.corp.hq.length,
      Math.floor(counters / start.perCounters) * start.countPerGroup,
    );
    if (count > 0) return { zone: "hq" as const, count };
  }
  if (
    start.kind === "private_look_top_rd_at_threshold" &&
    counters >= start.threshold &&
    state.corp.rd.length
  )
    return { zone: "rd" as const, count: 1 };
}

export function startVirusCounterRunnerPrivateLookAtStart(
  state: GameState,
  effects?: ResolvedGameEffect[],
): boolean {
  const due = lookSources.filter((id) => dueVirusLook(state, id));
  return resumeVirusLooks(state, due, effects);
}

export function resumeVirusLooks(
  state: GameState,
  sources: CardDefinitionId[],
  effects?: ResolvedGameEffect[],
): boolean {
  for (const [index, sourceDefinitionId] of sources.entries()) {
    const look = dueVirusLook(state, sourceDefinitionId);
    if (!look) continue;
    const cards =
      look.zone === "hq"
        ? randomCorpHqCardsWithoutReplacement(state, look.count, [
            55,
            state.stateVersion,
          ])
        : state.corp.rd.slice(0, look.count);
    startRunnerPrivateLookAtSpecificCorpCards(
      state,
      sourceDefinitionId,
      look.zone,
      cards,
      look.zone === "hq"
        ? "Zufällige HQ-Karten ansehen."
        : "Oberste F&E-Karte ansehen.",
      sources.slice(index + 1),
    );
    effects?.push({
      effectId: `runner.start.private_look.${sourceDefinitionId}`,
      kind: "private_look_started",
      side: "runner",
      visibility: "public",
      reason: "start_of_turn",
      sourceDefinitionId,
      serverId: look.zone,
      amount: look.count,
    });
    return true;
  }
  return false;
}

export function randomCorpHqCardsWithoutReplacement(
  state: GameState,
  count: number,
  purpose: readonly [55, stateVersion: number],
): CardInstanceId[] {
  const pool = state.corp.hq.slice();
  const selected: CardInstanceId[] = [];
  const limit = Math.min(Math.max(0, Math.floor(count)), pool.length);
  for (let index = 0; index < limit; index += 1) {
    const value = nextRandom(state, [...purpose, index]);
    const selectedIndex = Math.floor(value * pool.length);
    const [cardId] = pool.splice(selectedIndex, 1);
    if (cardId) selected.push(cardId);
  }
  return selected;
}

export function startRunnerPrivateLookAtSpecificCorpCards(
  state: GameState,
  sourceDefinitionId: CardDefinitionId,
  zone: Extract<ServerId, "rd" | "hq">,
  cardIds: CardInstanceId[],
  prompt: string,
  remainingVirusLookSources: CardDefinitionId[] = [],
): boolean {
  if (state.pendingChoice) throw new Error("Es ist bereits eine Choice offen.");
  if (!cardIds.length) return false;
  for (const id of cardIds) {
    const card = state.cardInstances[id];
    if (card?.owner !== "corp" || card.zone.zone !== zone)
      throw Error("virus_look_card_zone_invalid");
  }
  state.pendingChoice = {
    choiceId: `p3_49_virus_private_look_${zone}_${state.stateVersion + 1}`,
    side: "runner",
    runnerPrivateLookOrigin: {
      kind: "definition",
      sourceDefinitionId,
      ...(remainingVirusLookSources.length
        ? { remainingVirusLookSources }
        : {}),
      openedAtStateVersion: state.stateVersion + 1,
    },
    source: bindChoiceSource("p3_33.private_look", {
      reason: "ability",
      originId: String(sourceDefinitionId),
      zone,
      stateVersion: state.stateVersion + 1,
    }),
    prompt,
    kind: "select_cards",
    options: [
      ...cardIds.map((cardId) => ({
        id: `card_${cardId}`,
        label: definitionFor(state, cardId).title,
        publicLabel: "Verdeckte Korp-Karte",
        value: cardId,
        selectable: false,
      })),
      { id: "done", label: "Fertig", publicLabel: "Fertig", value: "done" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  return true;
}
