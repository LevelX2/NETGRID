import type {
  CorpTurnForecast,
  CorpTurnOption,
  CorpTurnStep,
} from "@netgrid/engine";
import type { AiDecision, AiDecisionInput } from "@netgrid/shared";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import type { CorpAllocationOffers } from "../corp/defense/corp-allocation-offers";
import { agendaOfferBehindIce } from "../plans/corp-agenda-after-ice";
import { corpScorelineFeasibilityForDecisionInput } from "../runtime/corp-scoreline-feasibility";
import { protectedInTime } from "./corp-agenda-last-click";
import { fixedIncome } from "./corp-funding-paths";
import {
  assessDrawWindow,
  remainingAgendaInHq,
  unavailable,
  type DrawProject,
} from "./corp-draw-runner-window";

type Binding = {
  centralAction: string;
  scoreAction: string;
  project: string;
  need: string;
  ice: string;
  agenda: string;
  maximum: DrawProject["maximum"];
};

// The same free click can close the other central. Project each legal ICE
// there against the same advancement reserve, including the joint rez bill.
function compareCentralEndings(
  project: DrawProject,
  defend: Extract<CorpTurnStep, { known: true }>,
  target: "hq" | "rd",
  cash: CorpTurnOption,
) {
  const other = target === "hq" ? "rd" : "hq";
  const placements = defend.continuations.filter(
    (a) =>
      a.type === "install_card" &&
      a.server === other &&
      a.clicks === 1 &&
      defend.view.own.gripOrHq.some(
        (c) => c.instanceId === a.source && c.type === "ice",
      ),
  );
  const operations = defend.continuations.filter(
    (a) =>
      a.type === "play_operation" &&
      a.clicks === 1 &&
      defend.view.own.gripOrHq.some(
        (c) => c.instanceId === a.source && fixedIncome(c),
      ),
  );
  const endings = [];
  for (const action of [cash, ...placements, ...operations]) {
    const end = action.project();
    if (!end.known) return unavailable(end.reason);
    const gain = end.view.own.credits - defend.view.own.credits;
    const complete =
      action === cash
        ? gain === 1
        : action.type === "play_operation"
          ? gain > 0 &&
            !end.view.own.gripOrHq.some((c) => c.instanceId === action.source)
          : end.view.servers.some(
              (s) =>
                s.id === other &&
                s.ice.some((c) => c.instanceId === action.source),
            );
    if (end.terminal || end.view.own.clicks !== 0 || !complete)
      return unavailable("incomplete_line");
    const price = remainingAgendaInHq(project, end.runnerWindow, 0).linear;
    if (price.status === "open") return price;
    if (price.status !== "known") return unavailable("joint_rez_choice");
    if (price.balance < 0) return unavailable("missing_reserve");
    endings.push({
      action,
      followUp: action.type === "install_card" ? other : action.type,
      price,
    });
  }
  const best = endings.reduce((a, b) =>
    b.price.total > a.price.total ? b : a,
  );
  return {
    status: "known" as const,
    best,
    alternatives: endings.map(({ followUp, price }) => ({
      followUp,
      total: price.total,
    })),
  };
}

