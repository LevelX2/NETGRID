import {
  CORP_SCORE_DEVELOPMENT_VERSION,
  MAX_CORP_SCORE_DEVELOPMENT_STEPS,
  type CorpScoreDevelopmentQuote,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { maxHandSize } from "../../ability-engine/effective-values";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import {
  corpBoardContinuationActions,
  findCurrentLegalAction,
} from "../legal-actions";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { corpCreditGainDebtRemaining } from "../economy/credit-gain";
import { corpMandatoryDrawCounts } from "../hidden-zone/corp-draw-counts";
import { agendaPoints } from "../win-conditions";
import { definitionFor } from "../state/card-server-lookup";
import { visibleCorpScoreContinuationQuote } from "./visible-corp-score-continuation-quote";

// A continuous modifier ceases with the installation. The native transition
// recomputes all subsequent costs. A triggered effect is a separate boundary.
function projectedDeparture(state: GameState, asset: string) {
  const source = state.cardInstances[asset]!;
  if (!source.rezzed) return true;
  const card = cardImplementationForDefinitionId(source.definitionId);
  return (
    !!card?.modifiers?.length &&
    card.modifiers.every(
      (m) => m.kind === "rez_cost" || m.kind === "ice_strength",
    ) &&
    !Object.values(card.lifecycle ?? {}).some((effects) =>
      Array.isArray(effects) ? effects.length : !!effects,
    )
  );
}

/** Run only legal deterministic segments. Nothing past a reaction or draw
 * becomes an executable action or a revealed outcome in the decision input. */
export function quoteCorpScoreDevelopment(
  state: GameState,
  head: LegalAction,
): CorpScoreDevelopmentQuote | undefined {
  const installing =
    head.type === "install_card" && head.payload?.placement === "root";
  if (
    head.side !== "corp" ||
    head.timingPoint !== "corp_action.main" ||
    head.expiresAtStateVersion !== state.stateVersion ||
    (!installing && head.type !== "advance_card") ||
    !state.cardInstances[head.source] ||
    definitionFor(state, head.source).type !== "agenda"
  )
    return undefined;
  const targetServerId = installing
    ? head.payload?.serverId
    : state.corp.servers.find((server) => server.root.includes(head.source))
        ?.id;
  if (typeof targetServerId !== "string") return undefined;
  const binding = {
    schemaVersion: CORP_SCORE_DEVELOPMENT_VERSION,
    actionId: head.actionId,
    stateVersion: state.stateVersion,
    agendaCardId: head.source,
    targetServerId,
  };
  const bound = findCurrentLegalAction(state, "corp", head.actionId);
  if (
    !bound ||
    bound.type !== head.type ||
    bound.source !== head.source ||
    (installing && bound.payload?.serverId !== targetServerId)
  )
    return { ...binding, complete: false, reason: "native_rejection" };
  if (bound.choiceRequirements?.length)
    return { ...binding, complete: false, reason: "unsupported_installation" };
  if (bound.payload?.rootReplacement) {
    // Require one unambiguous departure and stop before a draw or choice.
    const assets = state.corp.servers
      .find((fort) => fort.id === targetServerId)
      ?.root.filter((id) => definitionFor(state, id).type === "asset");
    if (
      !installing ||
      bound.payload.rootReplacement !== "asset_to_agenda" ||
      bound.payload.rootDepartureDrawCount ||
      assets?.length !== 1 ||
      !projectedDeparture(state, assets[0]!)
    )
      return {
        ...binding,
        complete: false,
        reason: "unsupported_installation",
      };
  }
  const first = projectLegalActionForQuote(state, bound);
  const server = first.corp.servers.find((fort) =>
    fort.root.includes(head.source),
  );
  if (
    !server ||
    (targetServerId !== "new_remote" && server.id !== targetServerId) ||
    (!installing &&
      first.cardInstances[head.source]!.advancementCounters <=
        state.cardInstances[head.source]!.advancementCounters) ||
    crossesObservation(state, first, installing ? head.source : "")
  )
    return { ...binding, complete: false, reason: "observation" };

  const steps: ("advance_agenda" | "score_agenda")[] = [];
  let current = first;
  const certified = (
    outcome: Extract<CorpScoreDevelopmentQuote, { complete: true }>["outcome"],
  ): CorpScoreDevelopmentQuote => ({
    ...binding,
    complete: true,
    serverId: server.id,
    serverRemains: current.corp.servers.some((fort) => fort.id === server.id),
    before: checkpoint(state, head.source),
    after: checkpoint(current, head.source),
    steps,
    outcome,
  });

  while (steps.length < MAX_CORP_SCORE_DEVELOPMENT_STEPS) {
    // Each private step owns a fresh state. No player can install a card
    // between this agenda's certified advances or request this menu later.
    const actions = corpBoardContinuationActions(current);
    const scores = actions.filter(
      (action) =>
        action.type === "score_agenda" && action.source === head.source,
    );
    if (scores.length > 0) {
      // Fort variants and optional outcomes belong to the actual Score step.
      if (scores.length !== 1 || scores[0]!.choiceRequirements?.length)
        return certified({ kind: "revalidate", reason: "observation" });
      const score = scores[0]!;
      const after = projectLegalActionForQuote(current, score);
      if (
        after.winner === "runner" ||
        !after.corp.scoreArea.includes(head.source) ||
        crossesObservation(current, after, "")
      )
        return certified({ kind: "revalidate", reason: "observation" });
      if (
        after.winner !== "corp" &&
        corpMandatoryDrawCounts(after).gross > after.corp.rd.length
      )
        return certified({ kind: "revalidate", reason: "unproved_next_turn" });
      current = after;
      steps.push("score_agenda");
      return certified({ kind: "scored", wins: current.winner === "corp" });
    }
    const advances = actions.filter(
      (action) =>
        action.type === "advance_card" && action.source === head.source,
    );
    const quote = visibleCorpScoreContinuationQuote(
      current,
      head.source,
      server.id,
    );
    const waitingForLaterTurn =
      quote.complete &&
      quote.remainingAdvancementCounters === 0 &&
      quote.scoreTimingBlockedThisTurn === true;
    // Further development cannot satisfy a restriction tied to this turn.
    if (advances.length === 0 || waitingForLaterTurn) {
      const draw = corpMandatoryDrawCounts(current).gross;
      if (!quote.complete || draw > current.corp.rd.length)
        return certified({ kind: "revalidate", reason: "unproved_next_turn" });
      const remaining = quote.remainingAdvancementCounters;
      if (remaining === 0 && !waitingForLaterTurn)
        return certified({ kind: "revalidate", reason: "unproved_next_turn" });
      const debt = corpCreditGainDebtRemaining(current);
      const shortfall = Math.max(
        0,
        remaining - corpGeneralCreditAvailability(current),
      );
      const creditClicks = shortfall > 0 ? shortfall + debt : 0;
      if (creditClicks > quote.freeCreditClicksAfterAdvancement)
        return certified({ kind: "revalidate", reason: "unproved_next_turn" });
      return certified({
        kind: "conditional_next_corp_turn",
        advancementRemaining: remaining,
        flexibleClicks: quote.nextCorpTurnGuaranteedFlexibleClicks,
        creditClicks,
        minimumOpeningCredits: Math.max(
          0,
          remaining -
            Math.max(0, quote.freeCreditClicksAfterAdvancement - debt),
        ),
        mandatoryDrawCount: draw,
        rdCount: current.corp.rd.length,
      });
    }
    if (advances.length !== 1 || advances[0]!.choiceRequirements?.length)
      return certified({ kind: "revalidate", reason: "observation" });
    const after = projectLegalActionForQuote(current, advances[0]!);
    if (
      crossesObservation(current, after, "") ||
      !after.corp.servers.some(
        (fort) => fort.id === server.id && fort.root.includes(head.source),
      ) ||
      (after.cardInstances[head.source]?.advancementCounters ?? 0) <=
        (current.cardInstances[head.source]?.advancementCounters ?? 0)
    )
      return certified({ kind: "revalidate", reason: "observation" });
    current = after;
    steps.push("advance_agenda");
  }
  return certified({ kind: "revalidate", reason: "search_limit" });
}

function checkpoint(state: GameState, agendaCardId: string) {
  return {
    credits: state.corp.credits,
    liquidCredits: corpGeneralCreditAvailability(state),
    clicks: state.corp.clicks,
    agendaPoints: agendaPoints(state, "corp"),
    advancement: state.cardInstances[agendaCardId]!.advancementCounters,
  };
}

function crossesObservation(
  before: GameState,
  after: GameState,
  installSource: string,
) {
  return (
    installationQuotePrivateBoundaryCrossed(before, after, installSource) ||
    after.pendingChoice !== undefined ||
    after.pendingCorpCreditGainReplacement !== undefined ||
    corpCreditGainDebtRemaining(before) !==
      corpCreditGainDebtRemaining(after) ||
    after.corp.clicks > before.corp.clicks ||
    maxHandSize(before, "corp") !== maxHandSize(after, "corp") ||
    Boolean(after.run) ||
    (after.winner === null && after.timingPoint !== "corp_action.main")
  );
}
