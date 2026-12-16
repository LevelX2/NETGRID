import type { CorpDeckPreparation } from "./corp-deck-preparation";

type Way = CorpDeckPreparation["automatic"]["opportunities"][number];
export type CorpOfferGoal = Way["goal"];

// Optional offline hypotheses only. Never accept free text, actions, card
// capabilities, prices or a description of a particular opposing deck.
export type CorpReviewedDeckAdvice = {
  source: "reviewed_external_analysis";
  revision: number;
  binding: CorpDeckPreparation["binding"];
  hypotheses: readonly {
    goal: CorpOfferGoal;
    reconsiderOn: Way["reconsider"][number];
  }[];
};

function exactKeys(value: object, keys: string[]) {
  if (
    !value ||
    typeof value !== "object" ||
    Object.keys(value).length !== keys.length ||
    !keys.every((key) => Object.hasOwn(value, key))
  )
    throw Error("corp_offers:advice_fields");
}

// One context per batch. Alternatives reference these rows by goal. The
// active strategy and hand supply belong to each decision, not to this list.
export function corpOfferDeck(
  preparation: CorpDeckPreparation,
  advice?: CorpReviewedDeckAdvice,
) {
  const { automatic, reviewed, binding } = preparation;
  const hypotheses: CorpReviewedDeckAdvice["hypotheses"][number][] = [];
  if (advice !== undefined) {
    exactKeys(advice, ["source", "revision", "binding", "hypotheses"]);
    exactKeys(advice.binding, Object.keys(binding));
    if (
      advice.source !== "reviewed_external_analysis" ||
      !Number.isSafeInteger(advice.revision) ||
      advice.revision < 1 ||
      !Array.isArray(advice.hypotheses) ||
      !advice.hypotheses.length ||
      (Object.keys(binding) as (keyof typeof binding)[]).some(
        (k) => advice.binding[k] !== binding[k],
      )
    )
      throw Error("corp_offers:advice_binding");
    for (const h of advice.hypotheses) {
      exactKeys(h, ["goal", "reconsiderOn"]);
      const way = automatic.opportunities.find((w) => w.goal === h.goal);
      if (
        !way ||
        way.missing.length ||
        !way.reconsider.some((reason) => reason === h.reconsiderOn) ||
        hypotheses.some(
          (p) => p.goal === h.goal && p.reconsiderOn === h.reconsiderOn,
        )
      )
        throw Error("corp_offers:unsupported_hypothesis");
      hypotheses.push({ goal: h.goal, reconsiderOn: h.reconsiderOn });
    }
  }
  return {
    automatic: {
      primary: [...automatic.primary],
      secondary: [...automatic.secondary],
      opportunities: automatic.opportunities.map((w) => ({
        goal: w.goal,
        missing: [...w.missing],
        scarce: [...w.scarce],
        minCopies: w.minCopies,
        budget: [...w.budget],
        reconsider: [...w.reconsider],
        sharesToolsWith: w.sharedTools.map((t) => t.goal),
      })),
    },
    reviewed: reviewed
      ? {
          opening: reviewed.opening,
          economyAgendaFirst: reviewed.economyAgendaFirst,
          exposedBankLimit: reviewed.exposedBankLimit,
          avoidUnfundedDiscard: reviewed.avoidUnfundedDiscard,
          preferFourAdvanceWindow: !!reviewed.preferFourAdvanceWindow,
          raceAfterFreePass: !!reviewed.raceAfterFreePass,
          reuseFinancedFort: !!reviewed.reuseFinancedFort,
          preferredCombination:
            reviewed.preferBankedTransfer &&
            automatic.combinations.some((x) => x.kind === "transfer")
              ? ("transfer" as const)
              : null,
        }
      : null,
    external: advice
      ? { source: advice.source, revision: advice.revision, hypotheses }
      : null,
  };
}
