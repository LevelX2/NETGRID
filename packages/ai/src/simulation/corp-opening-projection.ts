import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import { corpExactCurrentBasicLiquidCreditAction } from "../corp/economy/economy-domain-signals";
import { assessOpeningDefense } from "../corp/defense/corp-opening-defense";
import { readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { corpInstalledScoreResourceCost } from "../corp/score/score-reserve-restoration";
import type {
  CorpTurnRoute,
  CorpTurnStep,
} from "../plans/corp-turn-evaluation";

export class CorpTurnUnavailable extends Error {
  constructor(readonly reason: string) {
    super("corp_turn:" + reason);
  }
}

function reserve(
  v: Pick<AiDecisionInput["playerView"], "servers" | "stateVersion">,
) {
  let rez = 0,
    hq = 0,
    rd = 0,
    remote = 0;
  const seen = new Set<string>();
  for (const server of v.servers)
    for (const card of server.ice) {
      const q = card.effectiveRezCostQuote;
      if (
        !card.known ||
        card.rezzed ||
        seen.has(card.instanceId) ||
        !q?.complete ||
        q.context !== "installed" ||
        q.costKind !== "fixed" ||
        q.cardId !== card.instanceId ||
        q.targetServerId !== server.id ||
        q.projectedServerId !== server.id ||
        q.expiresAtStateVersion !== v.stateVersion ||
        q.mandatoryAdditionalCosts?.agendaPoints !== 0 ||
        !Number.isSafeInteger(q.finalCredits) ||
        q.finalCredits < 0
      )
        throw new CorpTurnUnavailable("rez_quote");
      seen.add(card.instanceId);
      rez += q.finalCredits;
      if (server.id === "hq") hq++;
      else if (server.id === "rd") rd++;
      else remote++;
    }
  return { rez, hq, rd, remote };
}

function agendaBill(
  input: AiDecisionInput,
  afterRez: number,
  planned: string,
): CorpTurnRoute["agenda"] {
  const roots = input.playerView.servers.flatMap((s) =>
    visibleInstalledRoot(s).map((card) => ({ s, card })),
  );
  if (!roots.length) return null;
  const first = roots[0]!;
  const { s, card } = first;
  const cost = corpInstalledScoreResourceCost(input, card, s.id);
  const q = card.scoreContinuationQuote;
  if (q && !q.complete && q.reason === "not_completable_next_corp_turn")
    throw new CorpTurnUnavailable("missed_deadline");
  if (
    roots.length !== 1 ||
    !q?.complete ||
    !cost ||
    typeof card.agendaPoints !== "number" ||
    !Number.isSafeInteger(q.nextCorpTurnGuaranteedFlexibleClicks) ||
    q.nextCorpTurnGuaranteedFlexibleClicks < 0 ||
    !Number.isSafeInteger(q.creditsRequiredBeforeNextCorpTurn) ||
    q.creditsRequiredBeforeNextCorpTurn < 0 ||
    !Number.isSafeInteger(q.certifiedCreditGainFromFreeClicks) ||
    q.certifiedCreditGainFromFreeClicks < 0 ||
    q.creditsRequiredBeforeNextCorpTurn !==
      Math.max(0, cost.credits - q.certifiedCreditGainFromFreeClicks)
  )
    throw new CorpTurnUnavailable("score_quote");
  const gapAfterRez = Math.max(
    0,
    q.creditsRequiredBeforeNextCorpTurn - afterRez,
  );
  return {
    planned: planned === card.instanceId,
    protected: s.ice.length > 0,
    points: card.agendaPoints,
    credits: cost.credits,
    clicks: cost.clicks,
    nextClicks: q.nextCorpTurnGuaranteedFlexibleClicks,
    requiredBeforeNextTurn: q.creditsRequiredBeforeNextCorpTurn,
    gapAfterRez,
    onTime:
      !gapAfterRez && cost.clicks <= q.nextCorpTurnGuaranteedFlexibleClicks,
  };
}

// Only the already visible hand and deterministic basic actions may extend a
// line. Refuse an observation boundary BEFORE applying the unknown action.
function describe(
  input: AiDecisionInput,
  a: LegalAction,
): Pick<CorpTurnStep, "use" | "site"> {
  if (corpExactCurrentBasicLiquidCreditAction(input, a))
    return { use: "income", site: null };
  if (
    a.type === "advance_card" &&
    input.playerView.servers.some((s) =>
      visibleInstalledRoot(s).some(
        (c) => c.type === "agenda" && c.instanceId === a.payload?.cardId,
      ),
    )
  )
    return { use: "advance", site: "remote" };
  if (a.type !== "install_card")
    throw new CorpTurnUnavailable("boundary_" + a.type);
  const card = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === a.source,
  );
  const server = a.payload?.serverId;
  if (!card?.known || typeof server !== "string" || server === "archives")
    throw new CorpTurnUnavailable("installation");
  if (card.type === "ice" && a.payload?.placement === "ice")
    return {
      use: "ice",
      site: server === "hq" || server === "rd" ? server : "remote",
    };
  if (card.type === "agenda" && readCorpAgendaInstallTiming(input, a))
    return { use: "agenda", site: "remote" };
  throw new CorpTurnUnavailable("installation_quote");
}

