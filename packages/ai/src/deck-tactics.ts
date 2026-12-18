import type { AiDecisionInput } from "@netgrid/shared";
import { computeStandardDeckGuideSourceHash } from "@netgrid/decks";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDeckStrategyDeckSnapshot } from "./deck-strategy-snapshot";
import type { AiDecisionInputWithDeckCapabilities } from "./runtime/ai-decision-input-types";
import { decisionDerivedValue } from "./decision-derived-cache";

type Tactic =
  | "archive_recovery"
  | "workshop_reinstallation"
  | "ice_reserve"
  | "access_traps";
const reviewed: Readonly<
  Record<string, { version: string; hash: string; tactic: Tactic }>
> = {
  standard_runner_umweg_uebers_archiv: {
    version: "1.2.0",
    hash: "standard-deck:a2f0a8c4",
    tactic: "archive_recovery",
  },
  standard_runner_restwert_express: {
    version: "1.2.0",
    hash: "standard-deck:460cc17a",
    tactic: "workshop_reinstallation",
  },
  standard_corp_noch_eine_tuer: {
    version: "1.2.0",
    hash: "standard-deck:0b53e701",
    tactic: "ice_reserve",
  },
  standard_corp_zoll_oder_zunder: {
    version: "1.2.0",
    hash: "standard-deck:32edbd7d",
    tactic: "access_traps",
  },
};

export function installationRun(definitionId: number) {
  return (
    planningCardByDefinitionId(definitionId)?.engine.abilities?.some(
      (a) =>
        a.kind === "on_play" &&
        a.condition?.kind ===
          "runner_installed_program_or_hardware_this_turn" &&
        a.effects.some(
          (e) => e.kind === "make_run" && (e.accessCount ?? 1) > 1,
        ),
    ) === true
  );
}

/** A guide fingerprint binds a preference. Its material and payoffs still
 * come from the current mechanical catalogue. No live route is inferred here. */
export function buildDeckTactics(deck: AiDeckStrategyDeckSnapshot) {
  const id = deck.sourceDeckId,
    meta = deck.publicMetadata;
  if (!id || !meta || meta.side !== deck.side || !Object.hasOwn(reviewed, id))
    return;
  const review = reviewed[id]!;
  if (
    computeStandardDeckGuideSourceHash({
      standardDeckId: id,
      version: review.version,
      side: deck.side,
      identityCardId: meta.identityCardId,
      name: meta.deckName,
      cards: deck.cards,
    }) !== review.hash
  )
    return;
  let sources = 0,
    material = 0,
    payoffs = 0;
  for (const { cardId, quantity: n } of deck.cards) {
    const card = planningCardByDefinitionId(cardId);
    if (!card || card.side !== deck.side) return;
    const e = card.engine;
    switch (review.tactic) {
      case "archive_recovery":
        if (e.runnerProgramReserve?.server === "archives") sources += n;
        if (card.cardType === "program" && !e.runnerProgramReserve)
          material += n;
        if (
          e.abilities?.some(
            (a) =>
              a.kind === "activated" &&
              a.condition?.kind === "current_run_server" &&
              a.condition.server === "archives" &&
              a.effects.some(
                (f) => f.kind === "private_look" && f.zone === "hq",
              ),
          )
        )
          payoffs += n;
        break;
      case "workshop_reinstallation":
        if (
          e.runnerReserveTrade?.fromZone === "heap" &&
          e.runnerReserveTrade.target.includes("hardware")
        )
          sources += n;
        if (card.cardType === "hardware") material += n;
        // A grip install can use the same hardware pool, but the workshop's
        // own installation never satisfies that event's separate hand cost.
        if (
          e.runnerEventLongtail?.kind === "install_grip_then_central_run" &&
          e.runnerEventLongtail.allowedTypes.includes("hardware") &&
          e.runnerEventLongtail.additionalAccesses > 0
        )
          payoffs += n;
        break;
      case "ice_reserve":
        if (e.corpIceReserve?.preparation === "on_score") payoffs += n;
        else if (e.corpIceReserve) sources += n;
        if (card.cardType === "ice") material += n;
        break;
      case "access_traps":
        if (e.accessEffects?.some((f) => f.sourceZones.includes("installed")))
          sources += n;
        if (
          e.abilities?.some((a) =>
            a.effects.some(
              (f) =>
                f.kind === "trace" &&
                f.onSuccess.some((s) => s.kind === "add_tags"),
            ),
          )
        )
          material += n;
        if (
          e.abilities?.some(
            (a) =>
              a.kind === "on_play" &&
              a.condition?.kind === "runner_is_tagged" &&
              a.effects.some((f) => f.kind === "damage"),
          )
        )
          payoffs += n;
        break;
    }
  }
  if (sources && material && payoffs)
    return {
      source: "curated" as const,
      tactic: review.tactic,
      sources,
      material,
      payoffs,
    };
}
export function deckTactic(input: AiDecisionInput) {
  const deck = (input as AiDecisionInputWithDeckCapabilities).ownDeckSnapshot;
  if (deck?.side !== input.side) return;
  return decisionDerivedValue(input, buildDeckTactics, () =>
    buildDeckTactics(deck),
  )?.tactic;
}
