import { COUNTER_SABOTAGE_CHOICES } from "@netgrid/shared";
import type {
  ChoiceContext,
  ChoiceOption,
  OptionMetadata,
  OptionValue,
} from "./choice-context";
import { isNonNegativeSafeInteger } from "./values";

export function sanitizeCounterSabotageOption(
  { choice, playerViewSide, playerViewStateVersion, servers }: ChoiceContext,
  option: ChoiceOption,
  value: OptionValue,
  metadata: OptionMetadata,
): OptionMetadata {
  if (
    Object.values(COUNTER_SABOTAGE_CHOICES).some(
      (source) => source === choice.source,
    )
  ) {
    const raw = option.metadata;
    const position = raw?.counterSabotagePosition;
    if (
      playerViewSide !== choice.side ||
      choice.stateVersion !== playerViewStateVersion ||
      choice.side !==
        (choice.source === COUNTER_SABOTAGE_CHOICES.destination
          ? "corp"
          : "runner")
    )
      throw Error("counter_sabotage_dto_stale");
    if (option.id !== "pass") {
      const kind = raw?.optionKind;
      const fort = servers.find((s) => s.id === raw?.targetServerId);
      const index = Number(position?.split(":")[1]);
      const card =
        fort &&
        (position?.startsWith("ice:")
          ? fort.ice
          : fort.id === "archives"
            ? (fort.archivesInstalledRoot ?? [])
            : fort.root)[index];
      const amount = raw?.amount;
      const price = raw?.creditCost;
      const counterType = raw?.counterSabotageCounterType;
      const positiveAmount = isNonNegativeSafeInteger(amount) && amount > 0;
      const knownBoundCard =
        card?.known &&
        card.instanceId === raw?.targetCardInstanceId &&
        card.definitionId === raw?.targetDefinitionId;
      const bound =
        (choice.source === COUNTER_SABOTAGE_CHOICES.source &&
          ((kind === "remove_ice" &&
            card?.rezzed &&
            knownBoundCard &&
            positiveAmount &&
            price === 1 &&
            option.id === `ice:${value}`) ||
            (kind === "move_advancement" &&
              card &&
              positiveAmount &&
              amount <= (card.advancementCounters ?? 0) &&
              raw?.targetCardInstanceId === undefined &&
              option.id === `advance:${value}:${amount}`))) ||
        (choice.source === COUNTER_SABOTAGE_CHOICES.ice &&
          ((kind === "commit_ice" &&
            option.id === "commit" &&
            positiveAmount &&
            price === amount) ||
            (kind === "add_ice_counter" &&
              knownBoundCard &&
              card?.rezzed &&
              positiveAmount &&
              counterType !== undefined &&
              option.id === `add:${counterType}` &&
              price === 1 &&
              isNonNegativeSafeInteger(raw?.secondaryAmount) &&
              raw.secondaryAmount > 0))) ||
        (choice.source === COUNTER_SABOTAGE_CHOICES.destination &&
          kind === "corp_destination" &&
          knownBoundCard &&
          positiveAmount &&
          value === card?.instanceId &&
          option.id === `destination:${value}`) ||
        (choice.source === COUNTER_SABOTAGE_CHOICES.fallback &&
          kind === "pay_advancement" &&
          option.id === "pay" &&
          positiveAmount &&
          price === 2 * amount);
      if (!bound || (position && !/^(?:ice|root):\d+$/.test(position)))
        throw Error("counter_sabotage_dto_option_unbound");
      return {
        ...metadata,
        optionKind: kind!,
        ...(isNonNegativeSafeInteger(raw?.secondaryAmount)
          ? { secondaryAmount: raw.secondaryAmount }
          : {}),
        ...(position
          ? {
              counterSabotagePosition: position,
              targetServerId: raw?.targetServerId,
            }
          : {}),
        ...(counterType ? { counterSabotageCounterType: counterType } : {}),
      };
    }
  }
  return metadata;
}
