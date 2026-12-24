import { returnActingSide } from "../../mechanics/acting-side";
import {
  assertRunnerMayTrashCorpCards,
  runnerMayTrashCorpCards,
} from "../../ability-engine/runner-corp-trash-prohibition";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  RandomPurposeCode,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PlayerAction,
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { trashCorpRdTopFacedown } from "../hidden-zone/corp-rd-trash";
import { shuffleStateIds } from "../state/draw-random";
import { removeFromAllZones } from "../state/zone-mutation";

const RECYCLE = "runner_license.archives_shuffle";

export function licensedRdTrashRule(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  return instance?.faceup &&
    instance.controller === "runner" &&
    !instance.maintenance &&
    state.runner.rig.resources.includes(id)
    ? engineCardByDefinitionId(instance.definitionId)?.engine
        .runnerRdTopTrashAfterSuccess
    : undefined;
}

export function canTrashRdThroughLicense(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const rule = licensedRdTrashRule(state, id);
  return (
    rule !== undefined &&
    runnerMayTrashCorpCards(state) &&
    state.activeSide === "runner" &&
    state.timingPoint === "runner_action.main" &&
    state.runner.clicks > 0 &&
    state.runnerTurnFlags?.successfulRdRunThisTurn === true &&
    state.corp.rd.length >= rule.amount
  );
}

export function resolveLicensedRdTrash(
  state: GameState,
  action: LegalAction,
): void {
  const rule = licensedRdTrashRule(state, action.source);
  if (action.side !== "runner" || !rule)
    throw Error("licensed_rd_trash_source_unbound");
  assertRunnerMayTrashCorpCards(state);
  const ids = trashCorpRdTopFacedown(state, rule.amount, "runner");
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "license_trash_rd_top",
    hiddenZoneMutationKind: "move",
    hiddenZoneAffectedCardCount: ids.length,
    hiddenZoneContentsChanged: true,
    hiddenZoneChangesRd: true,
    licenseRdTrashSourceDefinitionId:
      state.cardInstances[action.source]!.definitionId,
    licenseRdTrashedCount: ids.length,
    licenseRdRemainingCount: state.corp.rd.length,
  };
}

export function isLicenseArchivesShuffleChoice(source: string): boolean {
  return isChoiceSourceOf(source, RECYCLE);
}

export function offerLicenseArchivesShuffle(
  state: GameState,
  action: LegalAction,
  sourceCardInstanceId: CardInstanceId,
  sourceCardDefinitionId: CardDefinitionId,
): void {
  if (!state.corp.archives.length) return;
  state.pendingChoice = {
    choiceId: `license_archives_${state.stateVersion + 1}_${sourceCardInstanceId}`,
    source: bindChoiceSource(RECYCLE, { resumeSide: state.activeSide }),
    sourceCardInstanceId,
    sourceCardDefinitionId,
    side: "corp",
    kind: "select_option",
    presentationKey: "runner_license_archives_shuffle",
    prompt: "Gesamtes Archiv in F&E mischen?",
    options: [
      { id: "shuffle", label: "Archiv in F&E mischen", value: "shuffle" },
      { id: "decline", label: "Archiv liegen lassen", value: "decline" },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  state.activeSide = "corp";
  action.payload = {
    ...action.payload,
    corpTrashedLicenseSourceDefinitionId: sourceCardDefinitionId,
    licenseArchivesShuffleStage: "offered",
    licenseArchivesShuffleCount: state.corp.archives.length,
  };
}

export function resolveLicenseArchivesShuffle(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const c = state.pendingChoice;
  if (
    !c ||
    !isLicenseArchivesShuffleChoice(c.source) ||
    c.side !== "corp" ||
    action.side !== "corp" ||
    !c.sourceCardDefinitionId ||
    !c.sourceCardInstanceId ||
    engineCardByDefinitionId(c.sourceCardDefinitionId)?.engine
      .runnerLicenseCorpTrash?.kind !== "corp_may_shuffle_archives_into_rd"
  )
    throw Error("license_archives_shuffle_unbound");
  const selection = selectedChoiceIds(player.selectedChoices);
  const resume = readChoiceBindings(c.source, RECYCLE)?.resumeSide;
  if (
    selection.length !== 1 ||
    !["shuffle", "decline"].includes(selection[0]!) ||
    !resume
  )
    throw Error("license_archives_shuffle_option_invalid");
  delete state.pendingChoice;
  returnActingSide(state, resume);
  action.payload = {
    ...action.payload,
    choiceVisibility:
      selection[0] === "shuffle" ? "hidden_info_barrier" : "public",
    corpTrashedLicenseSourceDefinitionId: c.sourceCardDefinitionId,
    licenseArchivesShuffleStage:
      selection[0] === "shuffle" ? "shuffled" : "declined",
    licenseArchivesShuffleCount:
      selection[0] === "shuffle" ? state.corp.archives.length : 0,
  };
  if (selection[0] !== "shuffle") return;
  const archives = state.corp.archives.slice();
  for (const id of archives) removeFromAllZones(state, id);
  state.corp.rd = shuffleStateIds(
    state,
    [...state.corp.rd, ...archives],
    [
      RandomPurposeCode.CorpLicenseArchivesShuffle,
      c.sourceCardDefinitionId,
      state.stateVersion + 1,
    ],
  );
  for (const id of state.corp.rd) {
    const card = state.cardInstances[id]!;
    card.faceup = false;
    card.rezzed = false;
    delete card.publiclyKnownInstallation;
    card.zone = { side: "corp", zone: "rd" };
  }
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "license_archives_into_rd",
    hiddenZoneMutationKind: "shuffle",
    hiddenZoneAffectedCardCount: archives.length,
    hiddenZoneContentsChanged: archives.length > 0,
    hiddenZoneOrderChanged: state.corp.rd.length > 1,
    hiddenZoneChangesRd: archives.length > 0 || state.corp.rd.length > 1,
  };
}
