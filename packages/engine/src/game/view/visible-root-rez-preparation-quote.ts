import type {
  CorpRootRezPreparationQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  quoteCorpRezCost,
  quoteCorpRootRezCost,
} from "../payment/corp-rez-cost";
import { runStartOtherFortIceMoveGeometry } from "../run/run-start-other-fort-ice-move";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { definitionFor } from "../state/card-server-lookup";

const moveKind = "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";
const closed = (value: object, keys: string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

export function visibleRootRezPreparationQuote(
  state: GameState,
  action: LegalAction,
): CorpRootRezPreparationQuote | undefined {
  if (action.side !== "corp") return;
  const choice = state.pendingChoice;
  const subtypeChoice =
    action.type === "resolve_choice" &&
    choice?.source === "corp.rez_ice_subtype" &&
    choice.continuation?.family === "corp_rez_subtype";
  if (action.type !== "rez_card" && !subtypeChoice) return;
  const sourceId = subtypeChoice ? choice.sourceCardInstanceId : action.source;
  const source = sourceId && state.cardInstances[sourceId];
  const server =
    sourceId && state.corp.servers.find((s) => s.root.includes(sourceId));
  if (
    !source ||
    !server ||
    source.rezzed !== subtypeChoice ||
    source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    return;
  const implementation = cardImplementationForDefinitionId(source.definitionId);
  const modifiers = implementation?.modifiers;
  const discount =
    implementation &&
    closed(implementation, [
      "cardDefinitionId",
      "rezTargetBinding",
      "modifiers",
    ]) &&
    implementation.rezTargetBinding?.kind === "choose_ice_subtype_on_rez" &&
    implementation.rezTargetBinding.stores === "selectedSubtype" &&
    implementation.rezTargetBinding.visibility === "public" &&
    modifiers?.length &&
    modifiers.every(
      (m) =>
        m.kind === "rez_cost" &&
        m.operation === "reduce" &&
        m.activeWhile === "rezzed" &&
        m.sourceZone === "corp_root" &&
        m.visibility === "public" &&
        m.appliesTo?.cardType === "ice" &&
        m.appliesTo.sameServerAsSource === true &&
        Number.isSafeInteger(m.amount) &&
        m.amount > 0,
    );
  const window =
    implementation?.fortRunWindows?.length === 1
      ? implementation.fortRunWindows[0]
      : undefined;
  const movement =
    implementation &&
    closed(implementation, ["cardDefinitionId", "fortRunWindows"]) &&
    window?.kind === moveKind &&
    window.timing === "run_start_before_first_approach";
  const protection =
    implementation &&
    closed(implementation, ["cardDefinitionId", "modifiers"]) &&
    modifiers?.length &&
    modifiers.every(
      (m) =>
        m.kind === "trash_cost" &&
        m.operation === "increase" &&
        m.activeWhile === "rezzed" &&
        m.sourceZone === "corp_root" &&
        m.visibility === "public" &&
        m.sameServerAsSource === true &&
        ["asset", "upgrade"].includes(m.appliesTo?.cardType ?? "") &&
        Number.isSafeInteger(m.amount) &&
        m.amount > 0,
    );
  if ((!discount && !movement && !protection) || (subtypeChoice && !discount))
    return;
  const quote = subtypeChoice
    ? { finalCredits: 0, costs: [] }
    : quoteCorpRootRezCost(state, source.instanceId);
  if (
    quote.costs.some(
      (c) =>
        !closed(c, ["credits"]) ||
        !Number.isSafeInteger(c.credits) ||
        c.credits! < 0,
    ) ||
    action.costs.some(
      (c) =>
        !closed(c, ["credits"]) ||
        !Number.isSafeInteger(c.credits) ||
        c.credits! < 0,
    ) ||
    quote.finalCredits !==
      action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)
  )
    throw Error("root_rez_preparation_current_cost_unbound");
  const base = {
    schemaVersion: "corp-root-rez-preparation-v1" as const,
    condition: "same_board_after_source_rez" as const,
    stage: subtypeChoice
      ? ("select_rez_subtype" as const)
      : ("prepare_source_rez" as const),
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    sourceServerId: server.id,
    sourceRezCredits: quote.finalCredits,
    rootOrder: server.root.slice(),
    iceOrder: server.ice.slice(),
  };
  if (discount || protection) {
    const projected: GameState = {
      ...state,
      cardInstances: {
        ...state.cardInstances,
        [source.instanceId]: { ...source, rezzed: true, faceup: true },
      },
    };
    if (protection)
      return {
        ...base,
        kind: "local_root_trash_tax",
        receivers: server.root.flatMap((id) => {
          const card = state.cardInstances[id]!,
            definition = definitionFor(state, id);
          if (
            id === source.instanceId ||
            card.controller !== "corp" ||
            !["asset", "upgrade"].includes(definition.type) ||
            !Number.isSafeInteger(definition.trashCost)
          )
            return [];
          const before = quoteAccessTrashCost(
              state,
              id,
              definition,
              definition.trashCost!,
            ),
            after = quoteAccessTrashCost(
              projected,
              id,
              definition,
              definition.trashCost!,
            );
          return after.totalCost > before.totalCost
            ? [
                {
                  cardInstanceId: id,
                  definitionId: card.definitionId,
                  beforeCredits: before.totalCost,
                  afterCredits: after.totalCost,
                },
              ]
            : [];
        }),
      };
    if (
      !implementation?.rezTargetBinding ||
      (source.selectedSubtype !== undefined && subtypeChoice)
    )
      throw Error("root_rez_preparation_subtype_binding_unbound");
    const beforeSourceRez: GameState = {
      ...state,
      cardInstances: {
        ...state.cardInstances,
        [source.instanceId]: { ...source, rezzed: false },
      },
    };
    return {
      ...base,
      kind: "local_ice_rez_discount",
      subtypeOptions: implementation.rezTargetBinding.choices.map(
        (subtype) => ({
          subtype,
          receivers: server.ice.flatMap((id) => {
            const ice = state.cardInstances[id]!;
            if (
              ice.rezzed ||
              ice.maintenance ||
              ice.controller !== "corp" ||
              cardImplementationForDefinitionId(ice.definitionId)?.variableRez
            )
              return [];
            const selectedSource: GameState = {
              ...projected,
            // The conditional branch has completed this exact mandatory choice.
            // Leaving it pending would deliberately keep its discount inactive.
            pendingChoice: subtypeChoice ? undefined : projected.pendingChoice,
              cardInstances: {
                ...projected.cardInstances,
                [source.instanceId]: {
                  ...projected.cardInstances[source.instanceId]!,
                  selectedSubtype: subtype,
                },
              },
            };
            const before = quoteCorpRezCost(beforeSourceRez, id),
              after = quoteCorpRezCost(selectedSource, id);
            if (
              [before, after].some((q) =>
                q.costs.some(
                  (c) =>
                    !closed(c, ["credits"]) ||
                    !Number.isSafeInteger(c.credits) ||
                    c.credits! < 0,
                ),
              )
            )
              return [];
            return after.finalCredits < before.finalCredits
              ? [
                  {
                    cardInstanceId: id,
                    definitionId: ice.definitionId,
                    beforeCredits: before.finalCredits,
                    afterCredits: after.finalCredits,
                  },
                ]
              : [];
          }),
        }),
      ),
    };
  }
  if (
    window?.kind !== moveKind ||
    window.costs.length !== 1 ||
    window.costs[0]?.kind !== "credit" ||
    !Number.isSafeInteger(window.costs[0].amount) ||
    window.costs[0].amount < 0
  )
    throw Error("root_rez_preparation_movement_cost_unbound");
  return {
    ...base,
    kind: "run_start_ice_move",
    capabilityKey: window.capabilityKey,
    activationCredits: window.costs[0].amount,
    donors: runStartOtherFortIceMoveGeometry(state, server.id),
  };
}
