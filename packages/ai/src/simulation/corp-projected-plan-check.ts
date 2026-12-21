import {
  applyAction,
  getLegalActions,
  type CorpTurnOption,
} from "@netgrid/engine";
import type { AiDecisionInput, GameState, LegalAction } from "@netgrid/shared";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";
import { corpHandDomainRouteClaims } from "../corp/hand-management/hand-draw-arbitration";
import { strategicRole } from "../plans/corp-strategic-offers";
import { strategicDefenseInvestments } from "../corp/defense/defense-plan-module";
import { corpContext } from "../runtime/plan-first/corp";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import {
  inspectInstallation,
  observeIceInstall,
} from "../plans/corp-installation-review";
import { reviewIceLayer, centralCover } from "../corp/defense/ice-layer-review";
import type { CorpPlanDomain } from "../plans/corp-tactical-plan-contracts";
import type { PlanCheck } from "../plans/corp-position-search";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { assertAiInputIsSideSafe } from "./side-safe-input";

function exact(
  actions: readonly LegalAction[],
  step: Pick<CorpTurnOption, "matches">,
) {
  const hits = actions.filter(step.matches);
  if (hits.length !== 1) throw Error("corp_projection:action_binding");
  return hits[0]!;
}

function project(state: GameState, actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    clientKnownStateVersion: state.stateVersion,
    actionId,
  });
  if (
    !result.ok ||
    result.state.timingPoint !== "corp_action.main" ||
    result.state.winner !== null ||
    result.state.randomCounter !== state.randomCounter
  )
    throw Error("corp_projection:invalid_prefix");
  return result.state;
}

// The simulator holds the state. Only replay a prefix already certified by
// the native forecast. No scheduler, selection, choice or memory commit here.
export function projectedPlanCheck(
  state: GameState,
  current: AiDecisionInput,
  deck: AiDeckStrategyDeckSnapshot,
  defenseVariants: boolean,
): PlanCheck {
  const previous = residentPlanPortfolioSnapshot(current);
  return (head, path, view) => {
    let after = project(state, head);
    for (const step of path)
      after = project(
        after,
        exact(getLegalActions(after, "corp"), step).actionId,
      );
    const input = buildAiDecisionInput(after, "corp", {
      actionNumber: current.actionNumber + path.length + 1,
      decisionId: current.decisionId + ":projected:" + after.stateVersion,
      profileId: current.profileId,
      difficulty: current.difficulty,
      ownDeckSnapshot: deck,
    });
    if (
      !assertAiInputIsSideSafe(input) ||
      view.stateVersion !== input.playerView.stateVersion ||
      view.own.credits !== input.playerView.own.credits ||
      view.own.clicks !== input.playerView.own.clicks
    )
      throw Error("corp_projection:view_binding");
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: view.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const strategy: CorpStrategyProbe = {};
    const context = corpContext(
      input,
      candidates,
      previous,
      undefined,
      strategy,
      undefined,
      undefined,
      (view.turnSerial ?? 0) > 0,
    );
    const domain = context.domain as CorpPlanDomain;
    const claims = corpHandDomainRouteClaims(domain);
    return (step, provider, recordIce) => {
      const action = exact(input.legalActions, step);
      const claimed = claims.some(
        (r) =>
          r.readiness === "executable_now" &&
          r.actionIds?.includes(action.actionId) &&
          strategicRole(r.ownerModuleId) === provider,
      );
      // Several operation targets can have the same source, site and
      // price. Only an exact current route can own this particular variant.
      if (action.type === "play_operation")
        return claimed ? null : "no_current_operation_route";
      if (action.type === "advance_card" && provider !== "score")
        return claimed ? null : "no_current_advance_route";
      if (action.type === "advance_card") {
        const project = domain.scoreProjects.find(
          (p) =>
            p.agendaInstanceId === action.source &&
            p.actionIds?.includes(action.actionId),
        );
        if (project?.feasible) return null;
        return (
          project?.routeAssessment ??
          context.actionDispositions?.find(
            (d) => d.actionId === action.actionId,
          )?.evidenceCode ??
          "no_current_score_advance"
        );
      }
      if (
        provider === "ambush" ||
        provider === "punish" ||
        provider === "hand" ||
        (provider === "defense" && action.payload?.placement !== "ice")
      ) {
        if (claimed) return null;
        if (
          provider === "hand" &&
          domain.handManagement.some(
            (p) =>
              p.actionIds.includes(action.actionId) && p.routeAllowed === false,
          )
        )
          return "hand_route_blocked";
      }
      const review = inspectInstallation(context, action, provider);
      if (
        recordIce &&
        provider === "defense" &&
        action.payload?.placement === "ice"
      )
        recordIce(observeIceInstall(context, action));
      if (review.stage === "route") return null;
      if (
        provider === "defense" &&
        (reviewIceLayer(context, review) ||
          centralCover(context, defenseVariants).some(
            (x) => x.actionId === action.actionId,
          ))
      )
        return null;
      // The planner can also ask Defense about another unleased scoring
      // site. Preserve that option only if the alternate owner binds this ICE.
      const sites = strategy.sites,
        site = action.payload?.serverId;
      if (
        provider === "defense" &&
        action.payload?.placement === "ice" &&
        typeof site === "string" &&
        sites?.gate === "open" &&
        sites.cadenceOpen &&
        !sites.lease &&
        site !== sites.target &&
        sites.sites.some(
          (s) =>
            s.server === site &&
            (s.placement === "new" || s.placement === "reusable"),
        )
      ) {
        const alt = corpContext(
          input,
          candidates,
          previous,
          undefined,
          {},
          undefined,
          undefined,
          true,
          { alternativeSite: site },
        );
        if (
          (alt.domain as CorpPlanDomain).remoteProjects.some(
            (p) =>
              p.serverId === site &&
              p.need?.capability === "improve_remote_protection_path",
          ) &&
          strategicDefenseInvestments(alt, true).some(
            (a) => a.actionId === action.actionId,
          )
        )
          return null;
      }
      return review.reason;
    };
  };
}