export function openingTrace(compareDefense = false) {
  const steps: CorpTurnStep[] = [];
  const binding: { action: string; version: number }[] = [];
  let before:
    | {
        cash: number;
        clicks: number;
        deck: number;
        creditCost: number;
        clickCost: number;
        kind: ReturnType<typeof describe>;
      }
    | undefined;
  let end: AiDecisionInput | undefined;
  let expected: ReturnType<typeof reserve> | undefined;
  return {
    step(input: AiDecisionInput, a: LegalAction) {
      const v = input.playerView,
        own = v.own;
      if (
        input.side !== "corp" ||
        v.turnSerial !== 0 ||
        v.pendingChoice ||
        v.timingPoint !== "corp_action.main" ||
        own.corpEndTurnCreditObligation?.creditsDue
      )
        throw new CorpTurnUnavailable("window");
      if (
        a.costs.some((c) =>
          Object.keys(c).some((k) => k !== "credits" && k !== "clicks"),
        )
      )
        throw new CorpTurnUnavailable("additional_costs");
      const defense = reserve(v);
      if (expected && JSON.stringify(defense) !== JSON.stringify(expected))
        throw Error("corp_turn:projection_mismatch");
      if (before) {
        const income = own.credits - before.cash + before.creditCost;
        if (
          income !== (before.kind.use === "income" ? 1 : 0) ||
          own.clicks !== before.clicks - before.clickCost ||
          own.stackOrRdCount !== before.deck
        )
          throw new CorpTurnUnavailable("unexpected_effect");
        steps.push({
          ...before.kind,
          paid: before.creditCost,
          clicks: before.clickCost,
          income,
          cashAfter: own.credits,
          clicksAfter: own.clicks,
          rezAfter: defense.rez,
        });
      }
      if (
        defense.hq + defense.rd + defense.remote !==
        steps.filter((s) => s.use === "ice").length
      )
        throw new CorpTurnUnavailable("ice_count");
      binding.push({ action: a.actionId, version: v.stateVersion });
      if (steps.length === 3) {
        if (
          own.clicks ||
          a.type !== "end_turn" ||
          actionCreditCost(a) ||
          actionClickCost(a)
        )
          throw new CorpTurnUnavailable("turn_end");
        end = input;
        return;
      }
      const kind = describe(input, a);
      if (own.clicks !== 3 - steps.length || actionClickCost(a) !== 1)
        throw new CorpTurnUnavailable("clicks");
      expected = undefined;
      if (kind.use === "ice" || kind.use === "income") {
        const q = readCorpActionRiskProjection(input, a);
        if (
          !q.complete ||
          q.projectedView.own.stackOrRdCount !== own.stackOrRdCount
        )
          throw new CorpTurnUnavailable("projection");
        expected = reserve(q.projectedView);
      }
      before = {
        kind,
        cash: own.credits,
        clicks: own.clicks,
        deck: own.stackOrRdCount,
        creditCost: actionCreditCost(a),
        clickCost: actionClickCost(a),
      };
    },
    finish(planned: string) {
      if (!end) throw new CorpTurnUnavailable("incomplete");
      const defense = reserve(end.playerView),
        cash = end.playerView.own.credits,
        afterRez = cash - defense.rez;
      const agenda = agendaBill(end, afterRez, planned);
      if (Number(!!agenda) !== steps.filter((s) => s.use === "agenda").length)
        throw new CorpTurnUnavailable("agenda_count");
      const route: CorpTurnRoute = {
        steps,
        ...defense,
        cash,
        afterRez,
        agenda,
      };
      if (!compareDefense) return { route, binding, defense: null };
      const risk = assessOpeningDefense(
        end,
        agenda?.requiredBeforeNextTurn ?? 0,
      );
      if (!risk.known)
        throw new CorpTurnUnavailable("runner_window_" + risk.reason);
      return { route, binding, defense: risk.profile };
    },
  };
}
