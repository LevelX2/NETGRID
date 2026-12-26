import {
  inspectInstallation,
  observeIceInstall,
  type InstallationReview,
} from "./corp-installation-review";
import type { PlanSchedulerContext } from "./plan-scheduler";
import { compareTurnEnds, preferEqualTurn } from "./corp-position-tie";
import { compareMeasuredEndings, measuredTrial } from "./corp-measured-choice";
import type { CorpStrategicInput } from "./corp-strategy-choice";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  positionContinuation,
  type CorpPositionOutlook,
  type VerifiedNext,
} from "./corp-position-search";

type Step = CorpPositionOutlook["steps"][number];
type Intent = {
  origin: number;
  offset: number;
  turn: number;
  version: number;
  balance: number;
  clicks: number;
  minimum: number;
  requiredClicks: number;
  reserve: number;
  role: string;
  fundingPurpose?: string;
  steps: readonly Step[];
  path: readonly VerifiedNext[];
};

type ReviewReason =
  | "continued"
  | "better_line"
  | "safer_tie"
  | "protected"
  | "not_offered"
  | "not_legal"
  | "new_turn"
  | "state_changed"
  | "budget_changed"
  | "different_step"
  | "incomplete"
  | "priority"
  | "observation_only"
  | "resource_mismatch"
  | "interrupted";
export type CorpPlanReview = {
  index: number;
  origin: number;
  offset: number;
  goal: string;
  type: string;
  target: string | null;
  source: string;
  cost: number;
  clicks: number;
  minimum: number;
  requiredClicks: number;
  reserve: number;
  offered: number | null;
  fresh: number | null;
  selected: number | null;
  advantage: number | null;
  reason: ReviewReason;
  matched: boolean;
  reopened: boolean;
  installation?: InstallationReview;
};

type Candidate = {
  action: LegalAction;
  role: string;
  fundingPurpose?: string;
  outlook: CorpPositionOutlook;
  cover?: ReturnType<typeof import("./corp-position-tie").centralCover>;
};
type Verdict = {
  offered: number | null;
  fresh: number;
  selected: number;
  advantage: number | null;
  reason: ReviewReason;
};
type Prior = Pick<
  Intent,
  | "turn"
  | "version"
  | "balance"
  | "clicks"
  | "minimum"
  | "requiredClicks"
  | "fundingPurpose"
  | "path"
>;

// A one-click margin covers a small reordering. New deadlines and protected
// actions are outside this comparison and always go through normal ownership.
export function compareContinuation(
  p: Prior,
  input: AiDecisionInput,
  actions: readonly LegalAction[],
  values: readonly number[],
  fresh: number,
  bind: boolean,
  complete: boolean,
  purposes?: readonly (string | undefined)[],
): Verdict {
  const v = input.playerView,
    next = p.path[0]!;
  const reject = (reason: ReviewReason): Verdict => ({
    offered: null,
    fresh,
    selected: fresh,
    advantage: null,
    reason,
  });
  if (v.turnSerial !== p.turn) return reject("new_turn");
  if (v.stateVersion !== p.version) return reject("state_changed");
  if (
    v.own.credits !== p.balance ||
    v.own.clicks !== p.clicks ||
    v.own.credits < p.minimum ||
    v.own.clicks < p.requiredClicks
  )
    return reject("budget_changed");
  const matches = input.legalActions.filter((a) => next.matches(a));
  if (matches.length > 1) throw Error("corp_position:ambiguous_continuation");
  if (!matches.length) return reject("not_legal");
  // An old money instruction must not protect the first *other* project
  // that happens to request the same legal click. Without a unique
  // revalidated recipient the current comparison decides afresh.
  const credit = matches[0]!.type === "gain_credit";
  const slots = actions.flatMap((a, i) =>
    a.actionId === matches[0]!.actionId &&
    (!credit ||
      p.fundingPurpose === undefined ||
      purposes?.[i] === p.fundingPurpose)
      ? [i]
      : [],
  );
  if (slots.length !== 1) return reject("not_offered");
  const offered = slots[0]!;
  const advantage = values[fresh]! - values[offered]!;
  if (!Number.isFinite(advantage) || advantage < 0)
    throw Error("corp_position:invalid_challenge");
  const reason = !complete
    ? "incomplete"
    : advantage > 3
      ? "better_line"
      : !bind && fresh !== offered
        ? "observation_only"
        : "continued";
  return {
    offered,
    fresh,
    selected: reason === "continued" ? offered : fresh,
    advantage,
    reason,
  };
}

