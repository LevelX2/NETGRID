import type {
  GameState,
  LegalAction,
  CorpAdvancementSacrificeQuote,
  CorpAdvancementSacrificeStep,
  CardInstanceId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import {
  effectiveAgendaDifficulty,
  serverDifficultyIncreaseFromRunCounters,
} from "../../ability-engine/effective-values";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";

type Projection = (
  state: GameState,
  action: LegalAction,
  choices?: string[],
) => GameState;
const installed = (s: GameState) =>
  s.corp.servers.flatMap((f) => [...f.root, ...f.ice]);
const difficulty = (s: GameState, id: CardInstanceId) =>
  effectiveAgendaDifficulty(
    { definitionFor, serverDifficultyIncreaseFromRunCounters },
    s,
    id,
  );

/** Exact conditional transitions, never a strategy recommendation. Every branch
 * uses native installation/rez, payment, lifecycle and marker-choice owners.
 * Later offers are rederived after each transition; a first-state quote is not
 * reused as proof of the rest of the sequence. */
export function quoteCorpAdvancementSacrifice(
  state: GameState,
  action: LegalAction,
  project: Projection,
  offers: (state: GameState) => LegalAction[],
): CorpAdvancementSacrificeQuote | undefined {
  if (
    action.side !== "corp" ||
    !["install_card", "rez_card", "activated_card_ability"].includes(
      action.type,
    ) ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.run ||
    state.pendingChoice
  )
    return;
  const source = state.cardInstances[action.source];
  const abilities =
    source && cardImplementationForDefinitionId(source.definitionId)?.abilities;
  if (
    !abilities?.some(
      (a) =>
        a.kind === "activated" &&
        a.costs.some((c) => c.kind === "trash_installed_card"),
    )
  )
    return;
  const result: CorpAdvancementSacrificeQuote = {
    schemaVersion: "corp-advancement-sacrifice-v1",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardId: action.source,
    assumption: "same_turn_after_exact_native_costs_and_target_choices",
    routes: [],
  };
  if (hasUnprovenInstalledRunnerVisibility(state))
    return { ...result, unknownReason: "private_background" };
  const relevant = abilities.filter(
    (a) =>
      a.kind === "activated" &&
      a.costs.some((c) => c.kind === "trash_installed_card"),
  );
  if (
    relevant.some(
      (a) =>
        a.effects.length !== 1 ||
        a.effects[0]?.kind !== "distribute_advancement_counters" ||
        a.effects[0].distribution !== "single_target",
    )
  )
    return { ...result, unknownReason: "interrupted_preparation" };
  const targets = state.corp.servers.flatMap((server) =>
    server.root
      .filter((id) => definitionFor(state, id).type === "agenda")
      .map((id) => ({ id, serverId: server.id })),
  );
  let interrupted = false;
  for (const target of targets) {
    const initial = state.cardInstances[target.id]!.advancementCounters;
    if (initial >= difficulty(state, target.id)) continue;
    const advance = (
      before: GameState,
      offered: LegalAction,
    ): { after: GameState; step: CorpAdvancementSacrificeStep } | undefined => {
      let after = project(before, offered);
      if (after.pendingChoice) {
        const c = after.pendingChoice;
        if (!c.advancementDistribution) {
          interrupted = true;
          return;
        }
        const amount = c.advancementDistribution.effect.amount;
        const option = c.options.find(
          (o) => o.value === target.id + ":" + amount,
        );
        const choiceAction = offers(after).find(
          (a) => a.type === "resolve_choice",
        );
        if (!option || !choiceAction) return;
        after = project(after, choiceAction, [option.id]);
      }
      if (
        after.pendingChoice ||
        after.winner ||
        after.pendingCorpDraw ||
        after.pendingCorpCreditGainReplacement ||
        after.randomCounter !== before.randomCounter ||
        !installed(after).includes(target.id)
      )
        return;
      const kind =
        offered.type === "install_card"
          ? "install_score_support"
          : offered.type === "rez_card"
            ? "rez_score_support"
            : offered.type === "advance_card"
              ? "basic_advance"
              : "place_advancement";
      return {
        after,
        step: {
          kind,
          sourceCardId: offered.source,
          ...(typeof offered.payload?.sacrificeCardId === "string"
            ? { sacrificedCardId: offered.payload.sacrificeCardId }
            : {}),
          removedInstalledCardIds: installed(before).filter(
            (id) => !installed(after).includes(id),
          ),
          advancementAmount:
            after.cardInstances[target.id]!.advancementCounters -
            before.cardInstances[target.id]!.advancementCounters,
          clickCost: before.corp.clicks - after.corp.clicks,
          creditCost: before.corp.credits - after.corp.credits,
        },
      };
    };
    const first = advance(state, action);
    if (
      !first ||
      (action.type === "activated_card_ability" &&
        first.step.advancementAmount <= 0)
    )
      continue;
    const walk = (
      current: GameState,
      steps: CorpAdvancementSacrificeStep[],
    ) => {
      const currentOffers = offers(current);
      if (
        currentOffers.some(
          (a) => a.type === "score_agenda" && a.source === target.id,
        )
      ) {
        result.routes.push({
          targetCardId: target.id,
          serverId: target.serverId,
          advancementRequirement: difficulty(current, target.id),
          initialAdvancementCounters: initial,
          finalAdvancementCounters:
            current.cardInstances[target.id]!.advancementCounters,
          steps,
        });
        return;
      }
      for (const next of currentOffers) {
        if (
          !(
            (next.type === "advance_card" && next.source === target.id) ||
            (next.type === "activated_card_ability" &&
              next.source === action.source &&
              next.corpInstalledCardCostQuote) ||
            (next.type === "rez_card" && next.source === action.source)
          )
        )
          continue;
        const transition = advance(current, next);
        if (
          !transition ||
          (next.type !== "rez_card" && transition.step.advancementAmount <= 0)
        )
          continue;
        walk(transition.after, [...steps, transition.step]);
      }
    };
    walk(first.after, [first.step]);
  }
  return interrupted && result.routes.length === 0
    ? { ...result, unknownReason: "interrupted_preparation" }
    : result;
}
