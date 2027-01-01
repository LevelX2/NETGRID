import type { CorpTurnOption } from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { readPlanReview } from "../runtime/maestro-review";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";
import { projectedVirusWindow } from "../corp/virus-pressure/virus-outlook";
import { punishWindow } from "../corp/punish/punish-outlook";
import { corpHandDomainRouteClaims } from "../corp/hand-management/hand-draw-arbitration";
import { strategicRole } from "../plans/corp-strategic-offers";
import {
  corpDefensePlanningPortfolio,
  strategicDefenseInvestments,
} from "../corp/defense/defense-plan-module";
import { exposedAgendaLayer } from "../corp/defense/ice-layer-review";
import { exposedAgendaInstall } from "../corp/score/score-install-at-risk";
import { contestedScoreCandidates } from "../corp/score/score-discovery";
import { corpCandidateIsScoreAccelerationSupport } from "../corp/score/score-project-signals";
import { contestedScoreFrame, corpContext } from "../runtime/plan-first/corp";
import { compareFinalAgendaPlans } from "./corp-plan-competition";
import { compareFundedDefense } from "./corp-funded-window";
import { fixedIncome } from "./corp-funding-paths";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import {
  inspectInstallation,
  observeIceInstall,
} from "../plans/corp-installation-review";
import { reviewIceLayer, centralCover } from "../corp/defense/ice-layer-review";
import type { CorpPlanDomain } from "../plans/corp-tactical-plan-contracts";
import { projectedCompletion } from "../plans/corp-turn-completion";
import type { PlanCheck } from "../plans/corp-position-search";

function exact(
  actions: readonly LegalAction[],
  step: Pick<CorpTurnOption, "matches">,
) {
  const hits = actions.filter(step.matches);
  if (hits.length !== 1) throw Error("corp_projection:action_binding");
  return hits[0]!;
}

