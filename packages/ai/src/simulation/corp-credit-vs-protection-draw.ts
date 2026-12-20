import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import type { marginalCredit } from "./corp-linear-comparison";
import { explainProtectionDraws } from "./corp-protection-draw";

type Frame = CorpStrategyBatch["windows"][number];
const source = {
  cash: "marginalCredit",
  inventory: "corpMissingConcreteScoreDefenseDrawNeed",
  funding: "corpIcePostInstallRezProjectionPayload",
  timing: "createCorpTurnForecast",
} as const;

// Reuse the one-click reserve price. Each row describes the same +1
// against one bound target; these are not additive funding requirements.
function threshold(quote: ReturnType<typeof marginalCredit>) {
  const gapBefore = Math.max(0, -quote.buffer);
  const gapAfter = Math.max(0, gapBefore - 1);
  return {
    target: quote.target,
    gain: quote.gain,
    gapBefore,
    gapAfter,
    status:
      gapBefore === 0
        ? ("already_met" as const)
        : gapAfter === 0
          ? ("reached" as const)
          : ("still_short" as const),
  };
}

// A closed simulator frame includes realized selection and resolution too.
// Neither its classification nor the selected index decides whether the
// *offer at the earlier observation* supports this diagnostic.
export function explainCreditVsProtectionDraw(frame: Frame) {
  const o = frame.observation;
  const c = frame.domain?.search.strategicChoice;
  if (
    !o?.scoring?.portfolio ||
    !c ||
    c.block ||
    c.measuredTrial ||
    c.paths ||
    !c.values ||
    c.options.length !== 2
  )
    return [];
  const draws = c.options.filter(
    (option) => option.defense?.kind === "score_protection_draw",
  );
  if (draws.length !== 1) return [];
  if (
    c.version !== o.version ||
    c.index !== o.index ||
    frame.before.stateVersion !== o.version ||
    frame.index !== o.index ||
    c.bindings.length !== 2
  )
    throw Error("corp_credit_draw:binding");

  // Adapt only the fields read by the existing draw diagnostic. A neutral
  // selected index precludes importing the recorded winner or actual command.
  const offerFrame = {
    kind: "plan",
    features: frame.features,
    observation: o,
    domain: {
      resources: frame.domain?.resources,
      search: {
        strategicChoice: {
          options: c.options,
          bindings: c.bindings,
          values: c.values,
          block: c.block,
          measuredTrial: c.measuredTrial,
          paths: c.paths,
          selected: -1,
        },
      },
    },
  } as unknown as Frame;
  const rows = explainProtectionDraws(offerFrame);
  return rows.flatMap((row) => {
    if (
      row.option === null ||
      row.cards !== 1 ||
      row.net !== 1 ||
      row.drawClicks !== 1
    )
      return [];
    const draw = c.bindings[row.option]!;
    const creditIndex = 1 - row.option;
    const credit = c.bindings[creditIndex]!;
    const other = c.options[creditIndex]!;
    const observedDraw = o.legal.filter(
      (action) => action.action === draw.action,
    );
    const observedCredit = o.legal.filter(
      (action) => action.action === credit.action,
    );
    if (
      observedDraw.length !== 1 ||
      observedDraw[0]?.type !== "draw_card" ||
      observedCredit.length !== 1 ||
      observedCredit[0]?.type !== "gain_credit" ||
      observedDraw[0].action === observedCredit[0].action ||
      draw.need !== row.need ||
      draw.site !== row.fort
    )
      throw Error("corp_credit_draw:binding");
    // A credit may be a general treasury action. If current planning
    // assigned it to a different need or fort, it is not this comparison.
    if (
      (credit.need != null && credit.need !== row.need) ||
      (credit.site != null && credit.site !== row.fort)
    )
      return [];
    if ((frame.features.installRezOnlyCredits ?? 0) > 0) return [];
    if (other.forecast.steps[0]?.use !== "gain_credit" || !row.oneClick)
      throw Error("corp_credit_draw:binding");

    const one = row.oneClick;
    const timing =
      row.clicksAvailable <= 0
        ? ({ status: "excluded", reason: "no_install_click" } as const)
        : row.handAfter - 1 > row.capacity
          ? ({ status: "excluded", reason: "hand_capacity" } as const)
          : ({
              status: "open",
              reason: "missing_install_and_rez_quote",
            } as const);
    return [
      {
        version: row.version,
        source,
        credit: {
          availableBefore: one.cash,
          availableAfter: one.cash + 1,
          scoreReserve: threshold(one.scoreReserve),
          waitingRez: one.waitingRez ? threshold(one.waitingRez) : null,
        },
        draw: {
          freeClicks: row.clicksAvailable,
          freeHandSlots: Math.max(0, row.capacity - row.handAfter),
          requiredHandRelief: Math.max(0, row.handAfter - row.capacity),
          availableCredits: one.cash,
          inventory: {
            status: row.inventory,
            suitableCopies: row.inventory === "confirmed" ? row.suitable : null,
            remaining: row.remaining,
          },
          funding: {
            status: "open",
            reason: "missing_install_and_rez_quote",
          } as const,
          timing,
        },
      },
    ];
  });
}
