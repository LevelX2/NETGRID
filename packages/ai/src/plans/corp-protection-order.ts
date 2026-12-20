import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpAllocationOffers } from "../corp/defense/corp-allocation-offers";
import type {
  CorpAllocationInput,
  CorpAllocationValues,
} from "./corp-allocation-evaluation";

// One opt-in simulator decision. All bindings stay on the planner side.
export type CorpProtectionOrderTrial = {
  decisionId: string;
  index: number;
  version: number;
  mode: "reference" | "deadline";
  assess: (offers: CorpAllocationOffers) => readonly {
    binding: {
      version: number;
      index: number;
      ice: string;
      centralAction: string;
      scoreAction: string;
      project: string;
      need: string;
      fort: string;
    };
    input: CorpAllocationInput;
    values: CorpAllocationValues | null;
  }[];
};
export type CorpIceFollowUp = {
  mode: "ice_follow_up";
  released: string | null;
  decision: string;
  version: number;
  income: string;
  action: string;
  agenda: string;
};
export type CorpDefenseOrderTrial =
  | CorpIceFollowUp
  | CorpProtectionOrderTrial
  | import("../simulation/corp-ice-destination").IceDestinationTrial;

export type CorpProtectionOrders = {
  mode: CorpProtectionOrderTrial["mode"];
  offers: ReturnType<CorpProtectionOrderTrial["assess"]>;
};

export function prepareProtectionOrders(
  input: AiDecisionInput,
  trial: CorpProtectionOrderTrial,
  offers: CorpAllocationOffers | undefined,
): CorpProtectionOrders {
  if (trial.mode !== "reference" && trial.mode !== "deadline")
    throw Error("corp_order:trial_binding");
  return {
    mode: trial.mode,
    offers: bindProtectionPairs(input, trial, offers),
  };
}

export function bindProtectionPairs(
  input: AiDecisionInput,
  trial: Omit<CorpProtectionOrderTrial, "mode">,
  offers: CorpAllocationOffers | undefined,
) {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.pendingChoice ||
    trial.decisionId !== input.decisionId ||
    trial.index !== input.actionNumber ||
    trial.version !== input.playerView.stateVersion ||
    !offers ||
    offers.index !== trial.index ||
    offers.version !== trial.version ||
    typeof trial.assess !== "function"
  )
    throw Error("corp_order:trial_binding");
  const eligible = trial
    .assess(offers)
    .filter(({ binding: b, input: facts }) => {
      const z = offers.centers.find(
        (c) =>
          c.ice === b.ice &&
          c.action === b.centralAction &&
          c.facts === facts.central,
      );
      const w = offers.scores.find(
        (s) =>
          s.ice === b.ice &&
          s.action === b.scoreAction &&
          s.project === b.project &&
          s.need === b.need &&
          s.fort === b.fort &&
          s.facts === facts.score,
      );
      if (!z || !w || b.index !== trial.index || b.version !== trial.version)
        throw Error("corp_order:offer_binding");
      return z.independent && w.independent;
    });
  return eligible;
}

type Pair = CorpProtectionOrders["offers"][number];

// Joint cost is additive only for two independent paid stops. Existing
// reserves cover the score bill, they must not be added to it a second time.
function jointBudget(input: AiDecisionInput, pair: Pair) {
  const { score: w, central: z } = pair.input;
  const { own } = input.playerView;
  const t = w.timing;
  if (
    !t ||
    w.scoreCredits === null ||
    w.advanceClicks === null ||
    !w.newFort ||
    !w.installClicks ||
    !z.installClicks ||
    z.effect !== "satisfied" ||
    z.threat !== "material" ||
    w.accessAfter.numerator !== 0 ||
    z.accessAfter.numerator !== 0 ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    [z, w].some(
      (p) =>
        p.creditsLeft !== own.credits - p.installCredits - p.rezCredits ||
        p.clicksLeft !== own.clicks - p.installClicks,
    )
  )
    return;
  const left = own.clicks - w.installClicks - z.installClicks;
  const credits =
    own.credits -
    w.installCredits -
    w.rezCredits -
    z.installCredits -
    z.rezCredits;
  const afterInstall = left - t.agendaClicks;
  const now = Math.min(afterInstall, t.maximumNow);
  const due = Math.max(0, t.advancesRequired - t.guaranteedNext);
  const reserve = Math.max(w.reserveCredits, w.scoreCredits + t.agendaCredits);
  if (credits < reserve || left < w.reserveClicks || now < due) return;
  return {
    creditsAfterRez: credits,
    reserve,
    clicksAfterAgenda: afterInstall,
    advancesDueNow: due,
    advancesNext: t.guaranteedNext,
  };
}

// Only order two equally urgent installations. Never relax the score owner,
// the opening, Engine tie selection, a commitment or the last answer.
export function protectionOrder(
  input: AiDecisionInput,
  trial: CorpProtectionOrders,
  params: {
    project: string;
    need: string;
    scoreAction: string;
    centralAction: string;
    fort: string;
  },
) {
  const pair = trial.offers.find(
    ({ binding: b }) =>
      b.project === params.project &&
      b.need === params.need &&
      b.scoreAction === params.scoreAction &&
      b.centralAction === params.centralAction,
  );
  if (!pair) return;
  const { binding: b, values } = pair;
  const budget = jointBudget(input, pair);
  if (!budget) return;
  const ice = input.playerView.own.gripOrHq.find((c) => c.instanceId === b.ice);
  if (
    !ice?.known ||
    !ice.definitionId ||
    b.version !== input.playerView.stateVersion ||
    b.index !== input.actionNumber ||
    pair.input.central.fort !== params.fort ||
    b.fort !== "new_remote"
  )
    throw Error("corp_order:pair_binding");
  const other = trial.offers.find(
    ({ binding: s, input: x }) =>
      s.version === b.version &&
      s.index === b.index &&
      s.ice !== b.ice &&
      s.project === b.project &&
      s.need === b.need &&
      s.fort === b.fort &&
      x.central.fort === params.fort &&
      input.playerView.own.gripOrHq.some(
        (c) =>
          c.known &&
          c.instanceId === s.ice &&
          c.definitionId === ice.definitionId,
      ) &&
      s.centralAction !== b.centralAction &&
      s.scoreAction !== b.scoreAction &&
      x.central.installClicks === pair.input.central.installClicks &&
      x.central.installCredits === pair.input.central.installCredits &&
      x.central.rezCredits === pair.input.central.rezCredits &&
      x.score.installClicks === pair.input.score.installClicks &&
      x.score.installCredits === pair.input.score.installCredits &&
      x.score.rezCredits === pair.input.score.rezCredits,
  );
  if (!other || !jointBudget(input, other)) return;
  if (
    !values ||
    !Number.isFinite(values.score) ||
    !Number.isFinite(values.central)
  )
    throw Error("corp_order:missing_evaluation");
  const preference =
    values.central === values.score
      ? "tie"
      : values.central > values.score
        ? "central"
        : "score";
  return {
    mode: trial.mode,
    preference,
    values,
    budget,
    ice: b.ice,
    secondIce: other.binding.ice,
    central: params.fort,
    centralFirst: trial.mode === "deadline" && preference === "central",
  };
}
