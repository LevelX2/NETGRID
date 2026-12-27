import {
  isPublicDamagePacket,
  type GameState, type LegalAction, type PublicEventPayload,
} from "@netgrid/shared";

type Outcome = Pick<PublicEventPayload,
  "runEndTagSourceDefinitionId" | "runEndCoreDamage" | "runCreditRepayment" | "runEndDamagePosition">;

// A turn continuation may finish the run on a different action. The transition
// state binds both stages until buildEvent projects them, without a replay flag.
const results = new WeakMap<GameState, { outcome: Outcome; priorDamage: boolean }>();

export function recordRunEndOutcome(
  state: GameState,
  action: LegalAction | undefined,
  part: Omit<Outcome, "runEndDamagePosition">,
) {
  const existing = results.get(state);
  if (existing) {
    Object.assign(existing.outcome, part);
    return;
  }
  const priorDamage = action?.payload?.damageResolved === true ||
    action?.resolvedEffects?.some(isPublicDamagePacket) === true;
  results.set(state, { outcome: part, priorDamage });
}

export function publicRunEndOutcome(
  state: GameState,
  actionContext: Record<string, unknown>,
): Outcome | undefined {
  const result = results.get(state);
  if (!result) return;
  const { outcome, priorDamage } = result;
  const core = outcome.runEndCoreDamage;
  const meat = outcome.runCreditRepayment?.entries.flatMap(entry => entry.meatDamage ?? []) ?? [];
  if (!core && !meat.length) return outcome;
  // A trace may still deal its own damage after finishRun returns. No later
  // hit belongs to the public sequence if the run ending was already lethal.
  const terminal = core?.flatline || meat.some(hit => hit.flatline);
  if (actionContext.damageResolved === true && (priorDamage || !terminal)) {
    return { ...outcome, runEndDamagePosition: priorDamage ? "afterActionDamage" : "beforeActionDamage" };
  }

  // The general fields describe one damage type. Core damage has its own
  // source and occurs before the repayments. Never sum unlike damage types.
  actionContext.damageResolved = true;
  actionContext.damageCannotBePrevented = true;
  actionContext.damageType = core ? "core" : "meat";
  actionContext.damageAmount = core?.amount ?? meat.reduce((n, hit) => n + hit.amount, 0);
  actionContext.cardsTrashed = core?.cardsTrashed ?? meat.reduce((n, hit) => n + hit.cardsTrashed, 0);
  actionContext.flatline = core ? core.flatline : terminal;
  const before = (core ?? meat[0]!).runnerGripBefore;
  const after = (core ?? meat.at(-1)!).runnerGripAfter;
  if (before !== undefined) actionContext.runnerGripBefore = before;
  if (after !== undefined) actionContext.runnerGripAfter = after;
  if (core?.coreDamageAfter !== undefined) actionContext.coreDamageAfter = core.coreDamageAfter;
  if (core?.runnerMaxHandSizeAfter !== undefined)
    actionContext.runnerMaxHandSizeAfter = core.runnerMaxHandSizeAfter;
  return { ...outcome, runEndDamagePosition: "only" };
}