function compare(
  input: AiDecisionInput,
  forecast: CorpTurnForecast,
  offers: CorpAllocationOffers,
  b: Binding,
  expectNext: (first: string, next: CorpTurnOption) => void,
) {
  const view = input.playerView;
  const centers = offers.centers.filter(
    (c) => c.ice === b.ice && c.action === b.centralAction,
  );
  const projects = offers.scores.filter(
    (s) =>
      s.action === b.scoreAction &&
      s.ice === b.ice &&
      s.project === b.project &&
      s.need === b.need &&
      s.fort === "new_remote",
  );
  const z = centers[0],
    w = projects[0];
  if (
    !z ||
    !w ||
    centers.length !== 1 ||
    projects.length !== 1 ||
    offers.version !== view.stateVersion ||
    offers.index !== input.actionNumber
  )
    throw Error("corp_ice_destination:offer_binding");
  const risk = z.facts;
  if (
    !risk ||
    !z.independent ||
    !w.independent ||
    risk.threat !== "material" ||
    risk.effect !== "satisfied" ||
    risk.multiaccess ||
    risk.recentRunsOrAccesses ||
    risk.successfulTurns ||
    risk.accessAfter.numerator !== 0 ||
    w.facts.accessAfter.numerator !== 0 ||
    view.own.installRezOnlyCredits ||
    view.own.corpEndTurnCreditObligation?.creditsDue
  )
    return unavailable("outside_funded_pair");
  if (!corpScorelineFeasibilityForDecisionInput(input)?.feasible)
    return unavailable("scoreline");
  function install(id: string, server: string) {
    const action = input.legalActions.find((a) => a.actionId === id);
    if (
      !action ||
      action.source !== b.ice ||
      action.type !== "install_card" ||
      action.payload?.placement !== "ice" ||
      action.payload.serverId !== server ||
      action.side !== "corp" ||
      action.timingPoint !== view.timingPoint ||
      action.expiresAtStateVersion !== view.stateVersion
    )
      throw Error("corp_ice_destination:action_binding");
    return action;
  }
  const center = install(b.centralAction, z.fort);
  const remote = install(b.scoreAction, "new_remote");
  const defend = forecast.start(center.actionId);
  const build = forecast.start(remote.actionId);
  if (!defend.known) return unavailable(defend.reason);
  if (!build.known) return unavailable(build.reason);
  if (
    defend.terminal ||
    build.terminal ||
    defend.view.own.clicks !== 1 ||
    build.view.own.clicks !== 1
  )
    return unavailable("no_last_click");
  const income = defend.continuations.filter(
    (a) => a.type === "gain_credit" && a.source === "basic_action",
  );
  const cash = income[0];
  const { move } = agendaOfferBehindIce(
    input,
    remote,
    build.view,
    build.continuations,
    b.agenda,
  );
  if (!cash || income.length !== 1 || !move)
    return unavailable("missing_follow_up");
  const installed = move.project();
  if (!installed.known) return unavailable(installed.reason);
  if (installed.terminal || installed.view.own.clicks !== 0)
    return unavailable("incomplete_line");
  const project: DrawProject = {
    input,
    agenda: b.agenda,
    target: "new_remote",
    maximum: b.maximum,
  };
  const defense = compareCentralEndings(project, defend, z.fort, cash);
  if (defense.status === "open") return defense;
  const central = defense.best.price;
  const result = assessDrawWindow(project, installed.runnerWindow, 0);
  if (result.status === "open") return result;
  const fort = result.linear;
  if (fort.status === "open") return fort;
  // No hypothetical second rez allocator. An unresolved choice between
  // competing defense payments cannot authorize the destination switch.
  if (fort.status !== "known") return unavailable("joint_rez_choice");
  const protection = result.scoring;
  if (protection.status === "open") return protection;
  if (
    central.reserve !== fort.reserve ||
    !protectedInTime({ price: fort, protection }, b.maximum)
  )
    return unavailable("missing_protected_window");
  const margin = fort.total - central.total;
  if (!Number.isFinite(margin))
    throw Error("corp_ice_destination:invalid_price");
  // Only a strict improvement may change the prior P3 central decision.
  const choice = margin > 0 ? ("fort" as const) : ("central" as const);
  expectNext(
    choice === "fort" ? remote.actionId : center.actionId,
    choice === "fort" ? move : defense.best.action,
  );
  return {
    status: margin === 0 ? ("tie" as const) : ("decided" as const),
    target: z.fort,
    choice,
    centralFollowUp: defense.best.followUp,
    centralAlternatives: defense.alternatives,
    central,
    fort,
    margin,
  };
}

export type IceDestinationResult = ReturnType<typeof compare>;
export type IceDestinationReference = Pick<
  Binding,
  "scoreAction" | "project" | "need"
> & {
  previous: string | null;
  action: string;
};

export type IcePreview = (probe: CorpAgendaProbe) => AiDecision;