function order(
  index: number,
  turn: number,
  version: number,
  c: Candidate,
): Intent | undefined {
  const o = c.outlook;
  if (o.steps.length < 2 || o.stop !== "turn_complete" || !o.after.attack)
    return;
  const path = positionContinuation(o);
  const [first, ...steps] = o.steps;
  const reserve = o.after.attack.rez;
  return advance(
    {
      origin: index,
      offset: 0,
      turn,
      version,
      balance: 0,
      clicks: 0,
      minimum: 0,
      requiredClicks: 0,
      reserve,
      role: c.role,
      ...(c.fundingPurpose ? { fundingPurpose: c.fundingPurpose } : {}),
      steps: [],
      path: [],
    },
    first!,
    steps,
    path,
  );
}

function advance(
  p: Intent,
  paid: Step,
  steps: readonly Step[],
  path: readonly VerifiedNext[],
): Intent {
  let minimum = p.reserve,
    requiredClicks = 0;
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i]!,
      prev = i ? steps[i - 1]! : paid;
    minimum = Math.max(s.credits, minimum + prev.cashAfter - s.cashAfter);
    requiredClicks = Math.max(
      s.clicks,
      requiredClicks + prev.clicksAfter - s.clicksAfter,
    );
  }
  return {
    ...p,
    offset: p.offset + 1,
    version: p.version + 1,
    balance: paid.cashAfter,
    clicks: paid.clicksAfter,
    minimum,
    requiredClicks,
    steps,
    path,
  };
}

