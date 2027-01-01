import {
  type PlayerView,
  optionPresentation,
} from "../../lib/presented-player-view";

export function normalMaintenanceDrawAmount(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): number {
  const amount = choice.options.find((o) => optionPresentation(o) === "draw")
    ?.metadata?.amount;
  if (
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("choice_normal_maintenance_draw_amount_missing");
  return amount;
}

export function encounterAugmentationAmount(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  key: "amount" | "strength" = "amount",
): number {
  const amount = choice.options.find((o) => optionPresentation(o) === "use")
    ?.metadata?.[key];
  if (
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("choice_encounter_augmentation_counter_amount_missing");
  return amount;
}

export function recoveryChoiceCreditCost(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): number {
  const option = choice.options.find(
      (o) => optionPresentation(o) === "recover",
    ),
    cost = option?.metadata?.creditCost;
  if (
    !option ||
    !option.metadata ||
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost < 0 ||
    option.metadata.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    option.metadata.maintenanceSourceCardId !== choice.sourceCardInstanceId
  )
    throw Error("corp_access_recovery_presentation_price_unbound");
  return cost;
}

// These legacy choice kinds already name a specific card. Keep those
// public references independent of the language of their surrounding text.
export const SECURITY_PURGE_CARD_DEFINITION_ID = 428;

export const LEGACY_CHOICE_CARD_IDS = {
  aardvark: 561,
  citySurveillance: 525,
  gypsyScheduleAnalyzer: 42,
  identityDonor: 170,
  incubator: 246,
  investmentFirm: 541,
  playfulAi: 316,
  pleaseDontChokeAnyone: 64,
  priorityRequisition: 424,
  satelliteMonitors: 25,
  worm: 286,
} as const;

/** Both alternatives retain the printed price, including when payment is unavailable. */
export function runnerDrawTaxCreditCost(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): number {
  const cost = choice.options[0]?.metadata?.creditCost;
  if (
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost < 0 ||
    choice.options.some((option) => option.metadata?.creditCost !== cost)
  )
    throw Error("runner_draw_tax_presentation_price_missing");
  return cost;
}
