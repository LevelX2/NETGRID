import type { CorpStrategyBatch } from "./corp-strategy-recorder";
type Frame = CorpStrategyBatch["windows"][number];

// Use only the defense scan made at this window. A copy with lower
// conditional access need not be affordable or a complete answer.
export function explainProtectionDraws(w: Frame) {
  const observation = w.observation!;
  const choice = w.domain?.search.strategicChoice;
  const resources = w.domain?.resources;
  const seen = new Set<number>();
  const result = observation.draws.map((d) => {
    const legal = observation.legal.find((a) => a.action === d.action);
    const supports = (s: NonNullable<typeof resources>["selected"][number]) =>
      s.kind === "score_protection_draw" &&
      s.actionId === d.action &&
      s.need === d.need &&
      s.project === d.project &&
      s.fort === d.fort;
    const after = d.hand + d.net;
    const clicks = d.clicks - d.drawClicks - d.hardClicks;
    if (
      !legal ||
      !resources ||
      d.version !== observation.version ||
      d.clicks !== w.features.clicks ||
      resources.selected.filter(supports).length !== 1 ||
      ![
        d.hand,
        d.capacity,
        d.cards,
        d.net,
        d.clicks,
        d.hardClicks,
        d.creditReserve,
        d.drawClicks,
        d.suitable,
        d.remaining,
      ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      (d.reconciled !== null &&
        (!Number.isSafeInteger(d.reconciled) ||
          d.reconciled < 0 ||
          d.reconciled > d.remaining)) ||
      !d.cards ||
      d.net > d.cards ||
      !d.drawClicks ||
      !d.suitable ||
      d.suitable > d.remaining ||
      d.sameTurn !== (clicks > 0 && after - 1 <= d.capacity) ||
      d.cleanup !== (d.sameTurn && after > d.capacity) ||
      (!d.sameTurn &&
        (d.exposed ||
          d.hardClicks > 0 ||
          clicks < 0 ||
          after > d.capacity ||
          w.features.corpCredits < d.creditReserve)) ||
      (observation.hand &&
        (d.hand !== observation.hand.size ||
          d.capacity !== observation.hand.limit))
    )
      throw Error("corp_explanation:protection_draw_binding");
    const option = choice?.options.findIndex(
      (o, i) =>
        o.defense?.kind === "score_protection_draw" &&
        choice.bindings[i]?.need === d.need &&
        choice.bindings[i]?.action === d.action,
    );
    const index = option !== undefined && option >= 0 ? option : null;
    const present = resources.finalSupport.some(supports);
    if (index !== null) {
      const o = choice!.options[index]!;
      if (
        !present ||
        seen.has(index) ||
        choice!.bindings[index]?.site !== d.fort ||
        o.role !== "score" ||
        o.provider !== "defense" ||
        o.forecast.steps[0]?.use !== legal.type ||
        o.immediate.clicks !== d.drawClicks
      )
        throw Error("corp_explanation:protection_draw_offer");
      seen.add(index);
    }
    const selected = index !== null && choice?.selected === index;
    return {
      ...d,
      present,
      option: index,
      selected,
      sameCommand: choice?.bindings.some((b) => b.action === d.action) === true,
      clicksAvailable: clicks,
      handAfter: after,
      inventory:
        d.reconciled === null
          ? ("unresolved" as const)
          : d.suitable === d.reconciled
            ? ("confirmed" as const)
            : ("disagrees" as const),
    };
  });
  if (
    choice?.options.some(
      (o, i) => o.defense?.kind === "score_protection_draw" && !seen.has(i),
    )
  )
    throw Error("corp_explanation:missing_protection_draw");
  return result;
}
