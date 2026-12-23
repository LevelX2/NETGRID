import type { GameState, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Shared paid installation quote for initial pools and installation-dependent
 * strength, plus Cyberpunk crew used by breach events. The callback executes
 * placement, history and the native checkpoint; all receivers are rederived,
 * never patched from the previous board. */
export function visibleRunnerInitialPoolInstallQuote(
  state: GameState,
  action: LegalAction,
  install: () => GameState,
): LegalAction["runnerInitialPoolInstallQuote"] {
  if (
    action.side !== "runner" ||
    action.type !== "install_card" ||
    action.timingPoint !== "runner_action.main" ||
    state.run ||
    !state.runner.grip.includes(action.source)
  )
    return;
  const target = state.cardInstances[action.source]!;
  const installed = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
  const installationStrength = [...installed, target.instanceId].some((id) =>
    cardImplementationForDefinitionId(
      state.cardInstances[id]!.definitionId,
    )?.modifiers?.some(
      (m) =>
        m.kind === "icebreaker_strength" &&
        m.condition.kind === "installed_card_this_turn",
    ),
  );
  if (
    !cardImplementationForDefinitionId(target.definitionId)
      ?.restrictedHostedCreditSource &&
    !installationStrength &&
    !CARD_DEFINITIONS_BY_ID[target.definitionId]?.subtypes.includes("cyberpunk")
  )
    return;
  if (action.expiresAtStateVersion !== state.stateVersion)
    throw Error("initial_pool_install_quote_unbound");
  const frame = {
    schemaVersion: "runner-initial-pool-install-v1" as const,
    visibility: "runner_private" as const,
    assumption: "after_current_install_before_next_action" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    targetCardInstanceId: target.instanceId,
    targetDefinitionId: target.definitionId,
    costs: structuredClone(action.costs),
    options: structuredClone(action.payload),
  };
  if (
    action.choiceRequirements?.length ||
    action.payload?.runnerProgramTrashBeforeInstall
  )
    return { ...frame, complete: false, reason: "pending_installation" };
  const after = install();
  if (
    after.pendingChoice ||
    after.runnerCostPenaltySupportWindow ||
    after.pendingMaintenanceEntryCreditRewards ||
    after.pendingCorpCreditGainReplacement ||
    after.runnerDrawSequence ||
    after.pendingCorpDraw
  )
    return { ...frame, complete: false, reason: "pending_installation" };
  // Unknown information-changing or incomplete transitions provide no invented after-state.
  if (
    after.randomCounter !== state.randomCounter ||
    after.winner ||
    after.run ||
    JSON.stringify(after.runner.grip) !==
      JSON.stringify(
        state.runner.grip.filter((id) => id !== target.instanceId),
      ) ||
    JSON.stringify(after.runner.stack) !== JSON.stringify(state.runner.stack) ||
    JSON.stringify(after.corp.hq) !== JSON.stringify(state.corp.hq) ||
    JSON.stringify(after.corp.rd) !== JSON.stringify(state.corp.rd)
  )
    return { ...frame, complete: false, reason: "unresolved_transition" };
  const beforeBoard = visibleRunnerRunContinuationBoard(state);
  const afterBoard = visibleRunnerRunContinuationBoard({
    ...after,
    stateVersion: state.stateVersion,
  });
  const geometry = (b: typeof beforeBoard) =>
    b.servers.map((s) => ({
      id: s.id,
      ice: s.ice.map((c) => c.instanceId),
      root: s.root.map((c) => c.instanceId),
    }));
  const knownCorp = new Map(
    beforeBoard.servers
      .flatMap((s) => [...s.ice, ...s.root])
      .filter((c) => c.known)
      .map((c) => [c.instanceId, c.definitionId]),
  );
  const knownRunner = new Map(
    [
      ...state.runner.grip,
      ...state.runner.heap,
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
      ...state.runner.rig.resources,
    ].map((id) => [id, state.cardInstances[id]!.definitionId]),
  );
  if (
    JSON.stringify(geometry(beforeBoard)) !==
      JSON.stringify(geometry(afterBoard)) ||
    afterBoard.servers.some((s) =>
      [...s.ice, ...s.root].some(
        (c) => c.known && knownCorp.get(c.instanceId) !== c.definitionId,
      ),
    ) ||
    afterBoard.own.rig?.some(
      (c) => knownRunner.get(c.instanceId) !== c.definitionId,
    ) ||
    !afterBoard.own.rig?.some((c) => c.instanceId === target.instanceId)
  )
    return { ...frame, complete: false, reason: "unresolved_transition" };
  return { ...frame, complete: true, after: afterBoard };
}
