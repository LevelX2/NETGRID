import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { currentLegalActionsById } from "../actions/current-legal-action";
import type { CorpTurnForecast } from "@netgrid/engine";
import {
  positionContinuation,
  type CorpPositionOutlook,
} from "./corp-position-search";
import type {
  CorpStrategicRole,
  CorpStrategySources,
  Frozen,
} from "./corp-strategic-offers";
import type { TurnRemainderSearchLine } from "./turn-remainder-search";
import {
  turnPlanningFingerprint,
  type ObservedTurnPlanAction,
} from "./turn-planning-contracts";

type Start = {
  role: CorpStrategicRole;
  site: string | null;
  type: string;
  source: string;
};

type FortGoal = {
  site: string;
  ice: readonly string[];
  earlier: number;
  earlierScores: number;
  earlierIncome: number;
  cards: number;
};

// Private evidence for one comparison. Historical prices are not inputs to
// ranking: next turn-end prices have a different starting point.
export type CorpFreeForecast = {
  head: string;
  position: string;
  step: string;
  goal: Start;
  claims: ReturnType<typeof campaignTerms>;
  expected: {
    points: number;
    free: number;
    exposure: number;
    maximum: number;
    fort?: FortGoal & {
      deadlines: { definitionId: number; prepared: number }[];
    };
  };
  alternatives: Start[];
};

type Offer = {
  binding: { action: string; site: string | null };
  option: { role: CorpStrategicRole };
};
type StrategyInput = CorpStrategySources["input"];

// Keep only side-safe fingerprints. The projected command itself never
// enters the portfolio. A fresh, unique native binding must exist next time.
function positionKey(
  view: Omit<StrategyInput["playerView"], "legalActions" | "publicEvents">,
) {
  // Placement and rez planning depend on the kind of projection. Recheck
  // both live, including prices, before a forecast can break a tie.
  return turnPlanningFingerprint("corp-position", {
    ...view,
    servers: view.servers.map(
      ({
        corpRemoteRezPlanning: _rez,
        corpAgendaRootPlacement: _root,
        ...server
      }) => server,
    ),
  });
}

// Some keys include invocation details. Keep only the identity, dependency
// set and exclusions. No module scores or command identifiers cross the step.
function campaignTerms(line: TurnRemainderSearchLine) {
  return line.valueClaims.map((c) => ({
    objective: turnPlanningFingerprint("corp-objective", [
      c.ownerModuleId,
      c.objectiveKey,
      c.componentKey,
    ]),
    dependencies: turnPlanningFingerprint(
      "corp-needs",
      [...c.dependencyKeys].sort(),
    ),
    exclusive: c.aggregationMode === "exclusive",
    conflicts: c.conflictKeys.map((k) =>
      turnPlanningFingerprint("corp-conflict", k),
    ),
  }));
}

// Another owner can preserve the same opportunity. A changed parent need
// or an exclusive new use of its resources cannot confirm the old forecast.
export function compatibleCampaign(
  hint: CorpFreeForecast,
  next: TurnRemainderSearchLine,
) {
  return !campaignTerms(next).some((current) =>
    hint.claims.some((prior) =>
      current.objective === prior.objective
        ? current.dependencies !== prior.dependencies
        : (current.exclusive || prior.exclusive) &&
          current.conflicts.some((k) => prior.conflicts.includes(k)),
    ),
  );
}

