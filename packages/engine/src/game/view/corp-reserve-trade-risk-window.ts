import { sameOrder } from "../../mechanics/same-order";
import type { CorpPublicReserveTradeWindow, GameState } from "@netgrid/shared";
import { actionCreditCost } from "../../mechanics/action-cost";
import { isConcealedRunnerResource } from "../../mechanics/concealed-runner-resource-state";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import {
  RESERVE_TRADE_CHOICE,
  reserveTradeBinding,
} from "../install/reserve-trade-state";
import { getLegalActions } from "../legal-actions";
import {
  applyProjectedAction,
  cardsKnownToCorp,
  hiddenZonesUnchanged,
  projectCorpBoard,
  visibleCards,
  type KnownCards,
} from "./corp-projection-support";
import { publicCardReferences } from "./public-card-references";

/** Only an exhaustive public keep/install pair is quotable. The current
 * Corp end action remains unresolved; both native alternatives are risk facts,
 * not future commands. Unsupported options retain the ordinary boundary. */
export function projectPublicReserveTradeWindow(
  before: GameState,
  opened: GameState,
  sourceKnowledge?: KnownCards,
): CorpPublicReserveTradeWindow | undefined {
  const choice = opened.pendingChoice;
  if (
    opened.winner ||
    opened.activeSide !== "runner" ||
    opened.pendingCorpCreditGainReplacement ||
    !opened.pendingRunnerReserveTrade ||
    choice?.source !== RESERVE_TRADE_CHOICE ||
    choice.side !== "runner" ||
    choice.visibility !== "public" ||
    choice.stateVersion !== opened.stateVersion ||
    opened.stateVersion !== before.stateVersion + 1 ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    !Number.isSafeInteger(opened.turnSerial) ||
    opened.turnSerial !== (before.turnSerial ?? 0) + 1 ||
    !sameOrder(before.corp.hq, opened.corp.hq)
  )
    return;
  const { pending, source, rule } = reserveTradeBinding(opened);
  if (
    pending.stage !== "choosing" ||
    before.specialZones?.setAside.length !== 1 ||
    before.specialZones.setAside[0] !== pending.targetCardId ||
    opened.specialZones?.setAside.length !== 1 ||
    opened.specialZones.setAside[0] !== pending.targetCardId ||
    opened.runner.rig.resources.some((id) =>
      isConcealedRunnerResource(opened, id),
    ) ||
    choice.sourceCardInstanceId !== pending.sourceCardId ||
    choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
    pending.originActionId !== choice.choiceId ||
    rule.timing !== "owner_main_outside_run" ||
    rule.resolveAt !== "next_owner_turn_start" ||
    rule.visibility !== "public" ||
    rule.fromZone !== "heap" ||
    rule.capacity !== 1 ||
    !Array.isArray(rule.target) ||
    rule.target.length !== 1 ||
    rule.target[0] !== "hardware" ||
    rule.saleCredits !== null ||
    rule.decline !== "keep" ||
    rule.installActions !== 0 ||
    !source.faceup ||
    !opened.cardInstances[pending.targetCardId]?.faceup
  )
    return;
  const keep = choice.options.find((item) => item.id === "keep");
  const install = choice.options.find((item) => item.id.startsWith("install:"));
  const route = install?.runnerInstallAction;
  if (
    !keep ||
    !install ||
    !route ||
    keep.selectable === false ||
    install.selectable === false ||
    keep.value !== pending.targetCardId ||
    install.value !== pending.targetCardId ||
    keep.runnerInstallAction ||
    route.type !== "install_card" ||
    route.side !== "runner" ||
    route.source !== pending.targetCardId ||
    route.expiresAtStateVersion !== opened.stateVersion ||
    route.payload?.cardId !== pending.targetCardId ||
    route.payload.programReserveSourceId !== pending.sourceCardId ||
    route.payload.programReserveSourceDefinitionId !==
      pending.sourceDefinitionId ||
    route.payload.programReservePreparedTurnSerial !==
      pending.preparedTurnSerial ||
    route.payload.reserveTradeOriginActionId !== pending.originActionId ||
    route.targetRequirements.length ||
    route.choiceRequirements?.length ||
    route.costs.some(
      (cost) =>
        Object.keys(cost).some(
          (key) => key !== "clicks" && key !== "credits",
        ) ||
        (cost.clicks ?? 0) !== 0 ||
        !Number.isSafeInteger(cost.credits ?? 0) ||
        (cost.credits ?? 0) < 0,
    ) ||
    install.metadata?.installPoolCreditCost !== actionCreditCost(route)
  )
    return;
  const commands = getLegalActions(opened, "runner");
  const resolve = commands.find(
    (a) =>
      a.type === "resolve_choice" &&
      a.side === "runner" &&
      a.expiresAtStateVersion === opened.stateVersion &&
      a.choiceRequirements?.length === 1 &&
      a.choiceRequirements[0]?.choiceId === choice.choiceId &&
      a.choiceRequirements[0]?.minSelections === 1 &&
      a.choiceRequirements[0]?.maxSelections === 1 &&
      a.choiceRequirements[0]?.optionIds.length === 2 &&
      a.choiceRequirements[0]?.optionIds.includes(keep.id) &&
      a.choiceRequirements[0]?.optionIds.includes(install.id),
  );
  if (!resolve || commands.length !== 1) return;
  const known = sourceKnowledge ?? cardsKnownToCorp(before);
  const oldRefs = publicCardReferences(before, "corp");
  const sourceId = oldRefs.get(pending.sourceCardId);
  const targetId = oldRefs.get(pending.targetCardId);
  const beforeRig = runnerInstalledCardIds(before).sort();
  if (
    !sourceId ||
    !targetId ||
    known.get(sourceId) !== pending.sourceDefinitionId ||
    known.get(targetId) !== pending.targetDefinitionId ||
    new Set(beforeRig).size !== beforeRig.length ||
    beforeRig.includes(pending.targetCardId) ||
    beforeRig.some(
      (id) =>
        !before.cardInstances[id]?.faceup ||
        !oldRefs.has(id) ||
        known.get(oldRefs.get(id)!) !== before.cardInstances[id]?.definitionId,
    )
  )
    return;
  function resolvedBoard(optionId: string, installing: boolean) {
    const result = applyProjectedAction(opened, resolve!, {
      choiceId: choice!.choiceId,
      optionId,
    });
    if (!result.ok) return;
    const after = result.state;
    const target = after.cardInstances[pending.targetCardId];
    if (
      after.winner ||
      after.pendingChoice ||
      after.pendingRunnerReserveTrade ||
      after.pendingCorpCreditGainReplacement ||
      after.activeSide !== "runner" ||
      after.timingPoint !== "runner_action.main" ||
      after.stateVersion !== opened.stateVersion + 1 ||
      after.turnSerial !== opened.turnSerial ||
      !sameOrder(
        installing ? [...beforeRig, pending.targetCardId].sort() : beforeRig,
        runnerInstalledCardIds(after).sort(),
      ) ||
      !hiddenZonesUnchanged(before, after) ||
      !sameOrder(before.corp.hq, after.corp.hq) ||
      !target?.faceup ||
      (installing
        ? !after.runner.rig.hardware.includes(target.instanceId) ||
          !!target.programReserve ||
          (after.specialZones?.setAside.length ?? 0) !== 0
        : after.specialZones?.setAside.length !== 1 ||
          after.specialZones.setAside[0] !== target.instanceId ||
          target.programReserve?.sourceCardId !== pending.sourceCardId)
    )
      return;
    const { view } = projectCorpBoard(after);
    const refs = publicCardReferences(after, "corp");
    const projectedTargetId = refs.get(pending.targetCardId);
    const rawByRef = new Map(Array.from(refs, ([raw, ref]) => [ref, raw]));
    if (
      rawByRef.size !== refs.size ||
      !view.opponent.rig?.every((card) => card.known && card.faceup) ||
      !projectedTargetId ||
      refs.get(pending.sourceCardId) !== sourceId ||
      (installing
        ? projectedTargetId === targetId || known.has(projectedTargetId)
        : projectedTargetId !== targetId) ||
      visibleCards(view).some((card) => {
        if (!card.known) return false;
        const raw = rawByRef.get(card.instanceId) ?? card.instanceId;
        const previousRef = oldRefs.get(raw) ?? raw;
        const movedSpare =
          installing &&
          raw === pending.targetCardId &&
          card.instanceId === projectedTargetId &&
          previousRef === targetId;
        return (
          (!movedSpare && previousRef !== card.instanceId) ||
          known.get(previousRef) !== card.definitionId
        );
      })
    )
      return;
    return { view, projectedTargetId };
  }
  const retained = resolvedBoard(keep.id, false);
  const installed = resolvedBoard(install.id, true);
  if (!retained || !installed) return;
  return {
    complete: false,
    reason: "pending_resolution",
    publicReserveTrade: {
      additionalActions: 2,
      choiceStateVersion: opened.stateVersion,
      turnSerial: pending.turnSerial,
      sourceId,
      sourceDefinitionId: pending.sourceDefinitionId,
      targetId,
      targetDefinitionId: pending.targetDefinitionId,
      installedTargetId: installed.projectedTargetId,
      preparedTurnSerial: pending.preparedTurnSerial,
      alternatives: [
        { kind: "keep", projectedView: retained.view },
        { kind: "install", projectedView: installed.view },
      ],
    },
  };
}