export function projectedPlanReview(
  current: AiDecisionInput,
  position: (
    head: string,
    path: Parameters<PlanCheck>[1],
  ) => ReturnType<typeof readPlanReview>,
  defenseVariants: boolean,
  contestedDiscount?: number,
  developAgenda = false,
): PlanCheck {
  const previous = residentPlanPortfolioSnapshot(current);
  // Owner checks of the very same node share this one private read. A
  // different head or path must obtain its own native position.
  let last:
    | {
        head: string;
        path: Parameters<PlanCheck>[1];
        input: ReturnType<typeof readPlanReview>;
      }
    | undefined;
  const read = (...args: Parameters<PlanCheck>) => {
    const [head, path, view] = args;
    const input =
      last?.head === head && last.path === path
        ? last.input
        : position(head, path);
    if (
      view.stateVersion !== input.playerView.stateVersion ||
      view.own.credits !== input.playerView.own.credits ||
      view.own.clicks !== input.playerView.own.clicks
    )
      throw Error("corp_projection:view_binding");
    last = { head, path, input };
    return input;
  };
  function owners(input: ReturnType<typeof read>) {
    const view = input.playerView;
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
      developAgenda
        ? {
            developAgenda: true,
            compareDefense: contestedDiscount === undefined
              ? undefined
              : compareFundedDefense(contestedDiscount),
          }
        : undefined,
    );
    return { candidates, strategy, context };
  }
  const inspect: PlanCheck = (head, path, view) => {
    const input = read(head, path, view);
    const { candidates, strategy, context } = owners(input);
    const domain = context.domain as CorpPlanDomain;
    const claims = corpHandDomainRouteClaims(domain);
    function hasPriorityDefense() {
      const defense = corpDefensePlanningPortfolio(
        context,
        domain.defenseNeeds,
        domain.centralDefenseAllocation,
      );
      return (
        defense.actions.size > 0 &&
        ["P1", "P2", "P3"].includes(defense.band.priorityClass)
      );
    }
    return (step, provider, recordIce, compareWithHold) => {
      const action = exact(input.legalActions, step);
      const claimed = claims.some(
        (r) =>
          r.readiness === "executable_now" &&
          r.actionIds?.includes(action.actionId) &&
          strategicRole(r.ownerModuleId) === provider,
      );
      // Several operation targets can have the same source, site and
      // price. Only an exact current route can own this particular variant.
      if (action.type === "play_operation" && step.acceleration) {
        const support = candidates.find(c => c.actionId === action.actionId);
        const capacity = support?.actionCapacityProjection;
        return provider === "score" && support &&
          corpCandidateIsScoreAccelerationSupport(support) &&
          capacity?.kind === "immediate_unrestricted_gain" &&
          capacity.netCurrentTurnActionDelta > 0 &&
          capacity.reliability === "guaranteed" &&
          support.costProfile.costKnownStatus === "known"
          ? null : "no_current_acceleration";
      }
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
        if (
          developAgenda &&
          contestedDiscount !== undefined &&
          project?.phase === "advance_agenda" &&
          view.own.clicks === 1
        ) {
          const [binding] = contestedScoreCandidates(
            input,
            [project],
            "development",
          );
          if (binding?.actionId === action.actionId) {
            const frame = contestedScoreFrame(
              input,
              candidates,
              previous,
              undefined,
              binding,
            );
            if (frame && frame.project.agendaInstanceId === action.source)
              return hasPriorityDefense() ? "contested_priority" : null;
          }
        }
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
      const review = inspectInstallation(context, action, provider, strategy.resources?.campaigns);
      if (
        step.openingScore &&
        provider === "defense" &&
        action.payload?.placement === "ice" &&
        action.payload.serverId === "new_remote"
      ) {
        // A delegated score site needs its own bound route. It does not
        // require an unrelated remote prebuild project to exist.
        const defense = corpDefensePlanningPortfolio(
          context,
          domain.defenseNeeds,
          domain.centralDefenseAllocation,
        );
        const projects = domain.defenseNeeds.filter(
          (s) =>
            s.kind === "score_protection_install" &&
            s.delegatedPriorityClass === "P4" &&
            s.serverId === "new_remote" &&
            s.actionId === action.actionId,
        );
        if (
          projects.length &&
          ((defense.actions.has(action.actionId) &&
            defense.signals.some((s) => projects.includes(s))) ||
            strategicDefenseInvestments(
              context,
              false,
              undefined,
              undefined,
              false,
              "opening",
            ).some(
              (a) =>
                a.actionId === action.actionId &&
                projects.some((p) => p.defenseId === a.defenseId),
            ))
        )
          return null;
        return "missing_score_defense";
      }
      if (
        recordIce &&
        provider === "defense" &&
        action.payload?.placement === "ice"
      )
        recordIce(observeIceInstall(context, action));
      if (review.stage === "route") return null;
      if (
        provider === "defense" &&
        step.exposedRecipient &&
        exposedAgendaLayer(context, review, step.exposedRecipient)
      )
        return null;
      if (
        step.exposedInstall &&
        provider === "score" &&
        exposedAgendaInstall(input, domain.scoreProjects, action)
      )
        return null;
      if (
        contestedDiscount !== undefined &&
        compareWithHold &&
        provider === "score" &&
        ((current.playerView.own.clicks === 2 && !path.length) ||
          (developAgenda && path.length > 0)) &&
        view.own.clicks === 1
      ) {
        const binding = contestedScoreCandidates(
          input,
          domain.scoreProjects,
          developAgenda ? "development" : false,
        ).find((b) => b.actionId === action.actionId);
        if (!binding) return review.reason;
        const frame = contestedScoreFrame(
          input,
          candidates,
          previous,
          undefined,
          binding,
        );
        const need = frame?.project.protectionNeed;
        if (
          !frame ||
          !need ||
          need.targetServerId !== action.payload?.serverId ||
          frame.project.agendaInstanceId !== action.source ||
          inspectInstallation(frame.variant, action, provider, undefined).stage !== "route"
        )
          return review.reason;
        // A projected opportunity may not borrow a mandatory defense click.
        if (hasPriorityDefense()) return "contested_priority";
        const project = {
          input,
          agenda: action.source,
          target: need.targetServerId,
          maximum: need.objective.maximumRunnerAccessSuccessProbability,
        };
        // Use only the reached holds after this same receipt or ICE.
        // The actual last click must still rebind and compete.
        compareWithHold((end, alternatives, observe) => {
          const holds = alternatives.flatMap(({ step, end }) => {
            const a = exact(input.legalActions, step);
            if (
              a.type === "gain_credit" ||
              (developAgenda && end.known && end.activation === "payout") ||
              (a.type === "install_card" && a.payload?.placement === "ice") ||
              (a.type === "play_operation" &&
                input.playerView.own.gripOrHq.some(
                  (c) => c.instanceId === a.source && fixedIncome(c),
                ))
            )
              return [{ end, gain: a.type === "gain_credit" }];
            return [];
          });
          const reference = holds.findIndex((h) => h.gain);
          if (reference < 0) return "contested_no_hold";
          const comparison = compareFinalAgendaPlans(
            project,
            [
              ...holds.map(({ end }, index) => ({
                index,
                end,
                project: undefined,
              })),
              { index: holds.length, end, project },
            ],
            reference,
            contestedDiscount,
            true,
            true,
            developAgenda,
          );
          if (observe && comparison.rows) {
            const placed = comparison.rows[holds.length]!;
            observe({
              scope: "same_copy",
              ...("risk" in comparison && comparison.risk
                ? { risk: comparison.risk.reason }
                : {}),
              install: placed.total,
              bestHold: Math.max(...comparison.rows.slice(0, holds.length).map((r) => r.total)),
              ...(placed.schedule ? { schedule: placed.schedule } : {}),
            });
          }
          if (comparison.reason !== "change")
            return "contested_" + comparison.reason;
          return comparison.leaders[0] === holds.length
            ? null
            : "contested_better_hold";
        });
        return null;
      }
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
  inspect.completion = (...args) => {
    const input = read(...args);
    return projectedCompletion(
      input,
      () => owners(input).context.actionDispositions ?? [],
    );
  };
  inspect.virus = (...args) => projectedVirusWindow(read(...args));
  inspect.punish = (...args) => punishWindow(read(...args));
  return inspect;
}
