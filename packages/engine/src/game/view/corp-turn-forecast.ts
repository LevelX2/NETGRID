import type {
  CorpRunnerWindowRiskProjection,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import { getLegalActions, quoteSingleHqIcePlacement } from "../legal-actions";
import type { ForecastDiscard } from "./corp-discard-risk-window";
import { projectCorpActionRisk } from "./corp-action-risk-projection";
import {
  projectCorpBoard,
  type CorpBoardView,
  type KnownCards,
} from "./corp-projection-support";
import { projectCorpIcePostInstallState } from "./visible-post-rez-run-quote";

// Branches stay inside the engine. A caller can inspect known consequences,
// but cannot obtain or dispatch a future command or read the hidden state.
type ForecastWindow = CorpRunnerWindowRiskProjection & {
  heldRdIce?: ReturnType<typeof heldRdIcePlacement>;
};

// Static sensitivity on a closed branch. No draw, turn transition, command,
// future legality or access to the Runner's hand. Keep the extra projection
// private to the turn forecast, outside PlayerView and action payloads.
function heldRdIcePlacement(state: GameState, view: CorpBoardView) {
  const ice = view.own.gripOrHq.filter((c) => c.known && c.type === "ice");
  if (
    ice.length !== 1 ||
    !view.servers.some((s) =>
      s.root.some((c) => c.known && c.type === "agenda"),
    )
  )
    return;
  const source = ice[0]!.instanceId;
  const install = quoteSingleHqIcePlacement(state, source, "rd");
  if (install === undefined) return;
  const placed = projectCorpIcePostInstallState(state, source, "rd", "rd");
  if (!placed) throw Error("corp_turn_forecast:unbound_ice_placement");
  placed.corp.credits -= install;
  const { view: projectedView } = projectCorpBoard(placed);
  return { source, install, projectedView };
}

export type CorpTurnForecast = {
  version: number;
  wait: () => ForecastWindow;
  start: (id: string) => CorpTurnStep;
};
// The extended forecast can follow public counter removals and actual
// forfeitures. A preservation choice, like a hidden draw, ends the branch.
function virusStep(a: LegalAction) {
  return a.type === "purge_virus_counters" ||
    a.type === "purge_runner_virus_counters" ||
    a.type === "forgo_action" ||
    (a.type === "activated_card_ability" &&
      a.payload?.cardImplementationEffectKind === "remove_one_public_virus_counter");
}
// Execution and every dependent price still come from the native transition.
const ordinarySteps = new Set([
  "gain_credit",
  "advance_card",
  "score_agenda",
  "install_card",
  "play_operation",
  "rez_card",
]);
type Receipt = "payout" | "ice_sale";
function activation(state: GameState, a: LegalAction): Receipt | undefined {
  if (
    a.type !== "activated_card_ability" ||
    a.side !== "corp" ||
    a.timingPoint !== "corp_action.main" ||
    a.choiceRequirements?.length ||
    a.payload?.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key"
  )
    return;
  const src = state.cardInstances[a.source];
  if (
    !src?.rezzed ||
    src.zone.zone !== "serverRoot" ||
    src.controller !== "corp"
  )
    return;
  const ability = engineCardByDefinitionId(
    src.definitionId,
  )?.engine.abilities?.find(
    (x) => x.capabilityKey === a.payload?.cardImplementationAbilityKey,
  );
  if (
    ability?.kind !== "activated" ||
    ability.timing !== "corp_main" ||
    (ability.effects.length !== 1 &&
      !(
        ability.effects.length === 2 &&
        ability.effects[0]?.kind === "take_hosted_credits" &&
        ability.effects[1]?.kind === "trash_source_when_empty"
      )) ||
    ability.costs.length !== 1 ||
    ability.costs[0]?.kind !== "action" ||
    ability.costs[0].amount <= 0
  )
    return;
  const e = ability.effects[0];
  if (
    e?.kind === "trash_own_rezzed_ice_for_credits" &&
    typeof a.payload?.targetCardId === "string" &&
    a.payload.gainedCredits === e.gainCredits
  )
    return "ice_sale";
  if (
    (e?.kind === "take_hosted_credits" || e?.kind === "gain_credits") &&
    e.recipient === "controller" &&
    typeof a.payload?.gainCreditsAmount === "number" &&
    a.payload.gainCreditsAmount > 0
  )
    return "payout";
}

export type CorpTurnOption = {
  /** Stable only among this step's native continuations. Never an execution key. */
  ordinal?: number;
  activation?: Receipt;
  saleTarget?: string;
  type: LegalAction["type"];
  source: string;
  server: string | null;
  clicks: number;
  credits: number;
  /** Validate only a freshly offered command. The speculative ID stays private. */
  matches: (current: LegalAction) => boolean;
  project: () => CorpTurnStep;
};
export type CorpTurnStep =
  | { known: false; reason: string }
  | {
      known: true;
      view: CorpBoardView;
      runnerWindow: ForecastWindow;
      activation?: Receipt;
      continuations: readonly CorpTurnOption[];
      terminal: boolean;
    };

export function createCorpTurnForecast(
  state: GameState,
  includeIncome = false,
  // Optional private index owned by the issuer of this forecast. Nothing on
  // a returned step, option or view grants access to the underlying state.
  positions?: WeakMap<CorpTurnStep, GameState>,
  selectDiscard?: ForecastDiscard,
): CorpTurnForecast {
  const version = state.stateVersion;
  let roots: LegalAction[] | undefined;
  function current() {
    if (
      version !== state.stateVersion ||
      state.activeSide !== "corp" ||
      state.timingPoint !== "corp_action.main" ||
      state.pendingChoice
    )
      throw Error("corp_turn_forecast:stale_request");
    return (roots ??= getLegalActions(state, "corp"));
  }
  return {
    version,
    wait() {
      const end = current().find(
        (a) => a.type === "end_turn" && a.source === "game_rule",
      );
      if (!end) return { complete: false, reason: "no_native_end_turn" };
      const q = projectCorpActionRisk(state, end, "forecast");
      if (!q) throw Error("corp_turn_forecast:timing");
      return q.complete
        ? q.runnerWindow
        : (q.runnerWindow ?? { complete: false, reason: q.reason });
    },
    start(id) {
      const action = current().find((a) => a.actionId === id);
      if (!action) throw Error("corp_turn_forecast:unbound_head");
      return forecastStep(state, action, 1, includeIncome, positions, undefined, false, selectDiscard);
    },
  };
}

function forecastStep(
  state: GameState,
  action: LegalAction,
  depth: number,
  includeIncome: boolean,
  positions: WeakMap<CorpTurnStep, GameState> | undefined,
  knowledge?: KnownCards,
  accelerated = false,
  selectDiscard?: ForecastDiscard,
): CorpTurnStep {
  if (action.type === "draw_card")
    return { known: false, reason: "information_boundary" };
  const receipt = includeIncome ? activation(state, action) : undefined;
  if (
    !ordinarySteps.has(action.type) &&
    !receipt &&
    !(includeIncome && virusStep(action))
  )
    return { known: false, reason: "outside_forecast" };
  const continuations: CorpTurnOption[] = [];
  let position: GameState | undefined;
  let terminal = false;
  let closing: GameState | undefined;
  const purpose = includeIncome ? "comparison" : "forecast";
  const q = projectCorpActionRisk(state, action, purpose, knowledge, {
    ...(selectDiscard ? {selectDiscard} : {}),
    transition: (after, actions, known) => {
      terminal = after.winner !== null;
      if (
        !terminal &&
        after.activeSide === "corp" &&
        after.timingPoint === "corp_action.main"
      )
        position = after;
      // Only a real gain in this branch extends the normal horizon. At
      // five paid steps leave room exclusively for the free score.
      const extended =
        accelerated ||
        (action.type === "play_operation" &&
          after.corp.clicks > state.corp.clicks);
      if (
        terminal ||
        depth >= (extended ? 6 : 4) ||
        after.activeSide !== "corp" ||
        after.timingPoint !== "corp_action.main"
      )
        return;
      const ordering: { id: string; option: CorpTurnOption }[] = [];
      for (const a of actions) {
        const removal = includeIncome && virusStep(a);
        if (
          a.side !== "corp" ||
          a.timingPoint !== "corp_action.main" ||
          (depth === 5 && a.type !== "score_agenda") ||
          (a.type !== "gain_credit" &&
            !(removal && a.type !== "activated_card_ability") &&
            !known.has(a.source))
        )
          continue;
        const next = includeIncome ? activation(after, a) : undefined;
        if (!ordinarySteps.has(a.type) && !next && !removal) continue;
        const target = a.payload?.targetCardId;
        if (
          next === "ice_sale" &&
          (typeof target !== "string" || !known.has(target))
        )
          continue;
        continuations.push({
          ...(next ? { activation: next } : {}),
          ...(next === "ice_sale" && typeof target === "string"
            ? { saleTarget: target }
            : {}),
          type: a.type,
          source: a.source,
          server:
            typeof a.payload?.serverId === "string" ? a.payload.serverId : null,
          clicks: actionClickCost(a),
          credits: actionCreditCost(a),
          matches: (current) =>
            current.side === "corp" &&
            current.timingPoint === "corp_action.main" &&
            current.expiresAtStateVersion === a.expiresAtStateVersion &&
            current.actionId === a.actionId &&
            current.type === a.type &&
            current.source === a.source &&
            current.payload?.serverId === a.payload?.serverId &&
            current.payload?.placement === a.payload?.placement &&
            (!removal ||
              (current.abilityRef?.sourceAbilityId ===
                a.abilityRef?.sourceAbilityId &&
                current.payload?.virusCounterType ===
                  a.payload?.virusCounterType &&
                current.payload?.singleVirusCounterTargetScope ===
                  a.payload?.singleVirusCounterTargetScope &&
                current.payload?.singleVirusCounterTargetCount ===
                  a.payload?.singleVirusCounterTargetCount &&
                current.payload?.singleVirusCounterTargetServerId ===
                  a.payload?.singleVirusCounterTargetServerId &&
                current.payload?.singleVirusCounterTargetPosition ===
                  a.payload?.singleVirusCounterTargetPosition &&
                current.payload?.singleVirusCounterTargetCardId ===
                  a.payload?.singleVirusCounterTargetCardId)) &&
            (!next ||
              (current.payload?.targetCardId === target &&
                current.payload?.cardImplementationAbilityKey ===
                  a.payload?.cardImplementationAbilityKey &&
                current.payload?.cardImplementationAbilityId ===
                  a.payload?.cardImplementationAbilityId &&
                current.payload?.gainCreditsAmount ===
                  a.payload?.gainCreditsAmount &&
                current.payload?.gainedCredits === a.payload?.gainedCredits)) &&
            actionClickCost(current) === actionClickCost(a) &&
            actionCreditCost(current) === actionCreditCost(a),
          project: () =>
            forecastStep(
              after,
              a,
              depth + 1,
              includeIncome,
              positions,
              known,
              extended,
              selectDiscard,
            ),
        });
        ordering.push({ id: a.actionId, option: continuations.at(-1)! });
      }
      // Preserve the original offer order for existing callers. Only the
      // relative order of eligible steps leaves the engine, never future IDs.
      ordering.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      ordering.forEach(({ option }, ordinal) => {
        option.ordinal = ordinal;
      });
    },
    ...(includeIncome
      ? {
          closing: (after: GameState) => {
            closing = after;
          },
        }
      : {}),
  });
  if (!q) throw Error("corp_turn_forecast:timing");
  if (!q.complete) return { known: false, reason: q.reason };
  const heldRdIce =
    closing && q.runnerWindow.complete && q.projectedView.own.clicks === 0
      ? heldRdIcePlacement(closing, q.runnerWindow.projectedView)
      : undefined;
  const step: CorpTurnStep = {
    known: true,
    ...(receipt ? { activation: receipt } : {}),
    view: q.projectedView,
    runnerWindow: heldRdIce ? { ...q.runnerWindow, heldRdIce } : q.runnerWindow,
    continuations,
    terminal,
  };
  if (position) positions?.set(step, position);
  return step;
}