export function projectedTie(
  input: StrategyInput,
  forecast: CorpTurnForecast | undefined,
  entries: readonly Offer[],
  line: TurnRemainderSearchLine,
  index: number,
  outlook?: Frozen<CorpPositionOutlook>,
  f?: FortGoal & {
    deadlines: readonly {
      definitionId: number;
      earlier: boolean;
      prepared: number | null;
    }[];
  },
): CorpFreeForecast | undefined {
  const chosen = entries[index]!;
  const action = chosen.binding.action;
  if (
    !forecast ||
    !outlook ||
    outlook.stop !== "turn_complete" ||
    outlook.limited ||
    outlook.steps.length < 2
  )
    return;
  const [first, next, third] = outlook.steps;
  // Future rez and withdrawal commands may be missing from the shared
  // remainder. Revalidate each measured step on the same source, one
  // decision at a time. A rez alone is not evidence of income.
  const activatePool =
    first!.type === "install_card" &&
    next!.type === "rez_card" &&
    third?.activation === "payout";
  const collect =
    (first!.type === "rez_card" || first!.activation === "payout") &&
    next!.activation === "payout";
  const ordinary =
    ["install_card", "gain_credit", "advance_card", "play_operation"].includes(
      first!.type,
    ) && ["install_card", "gain_credit", "advance_card"].includes(next!.type);
  if (!ordinary && !activatePool && !collect) return;
  const step = forecast.start(action);
  if (
    !step.known ||
    step.terminal ||
    step.view.stateVersion !== input.playerView.stateVersion + 1
  )
    return;
  const path = positionContinuation(outlook);
  const { source, server } = path[0]!;
  const actions = currentLegalActionsById(input);
  if (
    ((activatePool || collect) && actions.get(action)!.source !== source) ||
    (activatePool && path[1]!.source !== source)
  )
    return;
  const same = step.continuations.filter(
    (a) =>
      a.type === next!.type &&
      a.source === source &&
      a.server === server &&
      a.clicks === next!.clicks &&
      a.credits === next!.credits,
  );
  if (same.length !== 1 || !outlook.after.attack) return;
  const describe = ({ binding, option }: Offer): Start => {
    const move = actions.get(binding.action)!;
    return {
      role: option.role,
      type: move.type,
      source: move.source,
      site: binding.site,
    };
  };
  const fort =
    f && f.earlier > 0
      ? {
          site: f.site,
          ice: [...f.ice],
          earlier: f.earlier,
          earlierScores: f.earlierScores,
          earlierIncome: f.earlierIncome,
          cards: f.cards,
          deadlines: f.deadlines.flatMap((d) =>
            d.earlier && d.prepared !== null
              ? [{ definitionId: d.definitionId, prepared: d.prepared }]
              : [],
          ),
        }
      : undefined;
  return {
    goal: describe(chosen),
    claims: campaignTerms(line),
    expected: {
      points: outlook.after.points,
      free: outlook.after.free,
      exposure: outlook.after.attack.exposure,
      maximum: outlook.after.attack.maximum,
      ...(fort ? { fort } : {}),
    },
    alternatives: entries.filter((e) => e !== chosen).map(describe),
    head: turnPlanningFingerprint("corp-head", action),
    position: positionKey(step.view),
    step: turnPlanningFingerprint("corp-next", [
      next!.type,
      source,
      server,
      next!.clicks,
      next!.credits,
    ]),
  };
}

export function revalidateForecast(
  input: StrategyInput & { observedTurnPlanAction?: ObservedTurnPlanAction },
  hint: CorpFreeForecast,
) {
  const {
    legalActions: _actions,
    publicEvents: _events,
    ...view
  } = input.playerView;
  const applied = input.observedTurnPlanAction;
  if (
    !applied ||
    applied.matchId !== input.matchId ||
    applied.side !== "corp" ||
    applied.engineSelectionKey !== undefined ||
    applied.stateVersionAfter !== view.stateVersion ||
    applied.stateVersionBefore + 1 !== view.stateVersion ||
    turnPlanningFingerprint("corp-head", applied.actionId) !== hint.head ||
    positionKey(view) !== hint.position
  )
    return;
  const moves = input.legalActions.filter(
    (a) =>
      turnPlanningFingerprint("corp-next", [
        a.type,
        a.source,
        a.payload?.serverId ?? null,
        actionClickCost(a),
        actionCreditCost(a),
      ]) === hint.step,
  );
  return moves.length === 1 ? moves[0]!.actionId : undefined;
}
