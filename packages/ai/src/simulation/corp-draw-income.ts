import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { CorpTurnStep } from "@netgrid/engine";
import type { LegalAction, PlayerView } from "@netgrid/shared";
import { exactImmediateCreditGainAmount } from "../actions/action-effect-classification";
import { quoteCorpAction } from "./corp-action-quote";
import {
  bestDrawOption,
  priceProtectionDraw,
  type Components,
  type DrawOptions,
} from "./corp-draw-linear";
import type { ordinaryDrawSamples } from "./corp-draw-samples";

type Branch = NonNullable<
  ReturnType<typeof ordinaryDrawSamples>[number]["branch"]
>;
type Step = Extract<CorpTurnStep, { known: true }>;
export type Redraw = Extract<
  ReturnType<ReturnType<Branch["redraw"]>["next"]>["value"],
  { status: "known" }
>;
type AfterDraw = (result: Redraw) => DrawOptions;
type Linear = ReturnType<typeof priceProtectionDraw>;
const unknown = (reason: string) => ({ status: "open" as const, reason });
const unresolved = (reason: string): DrawOptions => [
  { lane: "play_operation", price: unknown(reason) },
];

// Re-choose the location only after new cards become visible. Choosing whether
// to play the operation is an EARLIER decision against this single mean.
function evaluateRedraw(
  branch: Branch,
  action: LegalAction,
  draws: number,
  receipt: (own: PlayerView["own"]) => boolean,
  afterDraw: AfterDraw,
) {
  let total = 0,
    reduced = 0,
    weight = 0,
    combinations = 0,
    holdRequiresDiscard = 0;
  let components: Components | null | undefined;
  for (const result of branch.redraw(action, draws)) {
    if (result.status === "open") return result;
    if (!receipt(result.view.own)) return unknown("operation_effect");
    const options = afterDraw(result);
    if (result.view.own.gripOrHq.length > result.view.own.maxHandSize)
      holdRequiresDiscard += result.weight;
    const full = bestDrawOption(options);
    if (full.status === "open") return full;
    const control = bestDrawOption(options, true);
    if (control.status === "open") return control;
    const w = result.weight;
    weight += w;
    combinations++;
    total += full.total * w;
    reduced += control.total * w;
    if (!full.components) components = null;
    if (components !== null && full.components) {
      const first = components === undefined;
      components ??= { ...full.components };
      for (const key of Object.keys(components) as (keyof Components)[])
        components[key] =
          (first ? 0 : components[key]) + w * full.components[key];
    }
  }
  const n = branch.input.playerView.own.stackOrRdCount;
  if (
    !weight ||
    weight !== (draws === 1 ? n : n * (n - 1)) ||
    components === undefined
  )
    throw Error("corp_draw:income_population");
  if (components)
    for (const key of Object.keys(components) as (keyof Components)[])
      components[key] /= weight;
  return {
    status: "expected" as const,
    at: "conditional" as const,
    weight,
    combinations,
    holdRequiresDiscard,
    total: total / weight,
    withoutThreat: reduced / weight,
    components,
  };
}

