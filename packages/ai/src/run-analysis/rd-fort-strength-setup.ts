import type { AiDecisionInput } from "@netgrid/shared";
import { assessKnownRezzedIcePath } from "../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "./trace-rules-profile-planning";

/** Compare a same-turn R&D follow-up with and without a paid HQ setup.
 * Only current visible, invariant ICE quotes are usable as evidence.
 */
export function assessRdFortStrengthSetup(
  input: AiDecisionInput,
  amount: number,
  creditsAfterHq: number,
): { savings: number; opensAccess: boolean } | undefined {
  const view = input.playerView;
  const rd = view.servers.find((server) => server.id === "rd");
  if (
    view.own.clicks < 2 ||
    view.opponent.deckCount <= 0 ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !Number.isSafeInteger(creditsAfterHq) ||
    creditsAfterHq < 0 ||
    !rd?.ice.length ||
    rd.ice.some(
      (ice) =>
        !ice.known ||
        !ice.rezzed ||
        !ice.effectiveRunQuote ||
        ice.effectiveRunQuote.iceInstanceId !== ice.instanceId ||
        ice.effectiveRunQuote.installedCardEncounter ||
        (ice.counters?.strain ?? 0) > 0,
    )
  )
    return;
  const weakened = rd.ice.map((ice) => {
    const quote = ice.effectiveRunQuote!;
    if (quote.runnerStrengthReductionsIgnored) return ice;
    return {
      ...ice,
      ...(typeof ice.strength === "number"
        ? { strength: ice.strength - amount }
        : {}),
      effectiveRunQuote: {
        ...quote,
        effectiveStrength: quote.effectiveStrength - amount,
        ...(quote.encounterStrength !== undefined
          ? { encounterStrength: quote.encounterStrength - amount }
          : {}),
      },
    };
  });
  const assess = (ice: typeof rd.ice, credits: number) =>
    assessKnownRezzedIcePath(
      ice,
      view.own.rig ?? [],
      credits,
      rd.root,
      view.opponent.credits,
      {
        ...visibleRunnerPathTraceContext(input),
        targetServerId: "rd",
        availableRunnerClicks: view.own.clicks - 1,
      },
    );
  const before = assess(rd.ice, view.own.credits);
  const after = assess(weakened, creditsAfterHq);
  if (
    !after.canReachAccess ||
    after.conditionalAccessReasons?.length ||
    after.conditionalRiskReasons?.length ||
    after.consumedBreakerId ||
    after.runEndTrashSourceIds?.length ||
    after.maintenanceSourceIds?.length
  )
    return;
  const opensAccess = !before.canReachAccess;
  const savings = before.canReachAccess
    ? Math.max(0, after.creditsAfterPath - before.creditsAfterPath)
    : 0;
  return opensAccess || savings > 0 ? { savings, opensAccess } : undefined;
}
