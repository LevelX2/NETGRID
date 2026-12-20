import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import { marginalCredit } from "./corp-linear-comparison";
type Frame = CorpStrategyBatch["windows"][number];

// Common one-click boundary. Do not mix the end of the money route with
// a guessed outcome of drawing. No recommendation follows from this term.
function oneClick(
  w: Frame,
  d: NonNullable<Frame["observation"]>["draws"][number],
  drawIndex: number,
) {
  const c = w.domain?.search.strategicChoice;
  if (
    !w.observation?.scoring?.portfolio ||
    w.kind !== "plan" ||
    !c?.values ||
    c.block ||
    c.measuredTrial ||
    c.paths ||
    c.options.length !== 2
  )
    return null;
  const creditIndex = 1 - drawIndex;
  const card = c.options[drawIndex]!,
    money = c.options[creditIndex]!;
  const start = money.outlook?.before;
  const step = money.outlook?.steps[0];
  if (
    card.forecast.steps[0]?.use !== "draw_card" ||
    d.cards !== 1 ||
    d.net !== 1 ||
    card.outlook?.stop !== "information_boundary" ||
    card.outlook.steps.length ||
    money.forecast.steps[0]?.use !== "gain_credit" ||
    [card, money].some(
      (o) =>
        o.immediate.clicks !== 1 ||
        o.immediate.credits !== 0 ||
        o.immediate.agendaPoints !== 0,
    ) ||
    !start ||
    !step ||
    step.type !== "gain_credit" ||
    start.cash !== w.features.corpCredits ||
    start.cash !== card.outlook.before.cash ||
    step.cashAfter !== start.cash + 1 ||
    step.clicksAfter !== d.clicks - 1
  )
    return null;
  const sameFunds =
    start.window === "measured" &&
    start.attack &&
    start.cash === start.free + start.attack.rez;
  return {
    creditIndex,
    cash: start.cash,
    clicksAfter: step.clicksAfter,
    scoreReserve: marginalCredit(start.cash, d.creditReserve),
    // The score reserve can include central protection. Never add the
    // two targets together or use the attack after the actual draw.
    waitingRez: sameFunds
      ? marginalCredit(start.cash, start.attack!.rez)
      : null,
  };
}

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
      oneClick: index !== null ? oneClick(w, d, index) : null,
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
