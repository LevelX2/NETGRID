import type { ActionType } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import { planInstanceIdForProposal } from "../plans/plan-instance";
import type {
  CorpScoreFundingMilestone,
  CorpScorePhase,
} from "../plans/corp-score-contracts";
import type { CorpEconomyNeedSignal } from "../corp/economy/economy-types";
import type { CorpDefenseSignal } from "../plans/corp-defense-contracts";
import type { RemoteProtectionTarget } from "../remote-doctrine-profile";
import type { CorpOfferGoal } from "./corp-offer-deck";
import type { CorpResourceTrace } from "../plans/corp-resource-probe";
import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";

export type CorpOfferDomain = Required<Omit<CorpStrategyProbe, "independentActions">> & Pick<CorpStrategyProbe, "independentActions">;
type KnownBudget = Extract<
  CorpResourceTrace["scans"][number]["routes"][number]["budget"],
  { knowledge: "known" }
>;
type Income = CorpResourceTrace["income"][number];

type Purpose =
  | {
      module: "corp.score_agenda";
      installation: CorpResourceTrace["steps"][number]["installation"];
      milestone: CorpScorePhase;
      points: number;
      closeout: boolean;
      deadlinePressure: boolean | null;
      protected: boolean | null;
      feasible: boolean;
    }
  | {
      module: "corp.establish_scoring_remote";
      installations: NonNullable<
        CorpResourceTrace["steps"][number]["installation"]
      >[];
      milestone: "assess" | "protect" | "fund_rez" | "ready" | "lease";
      band: RemoteProtectionTarget;
      retained: boolean;
      capacity: Extract<
        CorpOfferDomain["sites"],
        { gate: "open" }
      >["sites"][number]["capacity"];
      placement: "new" | "lease" | "reusable" | "occupied" | "uncertified";
      cadenceOpen: boolean;
      access: "blocked" | "reachable" | "conditional" | "unknown" | null;
    }
  | {
      module: "corp.defend_servers";
      milestone: CorpDefenseSignal["phase"];
      effect: KnownBudget["effect"] | null;
      funded: boolean | null;
      accessAfter: KnownBudget["accessAfter"] | null;
      threat: NonNullable<CorpOfferDomain["central"]["hq"]>["threat"] | null;
    }
  | {
      module: "corp.economy";
      milestone: CorpEconomyNeedSignal["kind"];
      phase: Income["phase"];
      netGain: number | null;
      target: number | null;
      restricted: boolean;
    };

// A proposal is not an executable route. null means no evidence at this
// horizon. The first step can be included in the conversion/defense budget.
export type CorpPlanOffer = {
  purpose: Purpose;
  destination:
    | "hq"
    | "rd"
    | "archives"
    | "existing_remote"
    | "new_remote"
    | null;
  beneficiary: NonNullable<Income["parent"]>["module"] | null;
  deckGoals: readonly CorpOfferGoal[];
  deadline: CorpScoreFundingMilestone["deadline"] | null;
  step: {
    type: ActionType;
    cost: { clicks: number; credits: number } | null;
  } | null;
  budget: {
    conversion: {
      credits: number | null;
      advanceClicks: number | null;
      sameTurn: { credits: number; clicks: number } | null;
    } | null;
    rezCredits: number | null;
    creditGap: number | null;
    clickGap: number | null;
    reserve: {
      credits: number | null;
      clicks: number | null;
      beforeNextTurn: number | null;
    } | null;
    afterDefense: {
      credits: number;
      clicks: number;
      preservesCredits: boolean;
      preservesClicks: boolean;
    } | null;
  };
  risk: "unquoted" | "access" | "funding" | "slot" | "conversion" | "income";
  conditions: readonly (
    | "obtain_quote"
    | "protect"
    | "finance"
    | "find_step"
    | "confirm_slot"
    | "confirm_progress"
    | "revalidate"
  )[];
};

export type OfferBinding = {
  leaseProject?: string;
  project: string | null;
  need: string | null;
  parent: { module: string; plan: string; need: string } | null;
  agenda: string | null;
  fort: string | null;
  actionId: string | null;
};

export type OfferTrace = {
  stage:
    | "score_discovery"
    | "score_reconciliation"
    | "remote_site"
    | "central_scan"
    | "protection_scan"
    | "defense_service"
    | "economy_demand"
    | "economy_route";
  outcome: "retained" | "removed" | "waiting" | "uncertified" | "unresolved";
  reason: string;
  quoteFailure?: { source: "engine" | "reserve"; reason: string };
  consolidation?: "same_project";
  /** Private index into discovered Score claims. Same project and first
   * command can describe both ordinary development and a conversion. */
  scoreOrigin?: number;
  /** Local index into the observed services, distinct from an offer of the same action. */
  defenseService?: number;
};

export type OfferRow = {
  facts: CorpPlanOffer;
  binding: OfferBinding;
  trace: OfferTrace;
};

export function destination(fort: string | null): CorpPlanOffer["destination"] {
  if (
    fort === null ||
    fort === "hq" ||
    fort === "rd" ||
    fort === "archives" ||
    fort === "new_remote"
  )
    return fort;
  return isRemoteServerId(fort) ? "existing_remote" : null;
}

export function supportParent(
  module: "corp.score_agenda" | "corp.establish_scoring_remote",
  project: string,
  need: string,
) {
  return {
    module,
    plan: planInstanceIdForProposal({ moduleId: module, dedupeKey: project }),
    need,
  };
}

export function offerStep(domain: CorpOfferDomain, actionId: string | null) {
  if (actionId === null) return null;
  const step = domain.resources.steps.find((s) => s.actionId === actionId);
  if (!step || step.version !== domain.resources.allocation.version)
    throw Error("corp_offers:step_binding");
  return { type: step.type, cost: step.cost };
}