// An active snapshot can still describe the preceding click. Only the
// regular planner may release it. Probe that exact input without persisting
// a portfolio or applying a command, then verify the same central offer.
export function prepareIceDestinationTrial(
  input: AiDecisionInput,
  forecast: CorpTurnForecast,
  preview: IcePreview,
) {
  if (
    !input.playerView.own.gripOrHq.some((card) => card.type === "agenda") ||
    !input.legalActions.some(
      (action) =>
        action.type === "install_card" &&
        action.payload?.placement === "ice" &&
        action.payload.serverId === "new_remote",
    )
  )
    return;
  const probe: CorpAgendaProbe = { strategy: {} };
  const decision = preview(probe);
  const plan = probe.resolution;
  const ordinary = probe.strategy?.band?.decision;
  const binding = probe.strategy?.binding;
  if (
    !binding ||
    plan?.kind !== "plan" ||
    plan.continuation ||
    probe.retained ||
    decision.selectionKind !== "direct" ||
    decision.actionId !== plan.actionId ||
    plan.stateVersion !== input.playerView.stateVersion ||
    ordinary?.reason !== "priority" ||
    ordinary.actions.length !== 1 ||
    ordinary.actions[0] !== plan.actionId
  )
    return;
  return createIceDestinationTrial(input, forecast, {
    previous: binding.previous,
    action: plan.actionId,
    scoreAction: ordinary.scoreAction,
    project: ordinary.project,
    need: ordinary.need,
  });
}

// The disposition and the subsequent planner visit the same pair. Evaluate
// once. Retain the match predicate privately, never the projected command.
function createIceDestinationTrial(
  origin: AiDecisionInput,
  forecast: CorpTurnForecast,
  reference: IceDestinationReference,
) {
  let cache: { key: string; result: IceDestinationResult } | undefined;
  let expected:
    | {
        first: string;
        source: string;
        server: string | null;
        matches: CorpTurnOption["matches"];
        maximum: Binding["maximum"];
      }
    | undefined;
  return {
    mode: "ice_destination" as const,
    released: reference.previous,
    // Only the owner of the cached comparison can attest that neither
    // planner pass reached it. An open price is already a comparison.
    uncompared: () => (cache ? undefined : reference),
    verify(input: AiDecisionInput, result: IceDestinationResult) {
      if (
        input.matchId !== origin.matchId ||
        input.decisionId !== origin.decisionId ||
        input.actionNumber !== origin.actionNumber ||
        input.playerView.stateVersion !== origin.playerView.stateVersion ||
        cache?.result !== result
      )
        throw Error("corp_ice_destination:result_binding");
      return reference;
    },
    compare(
      input: AiDecisionInput,
      offers: CorpAllocationOffers,
      binding: Binding,
    ) {
      if (
        binding.centralAction !== reference.action ||
        binding.scoreAction !== reference.scoreAction ||
        binding.project !== reference.project ||
        binding.need !== reference.need ||
        input.matchId !== origin.matchId ||
        input.decisionId !== origin.decisionId ||
        input.actionNumber !== origin.actionNumber ||
        input.playerView.stateVersion !== origin.playerView.stateVersion ||
        forecast.version !== input.playerView.stateVersion ||
        input.side !== "corp" ||
        input.playerView.timingPoint !== "corp_action.main" ||
        input.playerView.pendingChoice ||
        input.playerView.own.clicks !== 2
      )
        throw Error("corp_ice_destination:trial_binding");
      const key = JSON.stringify([binding, offers]);
      if (cache && cache.key !== key)
        throw Error("corp_ice_destination:changed_pair");
      if (!cache)
        cache = {
          key,
          result: compare(input, forecast, offers, binding, (first, next) => {
            expected = {
              first,
              source: next.source,
              server: next.server,
              matches: next.matches,
              maximum: binding.maximum,
            };
          }),
        };
      return cache.result;
    },
    expected: () => expected,
  };
}
export type IceDestinationTrial = ReturnType<typeof createIceDestinationTrial>;
