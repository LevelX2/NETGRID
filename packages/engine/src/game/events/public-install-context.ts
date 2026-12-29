import {
  isCardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { RUNNER_PROGRAM_TRASH_BEFORE_INSTALL_ABILITY_ID } from "../../mechanics/public-payload-schema";
import { serverChoiceDisplayLabel } from "../view/server-view";
import type { PublicContextForActionDependencies } from "./public-context-dependencies";

function publishInstalledIceTarget(
  state: GameState,
  selectedTargetId: CardInstanceId | undefined,
  context: Record<string, unknown>,
  deps: Pick<PublicContextForActionDependencies, "definitionFor">,
) {
  const selectedTarget = selectedTargetId
    ? state.cardInstances[selectedTargetId]
    : undefined;
  const selectedTargetZone = selectedTarget?.zone;
  if (
    selectedTarget !== undefined &&
    selectedTargetId !== undefined &&
    selectedTargetZone?.side === "corp" &&
    selectedTargetZone.zone === "serverIce"
  ) {
    const server = state.corp.servers.find(
      (candidate) => candidate.id === selectedTargetZone.serverId,
    );
    const icePosition = server?.ice.indexOf(selectedTargetId);
    const serverLabel = serverChoiceDisplayLabel(
      state,
      selectedTargetZone.serverId,
    );
    context.selectedTargetServerLabel = serverLabel;
    context.selectedTargetServerId = selectedTargetZone.serverId;
    if (icePosition !== undefined && icePosition >= 0)
      context.selectedTargetIcePosition = icePosition + 1;
    if (selectedTarget.rezzed) {
      context.selectedTargetDefinitionId = selectedTarget.definitionId;
      context.selectedTargetLabel = deps.definitionFor(
        state,
        selectedTargetId,
      ).title;
    }
  }
}

export function applyPublicInstallContext(
  state: GameState,
  legalAction: LegalAction,
  context: Record<string, unknown>,
  cardId: CardInstanceId | undefined,
  deps: Pick<PublicContextForActionDependencies, "definitionFor">,
): void {
  const discount = legalAction.payload;
  const installed = discount?.boundProgramInstallId;
  if (
    typeof installed === "string" &&
    state.runner.rig.programs.includes(installed)
  ) {
    const program = state.cardInstances[installed]!;
    publishInstalledIceTarget(state, program.selectedCardId, context, deps);
    if (program.selectedSubtype && !discount?.delayedInstallSubtype)
      context.installedProgramSubtype = program.selectedSubtype;
  }
  if (discount?.hardwareInstallDiscountAmount !== undefined) {
    if (
      typeof discount.hardwareInstallDiscountSourceDefinitionIds !== "string" ||
      !discount.hardwareInstallDiscountSourceDefinitionIds.length ||
      !Number.isSafeInteger(discount.hardwareInstallDiscountAmount) ||
      Number(discount.hardwareInstallDiscountAmount) <= 0 ||
      !Number.isSafeInteger(discount.hardwareInstallDiscountPaidCredits) ||
      Number(discount.hardwareInstallDiscountPaidCredits) < 0 ||
      !isCardDefinitionId(discount.hardwareInstallDiscountTargetDefinitionId)
    )
      throw Error("public_hardware_install_discount_unbound");
    for (const key of [
      "hardwareInstallDiscountSourceDefinitionIds",
      "hardwareInstallDiscountAmount",
      "hardwareInstallDiscountPaidCredits",
      "hardwareInstallDiscountTargetDefinitionId",
    ] as const)
      context[key] = discount[key];
  }
  if (legalAction.payload?.archivesRootInstalled === true) {
    const p = legalAction.payload;
    if (
      !isCardDefinitionId(p.sourceDefinitionId) ||
      !isCardDefinitionId(p.targetCardDefinitionId) ||
      typeof p.targetCardInstanceId !== "string" ||
      typeof p.serverId !== "string" ||
      p.serverId === "new_remote" ||
      typeof p.serverLabel !== "string" ||
      typeof p.installCreditsPaid !== "number" ||
      !Number.isSafeInteger(p.installCreditsPaid) ||
      p.installCreditsPaid < 0
    )
      throw new Error("public_archives_root_install_result_binding_missing");
    context.archivesRootInstalled = true;
    for (const key of [
      "sourceDefinitionId",
      "targetCardDefinitionId",
      "targetCardInstanceId",
      "serverId",
      "serverLabel",
      "installCreditsPaid",
    ] as const)
      context[key] = p[key];
  }
  if (
    legalAction.type === "install_card" ||
    legalAction.payload?.drawInstallStatus === "installed" ||
    legalAction.payload?.hardwareInstallBundleStatus === "installed" ||
    legalAction.payload?.reserveTradeOriginActionId !== undefined
  ) {
    const definition =
      legalAction.side === "runner" && cardId
        ? deps.definitionFor(state, cardId)
        : undefined;
    if (
      legalAction.payload?.placement === "ice" ||
      legalAction.payload?.placement === "root"
    ) {
      context.installPlacement = legalAction.payload.placement;
    }
    context.zoneLabel =
      legalAction.side === "runner"
        ? definition?.type === "resource"
          ? "Resource"
          : "Rig"
        : legalAction.payload?.placement === "ice"
          ? "ICE"
          : "Remote";
    if (
      legalAction.side === "runner" &&
      legalAction.payload?.runnerProgramTrashBeforeInstall === true
    ) {
      context.abilityId = RUNNER_PROGRAM_TRASH_BEFORE_INSTALL_ABILITY_ID;
      context.effectKind = "install_card";
      if (definition) {
        context.sourceDefinitionId = definition.id;
        context.installedProgramDefinitionId = definition.id;
      }
      if (legalAction.payload.runnerProgramTrashChoiceOpened === true) {
        context.installDeferredForMemory = true;
        const host = legalAction.payload.hostOnCardId;
        if (typeof host === "string")
          context.hostDefinitionId = deps.definitionFor(state, host).id;
      }
    }
    if (legalAction.payload?.hiddenRunnerResourceInstall === true) {
      // Hidden Runner resources expose only a stable slot identity at install
      // time; the actual card identity remains private until a reveal path runs.
      context.redactedKind = "hidden_runner_resource";
      context.hiddenRunnerResourceInstall = true;
      if (typeof legalAction.payload.hiddenResourceSlotId === "string")
        context.hiddenResourceSlotId = legalAction.payload.hiddenResourceSlotId;
    }
    for (const key of [
      "agendaPointCostPaid",
      "deckUniqueReplacement",
      "forfeitedAgendaCardId",
      "spentAgendaCardId",
      "iceInstallIndex",
      "iceInstallBaseCost",
      "iceInstallAdditionalCost",
      "iceInstallIncreaseSourceDefinitionIds",
      "iceInstallReduction",
      "iceInstallReductionSourceDefinitionIds",
      "iceInstallTotalCost",
      "installCostPaid",
      "runnerInstallNormalCreditsPaid",
      "runnerInstallHostedCreditsPaid",
      "runnerInstallRecurringCreditsPaid",
      "runnerInstallTemporaryCreditsPaid",
      "runnerInstallPaymentSourceDefinitionIds",

      "runnerHardwareInstallGrantSpent",
      "runnerHardwareInstallGrantSourceDefinitionId",
      "runnerResourceInstallSurchargeAmount",
      "runnerResourceInstallSurchargeSourceDefinitionIds",
      "recurringCreditsLoaded",
      "replacedRootIndices",
      "rootReplacementSingleMainSlot",
    ]) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
    if (definition?.type === "program" && cardId) {
      const instance = state.cardInstances[cardId];
      const hostId = instance?.hostedOn;
      if (
        instance?.selectedSubtype &&
        instance.selectedSubtype === legalAction.payload?.selectedSubtype
      )
        context.installedProgramSubtype = instance.selectedSubtype;
      if (hostId)
        context.hostDefinitionId = deps.definitionFor(state, hostId).id;
    }
    const selectedCardId = legalAction.payload?.selectedCardId;
    const selectedTargetIsPublic = (legalAction.targetRequirements ?? []).some(
      (requirement) =>
        requirement.kind === "card" && requirement.visibility === "public",
    );
    const selectedTargetId =
      typeof selectedCardId === "string" && selectedTargetIsPublic
        ? selectedCardId
        : undefined;
    publishInstalledIceTarget(state, selectedTargetId, context, deps);
  }
}
