import type { CorpAccessPayment } from "../../runtime/corp-score-protection-assessment";

type Budget = NonNullable<ReturnType<CorpAccessPayment>>;

// Private receipts. The agenda bound can deliberately relax payment
// assumptions. Never turn such an upper bound into an actual debit.
export type RunCharge = {
  status: "measured" | "uncertain";
  runOnly: number;
  initial?: Budget;
  rezPlan: readonly { source: string; credits: number }[];
};

type Step = {
  entry: string;
  target: string;
  depth: number;
  clicks: number;
  lost: number;
  cashSpent: number;
  runOnlySpent: number | null;
  // Selected ICE for this scenario. Repeated runs share the same reserve.
  rezPlan: RunCharge["rezPlan"];
  pools?: {
    breaker: number;
    nonNoisy: number;
    killer: number;
    hosted: number;
  };
  consumed: readonly string[];
  disabled: readonly string[];
  lastRunOnly: boolean;
};

function pools(b: Budget) {
  return {
    breaker: b.icebreakerCredits,
    nonNoisy: b.nonNoisyIcebreakerCredits,
    killer: b.killerCredits,
    hosted: Object.values(b.hostedIcebreakerCreditsByBreakerInstanceId).reduce(
      (a, n) => a + n,
      0,
    ),
  };
}

type Line = {
  preparationClicks: number;
  income: number;
  steps: Step[];
  creditsLeft: number;
  clicksLeft: number;
  maximum: number;
  exposure: number;
};
export type RunLine = Readonly<Line>;
// One conditional quote per physical entrance and preparation. An empty
// selection is meaningful. Neither eligibility nor a budget is a rez.
export type RezScenario = {
  server: string;
  preparationClicks: number;
  entryCost: number;
  runnerCredits: number;
  selected: RunCharge["rezPlan"];
  stops: boolean;
};
export type RunPair = { target: string; first: number; second: number };
// Same direct route twice, conditional on an unchanged rig and target.
// The second payment starts with the first one's remaining breaker pools.
// This measures tolls, never a second claim on the same agenda.
export function recordRunPair(
  lines: RunPair[],
  target: string,
  cash: number,
  cost: number,
  pay?: CorpAccessPayment,
) {
  if (cost < 0 || cash < cost) return;
  const paid = pay?.(cash - cost);
  if (pay && (!paid || paid.paymentSupportCreditsGained)) return;
  const balance = paid ? paid.traceEligibleCredits : cash - cost;
  if (balance < cost || balance > cash) return;
  const again = pay?.(balance - cost, paid);
  if (pay && (!again || again.paymentSupportCreditsGained)) return;
  const left = again ? again.traceEligibleCredits : balance - cost;
  if (left > balance || left < 0) return;
  const prior = lines.find(s => s.target === target);
  const first = cash - balance, second = balance - left;
  if (!prior) lines.push({ target, first, second });
  else if (first + second < prior.first + prior.second) {
    prior.first = first;
    prior.second = second;
  }
}

export type RunEconomy = {
  rezScenarios?: RezScenario[];
  startingCredits: number;
  startingClicks: number;
  maximum?: Line;
  exposure?: Line;
  direct: Map<string, Line>;
  repeated?: RunPair[];
  twoClickCash?: number;
  directRd?: Line;
  repeatedRd?: Line;
  uncertain: boolean;
};

// Retain ONE whole witness per question. Earliest attainment is useful
// for tempo; it does not assert that every other attack costs as much.
export function runEconomy(startingCredits: number, startingClicks: number) {
  const result: RunEconomy = {
    startingCredits,
    startingClicks,
    direct: new Map(),
    uncertain: false,
  };
  const path: (Step | undefined)[] = [];
  let maximum = 0,
    exposure = 0;
  return {
    result,
    pop() {
      path.pop();
    },
    push(
      attack: {
        route: { entry: string; access: string; count: number };
        consumed: readonly string[];
        lastRunOnly?: true;
        charge?: RunCharge;
      },
      cash: number,
      left: number,
      clicks: number,
      lost: number,
      initial: Budget | undefined,
      paid: Budget | undefined,
      disabled: ReadonlySet<string> | undefined,
    ) {
      const charge = attack.charge;
      if (
        charge?.status !== "measured" ||
        left > cash ||
        paid?.paymentSupportCreditsGained
      ) {
        path.push(undefined);
        return;
      }
      const before = initial ?? charge.initial;
      const spent = paid && before ? pools(before) : undefined;
      if (spent && paid) {
        const after = pools(paid);
        for (const k of Object.keys(spent) as (keyof typeof spent)[])
          spent[k] -= after[k];
      }
      path.push({
        entry: attack.route.entry,
        target: attack.route.access,
        depth: attack.route.count,
        cashSpent: cash - left,
        rezPlan: charge.rezPlan,
        clicks,
        lost,
        runOnlySpent: paid
          ? charge.runOnly - (paid.credits - paid.traceEligibleCredits)
          : charge.runOnly
            ? null
            : 0,
        ...(spent ? { pools: spent } : {}),
        consumed: attack.consumed,
        disabled: disabled ? [...disabled] : [],
        lastRunOnly: !!attack.lastRunOnly,
      });
    },
    observe(
      slots: number,
      cash: number,
      left: number,
      remaining: number,
      points: number,
      expected: number,
    ) {
      const runs = path.length;
      const rd =
        runs <= 2 &&
        path.every(
          (s) => s?.entry === "rd" && s.target === "rd" && s.depth === 1,
        );
      const prep = startingClicks - slots;
      const retain = (previous?: Line) =>
        !previous ||
        prep < previous.preparationClicks ||
        (prep === previous.preparationClicks &&
          (remaining > previous.clicksLeft ||
            (remaining === previous.clicksLeft &&
              left > previous.creditsLeft)));
      const best =
        points > maximum || (points === maximum && retain(result.maximum));
      const most =
        expected > exposure ||
        (expected === exposure && retain(result.exposure));
      const head = path[0];
      const direct =
        runs === 1 &&
        head &&
        head.entry === head.target &&
        retain(result.direct.get(head.target));
      const repeat = rd && runs === 2 && retain(result.repeatedRd);
      if (points > maximum) delete result.maximum;
      if (expected > exposure) delete result.exposure;
      maximum = Math.max(maximum, points);
      exposure = Math.max(exposure, expected);
      if (path.includes(undefined)) {
        result.uncertain = true;
        return;
      }
      if (!best && !most && !direct && !repeat) return;
      const line = {
        preparationClicks: prep,
        income: cash - startingCredits,
        steps: path.slice() as Step[],
        creditsLeft: left,
        clicksLeft: remaining,
        maximum: points,
        exposure: expected,
      };
      if (best) result.maximum = line;
      if (most) result.exposure = line;
      if (direct && head) {
        result.direct.set(head.target, line);
        if (rd) result.directRd = line;
      }
      if (repeat) result.repeatedRd = line;
    },
  };
}

export type RunEconomyRecorder = ReturnType<typeof runEconomy>;
