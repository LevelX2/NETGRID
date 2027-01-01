import { actionCreditCost } from "../../mechanics/action-cost";
import type {
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { quoteCorpIceInstallCost } from "../payment/corp-rez-cost";
import {
  currentPostPassOtherFortIceMove,
  POST_PASS_ICE_MOVE,
} from "../run/post-pass-other-fort-ice-move-rule";

const fields = (
  value: unknown,
  required: string[],
  optional: string[] = [],
): value is Record<string, unknown> =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  required.every((key) => Object.hasOwn(value, key)) &&
  Object.keys(value).every(
    (key) => required.includes(key) || optional.includes(key),
  );
const integer = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;
const text = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

/** A closed mechanical family, independent of card ID, name and rarity. */
function knownIceSupport(implementation: unknown): boolean {
  if (
    !fields(
      implementation,
      ["cardDefinitionId", "modifiers", "fortRunWindows"],
      ["unique", "maintenance"],
    )
  )
    return false;
  if (
    implementation.unique !== undefined &&
    (!fields(implementation.unique, ["kind", "controller"]) ||
      implementation.unique.kind !== "unique_by_title" ||
      implementation.unique.controller !== "corp")
  )
    return false;
  if (implementation.maintenance !== undefined) {
    const maintenance = implementation.maintenance;
    if (
      !fields(maintenance, ["repair"]) ||
      !fields(maintenance.repair, ["actions", "credits", "timing"]) ||
      !integer(maintenance.repair.actions) ||
      !integer(maintenance.repair.credits) ||
      maintenance.repair.timing !== "owner_main_outside_run"
    )
      return false;
  }
  return (
    Array.isArray(implementation.modifiers) &&
    implementation.modifiers.length > 0 &&
    implementation.modifiers.every(
      (modifier: unknown) =>
        fields(modifier, [
          "kind",
          "operation",
          "amount",
          "activeWhile",
          "sourceZone",
          "visibility",
          "appliesTo",
        ]) &&
        modifier.kind === "install_cost" &&
        modifier.operation === "reduce" &&
        integer(modifier.amount) &&
        modifier.amount > 0 &&
        modifier.activeWhile === "rezzed" &&
        modifier.sourceZone === "corp_root" &&
        modifier.visibility === "public" &&
        fields(modifier.appliesTo, [
          "side",
          "cardType",
          "sameServerAsSource",
        ]) &&
        modifier.appliesTo.side === "corp" &&
        modifier.appliesTo.cardType === "ice" &&
        modifier.appliesTo.sameServerAsSource === true,
    ) &&
    Array.isArray(implementation.fortRunWindows) &&
    implementation.fortRunWindows.length === 1 &&
    implementation.fortRunWindows.every(
      (window: unknown) =>
        fields(
          window,
          [
            "capabilityKey",
            "addressability",
            "kind",
            "timing",
            "costs",
            "target",
            "visibility",
          ],
          ["label"],
        ) &&
        text(window.capabilityKey) &&
        Array.isArray(window.addressability) &&
        window.addressability.length === 4 &&
        new Set(window.addressability).size === 4 &&
        window.addressability.every(
          (key: unknown) =>
            text(key) && ["plan", "action", "quote", "debug"].includes(key),
        ) &&
        window.kind === POST_PASS_ICE_MOVE &&
        window.timing === "pass_last_ice_on_this_fort" &&
        window.target === "rezzed_non_maintenance_ice_on_other_own_fort" &&
        window.visibility === "public" &&
        (window.label === undefined || text(window.label)) &&
        Array.isArray(window.costs) &&
        window.costs.length === 2 &&
        window.costs.every(
          (cost: unknown, index: number) =>
            fields(cost, ["kind", "amount"]) &&
            integer(cost.amount) &&
            (index === 0
              ? cost.kind === "credit"
              : cost.kind === "enter_maintenance" && cost.amount === 1),
        ),
    )
  );
}

/** Current operational facts only. Future windows and receiver activations are
 * not simulated. Cost and move eligibility remain with their existing owners. */
export function maintenanceIceSupportFunction(
  state: GameState,
  server: CorpServer,
  sourceId: CardInstanceId,
  currentActions: readonly LegalAction[],
) {
  const source = state.cardInstances[sourceId]!;
  if (!knownIceSupport(cardImplementationForDefinitionId(source.definitionId)))
    return;
  const active = source.rezzed === true && source.maintenance !== true;
  const installTargets: Array<{
    cardInstanceId: CardInstanceId;
    creditsWithSource: number;
    creditsWithoutSource: number;
  }> = [];
  if (
    active &&
    state.activeSide === "corp" &&
    state.timingPoint === "corp_action.main" &&
    !state.run &&
    !state.pendingChoice &&
    state.corp.clicks >= 1
  ) {
    const without: GameState = {
      ...state,
      cardInstances: {
        ...state.cardInstances,
        [sourceId]: { ...source, maintenance: true },
      },
    };
    // Consume the already generated real offers. Debt, restricted actions,
    // uniqueness and placement remain with their normal generation owners.
    const installs = currentActions.filter(
      (action) =>
        action.side === "corp" &&
        action.type === "install_card" &&
        action.payload?.placement === "ice" &&
        action.payload.serverId === server.id &&
        state.corp.hq.includes(action.source),
    );
    for (const action of installs) {
      const cardInstanceId = action.source;
      const current = quoteCorpIceInstallCost(state, cardInstanceId, server);
      const absent = quoteCorpIceInstallCost(without, cardInstanceId, server);
      if (
        action.payload?.iceInstallTotalCost !== current.finalCredits ||
        actionCreditCost(action) !==
          current.finalCredits
      )
        throw Error("maintenance_receiver_install_cost_binding_invalid");
      if (current.canPay && current.finalCredits < absent.finalCredits)
        installTargets.push({
          cardInstanceId,
          creditsWithSource: current.finalCredits,
          creditsWithoutSource: absent.finalCredits,
        });
    }
  }
  return {
    kind: "fort_ice_install_and_postpass_move" as const,
    installTargets,
    postPassTargetIceIds:
      currentPostPassOtherFortIceMove(state, sourceId)
        ?.targets.map((target) => target.iceId)
        .filter((iceId) =>
          currentActions.some(
            (action) =>
              action.side === "corp" &&
              action.type === "trigger_ability" &&
              action.source === sourceId &&
              action.payload?.fortRunWindowAbility === POST_PASS_ICE_MOVE &&
              action.payload.targetCardId === iceId &&
              action.payload.targetServerId === server.id,
          ),
        ) ?? [],
  };
}
