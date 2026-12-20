import type { CorpFundingOrder } from "../plans/corp-funding-orders";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";

type Credit = CorpStrategyBatch["creditUses"][number];
type Frame = CorpStrategyBatch["windows"][number];
type Next = NonNullable<Credit["next"]>;

function recipient(order: CorpFundingOrder | undefined) {
  switch (order?.kind) {
    case "score":
      return { kind: order.kind, card: order.agenda, site: order.fort };
    case "defense":
      return { kind: order.kind, card: order.ice, site: order.fort };
    case "prepare_operation":
      return { kind: order.kind, card: order.operation, site: null };
    default:
      return null;
  }
}

// A proof about the immediately following action only. An ICE installation
// does not prove a later rez. An unrelated action does not disprove a
// long-term plan. Use the actual command, never the projected continuation.
function relation(goal: ReturnType<typeof recipient>, next: Next) {
  if (!goal) return "no_card_target";
  if (!next.resolution) return "unconfirmed_step";
  if (next.type === "gain_credit") return "further_income";
  if (
    goal.kind === "prepare_operation"
      ? next.type !== "play_operation"
      : goal.kind === "defense"
        ? next.type !== "install_card" && next.type !== "rez_ice"
        : next.type !== "install_card" &&
          next.type !== "advance_card" &&
          next.type !== "score_agenda"
  )
    return "different_step";
  if (!goal.card || !next.source) return "unconfirmed_step";
  if (goal.card !== next.source) return "different_card";
  if (goal.kind !== "prepare_operation") {
    if (!goal.site || !next.fort) return "unconfirmed_site";
    if (goal.site !== next.fort) return "different_site";
  }
  return "target_action";
}

function inspectCredit(credit: Credit, frame: Frame, next?: Frame) {
  const orders = frame.domain?.search.heads.filter(
    (h) => h.candidate === credit.applied,
  );
  const head = orders?.[0];
  const use = credit.uses.filter((u) => u.candidate === credit.applied);
  if (
    !head ||
    orders?.length !== 1 ||
    use.length !== 1 ||
    head.actionId !== credit.actionId ||
    head.plan !== use[0]!.plan ||
    frame.index !== credit.index ||
    frame.before.stateVersion !== credit.version
  )
    throw Error("corp_credit:follow_up_binding");
  const order = head.fundingOrder;
  const goal = recipient(order);
  const a = credit.next;
  const pool = credit.after;
  const adjacent =
    next &&
    next.index === frame.index + 1 &&
    next.features.turnSerial === frame.features.turnSerial;
  if (
    !!a !== !!pool ||
    !!a !== !!adjacent ||
    (a &&
      (a.index !== credit.index + 1 ||
        next?.index !== a.index ||
        next.before.stateVersion !== credit.version + 1 ||
        next.features.turnSerial !== frame.features.turnSerial))
  )
    throw Error("corp_credit:follow_up_adjacency");
  if (
    credit.before.credits !== frame.features.corpCredits ||
    credit.before.clicks !== frame.features.clicks ||
    credit.before.restricted !== frame.features.installRezOnlyCredits ||
    (pool &&
      (pool.credits !== next?.features.corpCredits ||
        pool.clicks !== next?.features.clicks ||
        pool.restricted !== next?.features.installRezOnlyCredits))
  )
    throw Error("corp_credit:follow_up_pool");
  const step =
    a && next?.domain?.resources.steps.find((s) => s.actionId === a.actionId);
  if (
    a?.resolution &&
    (!step ||
      step.source !== a.source ||
      step.fort !== a.fort ||
      step.version !== credit.version + 1 ||
      step.type !== a.type ||
      next?.comparison?.winner.candidate !== a.resolution.candidate ||
      next.comparison.winner.plan !== a.resolution.plan)
  )
    throw Error("corp_credit:follow_up_step");
  const target = order && "target" in order ? order.target : null;
  const observed = pool ? pool.credits - credit.before.credits : null;
  const liquid =
    pool &&
    !use[0]!.restricted &&
    !credit.before.restricted &&
    !pool.restricted;
  if (
    liquid &&
    order &&
    (order.gain !== observed || order.balance !== pool.credits)
  )
    throw Error("corp_credit:follow_up_gain");
  const confirmed = !!(liquid && order);
  const nextCost = step?.cost?.credits ?? null;
  const followUp = a ? relation(goal, a) : "observation_boundary";
  const affordability =
    followUp !== "target_action"
      ? null
      : !confirmed || nextCost === null
        ? "unknown_payment"
        : nextCost === 0
          ? "no_payment"
          : nextCost <= credit.before.credits
            ? "covered_before"
            : nextCost <= pool!.credits
              ? "crossed_cost"
              : "unknown_payment";
  return {
    purpose: order?.kind ?? null,
    goal,
    target,
    before: credit.before.credits,
    after: pool?.credits ?? null,
    observed,
    targetReached:
      confirmed && target !== null ? pool!.credits >= target : null,
    followUp,
    next: a
      ? {
          index: a.index,
          command: a.type,
          source: a.source,
          site: a.fort,
          cost: nextCost,
        }
      : null,
    affordability,
  };
}

// Read existing post-execution evidence, including its deliberate cut at
// choices, intervening actions, turn boundaries and the end of the sample.
export function explainCorpCredits(batch: CorpStrategyBatch) {
  const positions = new Map(batch.windows.map((w, i) => [w.index, i]));
  const results = new Map<number, ReturnType<typeof inspectCredit>>();
  for (const credit of batch.creditUses) {
    const i = positions.get(credit.index);
    if (i === undefined || results.has(credit.index))
      throw Error("corp_credit:follow_up_origin");
    results.set(
      credit.index,
      inspectCredit(credit, batch.windows[i]!, batch.windows[i + 1]),
    );
  }
  return results;
}