// One session per simulated game. Only the current scheduler may bind an
// executable command. A speculative path becomes an order after confirmation.
export class CorpPositionPlan {
  private pending: Intent | undefined;
  private staged:
    | undefined
    | { index: number; action: string; verdict?: Verdict; order?: Intent };
  readonly reviews: CorpPlanReview[] = [];
  constructor(
    private readonly bind: boolean,
    private readonly measuredAt?: number,
  ) {}
  private reopened = false;
  installation?: InstallationReview;
  inspect(
    context: PlanSchedulerContext,
    observation?: import("./corp-decision-observation").CorpDecisionObservation,
    campaigns?: readonly import("../corp/economy/campaign-review").CampaignCheck[],
  ) {
    const { input } = context;
    const id = this.requested(input);
    if (!id) return;
    const action = input.legalActions.find((a) => a.actionId === id)!;
    if (action.type !== "install_card") return;
    const provider = this.pending!.path[0]!.provider;
    if (!provider) throw Error("corp_position:unknown_installation_provider");
    this.installation = inspectInstallation(context, action, provider, campaigns);
    if (
      observation &&
      provider === "defense" &&
      action.payload?.placement === "ice"
    )
      observation.requestedIce = observeIceInstall(context, action);
  }
  markReopened() {
    this.reopened = true;
  }
  requested(input: AiDecisionInput) {
    const p = this.pending,
      v = input.playerView;
    if (
      !this.bind ||
      !p ||
      v.turnSerial !== p.turn ||
      v.stateVersion !== p.version ||
      p.balance !== v.own.credits ||
      p.clicks !== v.own.clicks ||
      p.minimum > v.own.credits ||
      p.requiredClicks > v.own.clicks
    )
      return;
    return input.legalActions.find((a) => p.path[0]!.matches(a))?.actionId;
  }
  compare(
    input: AiDecisionInput,
    candidates: Candidate[],
    values: number[],
    fresh: number,
    facts: CorpStrategicInput,
    reference: number,
    resolveTies = false,
    scoring?: import("./corp-decision-observation").CorpDecisionObservation["scoring"],
  ) {
    if (this.staged) throw Error("corp_position:duplicate_choice");
    const complete = candidates.every(
      ({ outlook: o }) =>
        o.stop === "game_over" ||
        (o.stop === "turn_complete" && o.after.attack),
    );
    if (resolveTies)
      fresh = preferEqualTurn(candidates, values, fresh, scoring?.ties);
    if (scoring) scoring.afterTie = fresh;
    const verdict = this.pending
      ? compareContinuation(
          this.pending,
          input,
          candidates.map((t) => t.action),
          values,
          fresh,
          this.bind,
          complete,
          candidates.map((t) => t.fundingPurpose),
        )
      : undefined;
    if (
      resolveTies &&
      verdict?.reason === "continued" &&
      verdict.advantage === 0 &&
      verdict.selected !== fresh &&
      compareTurnEnds(candidates[fresh]!, candidates[verdict.selected]!) > 0
    ) {
      verdict.selected = fresh;
      verdict.reason = "safer_tie";
    }
    if (scoring && verdict) scoring.continuation = verdict.reason;
    const incumbent = verdict?.selected ?? fresh;
    const trial =
      this.measuredAt === input.actionNumber
        ? measuredTrial(
            compareMeasuredEndings(facts, reference),
            reference,
            incumbent,
            values,
            candidates.map((c) => c.action.actionId),
            !!this.pending,
          )
        : undefined;
    const selected = trial?.target ?? incumbent;
    const c = candidates[selected]!;
    const v = input.playerView;
    if (v.turnSerial === undefined) throw Error("corp_position:turn_missing");
    const proposed = complete
      ? order(input.actionNumber, v.turnSerial, v.stateVersion, c)
      : undefined;
    this.staged = {
      index: input.actionNumber,
      action: c.action.actionId,
      ...(verdict ? { verdict } : {}),
      ...(proposed ? { order: proposed } : {}),
    };
    return { selected, trial };
  }
  applied(
    input: AiDecisionInput,
    action: LegalAction,
    credits: number,
    clicks: number,
    direct: boolean,
    block?: string | null,
  ) {
    const stage = this.staged,
      p = this.pending;
    const installation = this.installation;
    delete this.installation;
    const reopened = this.reopened;
    this.reopened = false;
    if (reopened && (!p || !stage?.verdict))
      throw Error("corp_position:missing_review");
    this.staged = undefined;
    this.pending = undefined;
    if (
      stage &&
      (!direct ||
        stage.index !== input.actionNumber ||
        stage.action !== action.actionId)
    )
      throw Error("corp_position:wrong_confirmed_head");
    const follows = (s: Step) =>
      s.cashAfter === credits && s.clicksAfter === clicks;
    if (p) {
      const step = p.steps[0]!,
        next = p.path[0]!,
        v = stage?.verdict;
      const validTurn =
        input.side === "corp" &&
        input.playerView.turnSerial === p.turn &&
        input.playerView.stateVersion === p.version;
      const exact = direct && validTurn && next.matches(action);
      const matched = exact && follows(step);
      const reason: ReviewReason =
        exact && !matched
          ? "resource_mismatch"
          : (v?.reason ??
            (!validTurn
              ? "interrupted"
              : block === "priority" || block === "bound_score"
                ? "priority"
                : !input.legalActions.some((a) => next.matches(a))
                  ? "not_legal"
                  : block === "single_purpose" && !matched
                    ? "not_offered"
                    : block
                      ? "protected"
                      : "different_step"));
      if (v?.reason === "continued" && !exact)
        throw Error("corp_position:wrong_continuation");
      this.reviews.push({
        ...(installation ? { installation } : {}),
        reopened,
        origin: p.origin,
        offset: p.offset,
        index: input.actionNumber,
        goal: p.role,
        type: step.type,
        source: next.source,
        target: next.server,
        cost: step.credits,
        clicks: step.clicks,
        minimum: p.minimum,
        requiredClicks: p.requiredClicks,
        reserve: p.reserve,
        offered: v?.offered ?? null,
        fresh: v?.fresh ?? null,
        selected: v?.selected ?? null,
        advantage: v?.advantage ?? null,
        reason,
        matched,
      });
      if (
        matched &&
        p.steps.length > 1 &&
        (v?.reason === "continued" || (!v && !p.fundingPurpose))
      ) {
        this.pending = advance(p, step, p.steps.slice(1), p.path.slice(1));
        return;
      }
    }
    if (
      stage?.order &&
      stage.order.balance === credits &&
      stage.order.clicks === clicks
    )
      this.pending = stage.order;
  }
}