export function drawnIncome(
  branch: Branch,
  id: string,
  afterCash: (step: Step) => DrawOptions,
  afterDraw: AfterDraw,
) {
  const { input, forecast } = branch;
  const { own } = input.playerView;
  const card = own.gripOrHq.find((c) => c.instanceId === id);
  if (
    !card?.known ||
    card.type !== "operation" ||
    card.definitionId === undefined
  )
    return;
  const abilities = planningCardByDefinitionId(card.definitionId)?.engine
    .abilities;
  const offers = input.legalActions.filter(
    (a) => a.type === "play_operation" && a.source === id,
  );
  if (
    !abilities?.some(
      (a) =>
        a.kind === "on_play" &&
        a.effects.some(
          (e) => e.kind === "gain_credits" && e.recipient !== "runner",
        ),
    ) &&
    !offers.some(
      (a) =>
        a.payload?.gainCreditsAmount !== undefined ||
        a.payload?.gainedCredits !== undefined,
    )
  )
    return;
  if (!offers.length)
    return {
      status: "unavailable" as const,
      reason: "no_operation_offer",
      options: [] as DrawOptions,
    };
  const problem = (reason: string) => ({
    ...unknown(reason),
    options: unresolved(reason),
  });
  const action = offers[0]!;
  if (offers.length !== 1) return problem("ambiguous_operation");
  if (
    action.expiresAtStateVersion !== forecast.version ||
    action.choiceRequirements?.length
  )
    return problem("operation_binding");
  let step: CorpTurnStep | undefined;
  const quote = quoteCorpAction(
    input,
    action,
    () => (step = forecast.start(action.actionId)),
  );
  const gross = exactImmediateCreditGainAmount(action);
  if (
    !quote ||
    !step ||
    quote.sourceKind !== "visible_hq_operation" ||
    quote.payment !== "quoted_current_offer" ||
    quote.required.credits === null ||
    !gross ||
    quote.required.clicks <= 0 ||
    quote.required.clicks > own.clicks ||
    quote.required.credits > own.credits ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => k !== "credits" && k !== "clicks"),
    )
  )
    return problem("operation_quote");
  const { clicks, credits: cost } = quote.required;
  const draws = quote.effects.offeredGrossDraw;
  const terms = { clicks, cost, gross, draws, boundary: quote.boundary };
  const open = (reason: string) => ({ ...terms, ...problem(reason) });
  const net = gross - cost;
  const receipt = (after: PlayerView["own"]) =>
    after.credits === own.credits + net &&
    after.clicks === own.clicks - clicks &&
    !after.installRezOnlyCredits &&
    after.maxHandSize === own.maxHandSize &&
    after.agendaPoints === own.agendaPoints &&
    after.stackOrRdCount === own.stackOrRdCount - (draws ?? 0) &&
    after.gripOrHq.length === own.gripOrHq.length - 1 + (draws ?? 0) &&
    !after.gripOrHq.some((c) => c.instanceId === id) &&
    own.gripOrHq.every(
      (c) =>
        c.instanceId === id ||
        after.gripOrHq.some((k) => k.instanceId === c.instanceId),
    );
  let options: DrawOptions;
  if (step.known) {
    if (step.terminal || draws || !receipt(step.view.own))
      return open("operation_effect");
    options = afterCash(step);
  } else {
    if (step.reason !== "information_boundary" || !draws)
      return open(step.reason);
    if (
      !abilities?.some(
        (a) =>
          a.kind === "on_play" &&
          a.effects.every(
            (e) =>
              (e.kind === "draw_cards" || e.kind === "gain_credits") &&
              e.recipient !== "runner",
          ),
      )
    )
      return open("operation_mixed_effects");
    const price = evaluateRedraw(branch, action, draws, receipt, afterDraw);
    if (price.status === "open") return open(price.reason);
    options = [{ lane: "play_operation", price }];
  }
  return {
    ...terms,
    status: "known" as const,
    net,
    cashAfter: own.credits + net,
    clicksLeft: own.clicks - clicks,
    options,
  };
}

export type IncomeCase = NonNullable<ReturnType<typeof drawnIncome>> & {
  definitionId: number;
  copies: number;
};

// Preserve the original ICE-only control. Reprice the same population with
// deterministic cash first and then with optional draw-and-gain effects.
export function compareIncome(base: Linear, operations: IncomeCase[]) {
  const byId = new Map(operations.map((o) => [o.definitionId, o]));
  function run(redraw: boolean) {
    const groups = base.cases.map(({ definitionId, copies, options }) => {
      const op = byId.get(definitionId);
      const include = op && (redraw || !("draws" in op && op.draws));
      return {
        definitionId,
        copies,
        options: include ? [...options, ...op.options] : options,
      };
    });
    return priceProtectionDraw(base.remaining, base.creditOptions, groups);
  }
  function summary(row: Linear) {
    const {
      cases: _cases,
      creditOptions: _offers,
      credit: _credit,
      ...score
    } = row;
    return {
      ...score,
      change:
        row.status === "known" && base.status === "known"
          ? row.margin - base.margin
          : null,
    };
  }
  const full = run(true);
  const cases = full.cases.flatMap(({ definitionId, choice, options }, i) => {
    const op = byId.get(definitionId);
    if (!op) return [];
    const keep = base.cases[i]!.choice;
    const gain =
      choice.status === "known" && keep.status === "known"
        ? choice.total - keep.total
        : null;
    return [{ ...op, options, keep, choice, gain }];
  });
  return { ...summary(full), cashOnly: summary(run(false)), cases };
}
