import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { visibleCorpCard } from "../view/card-view";
import type { PublicContextForActionDependencies } from "./public-context-dependencies";

export function applyPublicAdvancementCardProjection(
  state: GameState,
  legalAction: LegalAction,
  context: Record<string, unknown>,
  deps: PublicContextForActionDependencies,
): void {
  const payload = legalAction.payload;
  if (!payload) return;
  if (legalAction.type === "advance_card") {
    for (const key of [
      "basicAdvanceOrdinal",
      "basicAdvanceCreditCost",
      "basicAdvanceDiscount",
    ] as const) {
      const value = payload[key];
      if (!Number.isSafeInteger(value) || Number(value) < 0)
        throw Error("public_basic_advance_quote_missing");
      context[key] = value;
    }
    if (payload.basicAdvanceDiscountSourceDefinitionIds !== undefined)
      context.basicAdvanceDiscountSourceDefinitionIds =
        payload.basicAdvanceDiscountSourceDefinitionIds;
  }
  if (payload.advancementCounterChoiceOpened === true) {
    if (
      !Number.isSafeInteger(payload.advancementCounterAmount) ||
      Number(payload.advancementCounterAmount) <= 0 ||
      !Number.isSafeInteger(payload.sourceDefinitionId)
    )
      throw Error("public_advancement_choice_binding_missing");
    context.advancementCounterChoiceOpened = true;
    context.advancementCounterAmount = payload.advancementCounterAmount;
    context.advancementCounterChoiceMode = payload.advancementCounterChoiceMode;
    context.sourceDefinitionId = payload.sourceDefinitionId;
    context.advancementSourceOverloaded =
      payload.cardImplementationMaintenanceSourceCost === true;
  }
  const operationAbility = payload.v1919OperationAbility;
  const fortRunWindowAbility = payload.fortRunWindowAbility;
  const placesAdvancementCounters =
    operationAbility === "add_advancement_counters" ||
    fortRunWindowAbility ===
      "add_advancement_counters_after_passing_last_ice_on_this_fort";
  const movesAdvancementCounters =
    operationAbility === "move_advancement_counters";
  if (!placesAdvancementCounters && !movesAdvancementCounters) return;

  if (movesAdvancementCounters) {
    delete context.advancementCounterSourceDefinitionId;
    delete context.advancementCounterTargetDefinitionId;

    const sourceCardId = stringValue(payload.advancementCounterSourceCardId);
    const targetCardId = stringValue(payload.advancementCounterTargetCardId);
    const sourceDefinitionId = sourceCardId
      ? publicInstalledCorpCardDefinitionId(state, sourceCardId, deps)
      : undefined;
    const targetDefinitionId = targetCardId
      ? publicInstalledCorpCardDefinitionId(state, targetCardId, deps)
      : undefined;
    context.advancementCounterSourceVisibility = sourceDefinitionId
      ? "public"
      : "hidden_installed_card";
    context.advancementCounterTargetVisibility = targetDefinitionId
      ? "public"
      : "hidden_installed_card";
    if (sourceDefinitionId)
      context.advancementCounterSourceDefinitionId = sourceDefinitionId;
    if (targetDefinitionId)
      context.advancementCounterTargetDefinitionId = targetDefinitionId;
    return;
  }

  delete context.targetCardId;
  delete context.targetCardDefinitionId;
  delete context.targetCardDefinitionIds;

  const targetIds = advancementTargetCardIds(payload);
  if (payload.advancementCounterChoiceResolved === true) {
    const distribution = stringValue(payload.advancementCounterDistribution);
    const amounts =
      distribution
        ?.split(",")
        .map((entry) => Number(entry.split(":").at(-1))) ?? [];
    if (
      amounts.length !== targetIds.length ||
      amounts.some((amount) => !Number.isSafeInteger(amount) || amount <= 0)
    )
      throw new Error("advancement_public_distribution_invalid");
    context.advancementPlacements = targetIds.map((targetId, index) => {
      const server = state.corp.servers.find((entry) =>
        entry.root.includes(targetId),
      );
      if (!server)
        throw new Error("advancement_public_target_location_missing");
      const definitionId = publicInstalledCorpCardDefinitionId(
        state,
        targetId,
        deps,
      );
      return {
        amount: amounts[index],
        serverId: server.id,
        rootPosition: server.root.indexOf(targetId) + 1,
        ...(definitionId !== undefined ? { definitionId } : {}),
      };
    });
  }
  const targetServerIds = targetIds
    .map((id) => state.cardInstances[id]?.zone)
    .flatMap((zone) =>
      zone?.side === "corp" &&
      (zone.zone === "serverRoot" || zone.zone === "serverIce")
        ? [zone.serverId]
        : [],
    );
  if (targetServerIds.length)
    context.advancementTargetServerIds = [...new Set(targetServerIds)].join(
      ",",
    );
  const targetCount = Math.max(
    targetIds.length,
    integerValue(payload.targetCount) ??
      (stringValue(payload.targetCardId) ? 1 : 0),
  );
  const publicDefinitionIds = targetIds
    .map((targetId) =>
      publicInstalledCorpCardDefinitionId(state, targetId, deps),
    )
    .filter(
      (definitionId): definitionId is number => definitionId !== undefined,
    );
  const hiddenTargetCount = Math.max(
    0,
    targetCount - publicDefinitionIds.length,
  );

  context.publicTargetCount = publicDefinitionIds.length;
  context.hiddenTargetCount = hiddenTargetCount;
  context.targetVisibility =
    hiddenTargetCount === 0
      ? "public"
      : publicDefinitionIds.length === 0
        ? "hidden_installed_card"
        : "mixed_public_and_hidden_installed_cards";
  if (publicDefinitionIds.length > 0)
    context.targetCardDefinitionIds = publicDefinitionIds.join(",");
  if (targetCount === 1 && publicDefinitionIds.length === 1)
    context.targetCardDefinitionId = publicDefinitionIds[0];
}

function advancementTargetCardIds(
  payload: NonNullable<LegalAction["payload"]>,
): CardInstanceId[] {
  const encodedTargetIds = stringValue(payload.advancementCounterTargetCardIds);
  if (encodedTargetIds)
    return encodedTargetIds
      .split(",")
      .map((targetId) => targetId.trim())
      .filter((targetId): targetId is CardInstanceId => targetId.length > 0);
  const targetCardId = stringValue(payload.targetCardId);
  return targetCardId ? [targetCardId as CardInstanceId] : [];
}

function publicInstalledCorpCardDefinitionId(
  state: GameState,
  cardId: string,
  deps: PublicContextForActionDependencies,
): number | undefined {
  const instance = state.cardInstances[cardId];
  if (!instance || instance.zone.side !== "corp") return undefined;
  const area =
    instance.zone.zone === "serverRoot"
      ? "root"
      : instance.zone.zone === "serverIce"
        ? "ice"
        : undefined;
  if (!area) return undefined;
  const visibleCard = visibleCorpCard(
    state,
    cardId as CardInstanceId,
    "runner",
    area,
  );
  return visibleCard.known
    ? deps.definitionFor(state, cardId as CardInstanceId).id
    : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function integerValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : undefined;
}
