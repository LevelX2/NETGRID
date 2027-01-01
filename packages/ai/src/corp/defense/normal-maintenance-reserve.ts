import { terminalOffServerTraceBudget } from "./terminal-off-server-trace";
import { reserveDrawAvailable } from "../../actions/maintenance-reserve";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";

function mechanics(card: VisibleCard) {
  return card.known && card.controller === "corp" && card.definitionId
    ? planningCardByDefinitionId(card.definitionId)?.engine
    : undefined;
}

// Budget only a conditional setup for a known central tax with a real trace
// alternative. The actual repair, encounter and trace each need a fresh quote.
function modalTrace(ice: VisibleCard) {
  const engine = mechanics(ice);
  if (!ice.rezzed || engine?.printedSubroutines?.length !== 1) return;
  const sub = engine.printedSubroutines[0]!;
  if (sub.kind !== "choose_mode") return;
  const ordinary = sub.modes.find((m) => !m.costs.length)?.subroutine;
  const trace = sub.modes.find((m) =>
    m.costs.some((c) => c.kind === "enter_maintenance"),
  )?.subroutine;
  if (
    ordinary?.kind !== "runner_lose_credits" ||
    ordinary.amount <= 0 ||
    trace?.kind !== "trace" ||
    !trace.onSuccess.length
  )
    return;
  return {
    repair: engine.maintenance?.repair,
    tax: ordinary.amount,
    limit: trace.traceLimit,
  };
}

export function normalMaintenanceSupportSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  projects: readonly CorpScoreProjectSignal[],
  allocation?: CorpCentralDefenseAllocation,
): CorpGenericDefenseSignal | undefined {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.run ||
    view.pendingChoice ||
    !["advance_card", "rez_card"].includes(candidate.actionType)
  )
    return;
  const source = view.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === candidate.sourceCardInstanceId);
  if (
    !source ||
    source.maintenance ||
    source.type !== "asset" ||
    !source.definitionId ||
    source.definitionId !== candidate.sourceDefinitionId
  )
    return;
  const engine = mechanics(source);
  const reserve = engine?.corpMaintenance;
  const discount =
    reserve?.kind === "spend_advancement_for_normal_maintenance"
      ? reserve.discount
      : 0;
  const ability = engine?.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      a.timing === "trace_start_window" &&
      a.costs.some((c) => c.kind === "enter_maintenance"),
  );
  const boost = ability?.effects.find(
    (e) => e.kind === "increase_trace_base_strength",
  );
  if (!discount && !boost) return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    !action ||
    !actionMatchesCurrentDecision(input, action) ||
    action.source !== source.instanceId
  )
    return;
  const advance = action.type === "advance_card";
  const marker = (source.advancementCounters ?? 0) > 0;
  if (advance && (!discount || marker)) return;
  if (!advance && (source.rezzed || (discount && !marker))) return;
  if (
    advance &&
    view.servers.some((s) =>
      s.root.some(
        (c) =>
          c.instanceId !== source.instanceId &&
          (c.advancementCounters ?? 0) > 0 &&
          reserveDrawAvailable(input, c) &&
          (c.rezzed ||
            input.legalActions.some(
              (a) => a.source === c.instanceId && a.type === "rez_card",
            )),
      ),
    )
  )
    return;
  const rez =
    !source.rezzed && advance
      ? input.legalActions.find(
          (a) =>
            a.type === "rez_card" &&
            a.source === source.instanceId &&
            actionMatchesCurrentDecision(input, a),
        )
      : undefined;
  if (advance && !source.rezzed && !rez) return;
  const costs = [...action.costs, ...(rez?.costs ?? [])];
  const setup = costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
  const clicks = costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0);
  const own = view.own;
  for (const server of view.servers) {
    if (server.id !== "hq" && server.id !== "rd") continue;
    if (server.id === "hq" && !own.gripOrHq.length) continue;
    for (const ice of server.ice) {
      const mode = modalTrace(ice);
      if (!mode || !!ice.maintenance !== !!discount) continue;
      let credits = setup,
        actions = clicks;
      if (discount) {
        const repair = mode.repair;
        if (
          !repair ||
          !repair.credits ||
          !reserveDrawAvailable(input, source) ||
          input.legalActions.some(
            (a) =>
              a.source === ice.instanceId &&
              a.type === "repair_card" &&
              a.payload?.maintenanceReserveId,
          )
        )
          continue;
        credits += Math.max(0, repair.credits - discount);
        actions += repair.actions;
        // One optional safe draw can offset one setup click. No assumed
        // proceeds or bids are added to the current budget.
        const direct = input.legalActions.find(
          (a) =>
            a.source === ice.instanceId &&
            a.type === "repair_card" &&
            !a.payload?.maintenanceReserveId,
        );
        const normalCredits = direct
          ? direct.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)
          : repair.credits;
        const normalClicks = direct
          ? direct.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0)
          : repair.actions;
        if (
          credits >= normalCredits ||
          credits + actions - 1 >= normalCredits + normalClicks ||
          mode.tax < repair.actions + (credits - setup)
        )
          continue;
      } else {
        const budget = terminalOffServerTraceBudget(view);
        // In open traces only a close contest can be tipped without a bid.
        if (
          boost?.kind !== "increase_trace_base_strength" ||
          boost.amount <= 0 ||
          !budget ||
          budget.runnerMaximumTraceStrength < mode.limit ||
          budget.runnerMaximumTraceStrength >= mode.limit + boost.amount ||
          own.clicks - clicks < setup
        )
          continue;
        const earns = engine?.abilities?.some(
          (a) =>
            a.kind === "activated" &&
            a.timing === "corp_main" &&
            a.costs.length === 1 &&
            a.costs[0]?.kind === "action" &&
            a.costs[0].amount === 1 &&
            a.effects.some(
              (e) =>
                e.kind === "gain_credits" &&
                e.per === undefined &&
                e.amount >= 2,
            ),
        );
        if (!earns) continue;
      }
      if (
        credits > own.credits ||
        actions > own.clicks ||
        !corpCardRoutePreservesScoreReserve(
          input,
          candidate,
          server.id,
          projects,
          "P5",
          credits - action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
        ).preservesReserve ||
        corpSpendConsumesKnownCentralRezReserve(
          input,
          allocation,
          own.credits - credits,
          own.clicks - actions,
        )
      )
        continue;
      const kind = discount ? "maintenance_reserve" : "trace_support";
      return {
        kind: "generic",
        phase: "prepare_maintenance",
        serverId: server.id,
        defenseId: kind + ":" + action.actionId + ":" + ice.instanceId,
        sourceDefinitionIds: [source.definitionId],
        sourceCardInstanceId: source.instanceId,
        targetIceInstanceId: ice.instanceId,
        actionIds: [action.actionId],
        ...(discount &&
        server.id === "hq" &&
        own.gripOrHq.some((c) => c.type === "agenda")
          ? { centralPressure: "material" as const }
          : {}),
        urgent: false,
        value: 8 * (mode.tax + 1),
        evidenceCode: "corp_prepare_" + kind + ":" + ice.instanceId,
      };
    }
  }
}
