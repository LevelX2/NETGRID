import { runnerTrashBlockedInFort } from "./fort-trash-protection";
import { installedArchivesRecoveryUtility } from "../hidden-zone/installed-archives-recovery-contract";
import {
  type CardDefinitionId,
  type CardInstanceId,
  type ChoiceOption,
  type ChoiceRequest,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { selectedChoiceIds } from "../choices/choice-validation";
import { assertRunnerMayTrashCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import {
  definitionFor,
  publicInstalledCorpCardIdentityKnown,
} from "../state/card-server-lookup";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import { spendCredits } from "../state/economy-mutation";

export const INSTALLED_ICE_TRASH_PROTECTION =
  "corp.installed_ice_trash_protection";

type Attempt = NonNullable<ChoiceRequest["installedIceTrashAttempt"]>;

export type InstalledIceTrashCallbacks = {
  rez: (id: CardInstanceId, action: LegalAction) => void;
  trash: (attempt: Attempt, action: LegalAction) => "trashed" | "deferred";
  complete: (attempt: Attempt, trashed: boolean, action: LegalAction) => void;
};

/** Resume only after the actual trash outcome has settled (potentially another protection). */
export function resumeInstalledIceTrashAttempt(
  state: GameState,
  receipt: Attempt,
  trashed: boolean,
  action: LegalAction,
  callbacks: InstalledIceTrashCallbacks,
): void {
  if (
    state.pendingChoice ||
    receipt.turnSerial !== (state.turnSerial ?? 0) ||
    receipt.actor !== state.activeSide ||
    receipt.runId !== state.run?.runId ||
    trashed !== state.corp.archives.includes(receipt.targetId)
  )
    throw Error("ice_trash_attempt_continuation_unbound");
  const ids = receipt.remainingIds.slice();
  while (ids.length) {
    const id = ids.shift()!;
    // Scalper and any newly active fort protection still apply to the real target.
    if (runnerTrashBlockedInFort(state, id)) continue;
    const target = attemptTarget(state, id);
    const next = {
      ...receipt,
      remainingIds: ids,
      targetId: id,
      serverId: target.server.id,
      position: target.position,
    };
    if (offer(state, next, target, action)) return;
    if (callbacks.trash(next, action) === "deferred") return;
  }
  callbacks.complete(receipt, trashed, action);
}

function attemptTarget(
  state: GameState,
  id: CardInstanceId,
  temporary = false,
) {
  const instance = state.cardInstances[id];
  if (
    instance?.owner === "corp" &&
    temporary &&
    isCurrentTemporaryIceEncounter(state, id)
  ) {
    const server = state.corp.servers.find(
      (s) => s.id === state.run?.attackedServerId,
    );
    if (!server) throw Error("ice_trash_attempt_temporary_target_missing");
    return { instance, server, position: 0 };
  }
  const zone = instance?.zone;
  if (
    instance?.owner !== "corp" ||
    zone?.side !== "corp" ||
    zone.zone !== "serverIce" ||
    definitionFor(state, id).type !== "ice"
  )
    throw Error("ice_trash_attempt_target_no_longer_installed");
  const server = state.corp.servers.find(
    (s) => s.id === zone.serverId && s.ice.includes(id),
  );
  if (!server) throw Error("ice_trash_attempt_target_slot_changed");
  return { instance, server, position: server.ice.indexOf(id) + 1 };
}

function isRunnerTurn(state: GameState) {
  return (
    state.phase === "run" ||
    state.phase === "runner_action_phase" ||
    state.phase === "runner_discard_phase"
  );
}

function optionsFor(
  state: GameState,
  target: ReturnType<typeof attemptTarget>,
): ChoiceOption[] {
  return state.corp.servers.flatMap((server) =>
    server.root.flatMap((id, index) => {
      const source = state.cardInstances[id];
      if (
        !source ||
        source.owner !== "corp" ||
        source.controller !== "corp" ||
        source.zone.side !== "corp" ||
        source.zone.zone !== "serverRoot" ||
        source.zone.serverId !== server.id ||
        source.maintenance === true
      )
        return [];
      const rule = installedArchivesRecoveryUtility(
        source.definitionId,
      )?.installedIceTrashProtection;
      if (!rule) return [];
      const rez = !source.rezzed;
      if (rez && !rule.mayRezOnAttempt) return [];
      if (
        !rez &&
        (target.position === 0 ||
          !isRunnerTurn(state) ||
          corpGeneralCreditAvailability(state) < rule.credits)
      )
        return [];
      const rezQuote = rez && quoteCorpRootRezCost(state, id);
      if (
        rezQuote &&
        (!rezQuote.canPay ||
          Number(rezQuote.publicPayload.agendaPointCost ?? 0) > 0)
      )
        return [];
      const cost = rezQuote ? rezQuote.finalCredits : rule.credits;
      const sourceLabel = `${definitionFor(state, id).title} (${server.label}, ${index + 1})`;
      const optionId = `${rez ? "rez" : "prevent"}:${id}`;
      return [
        {
          id: optionId,
          value: optionId,
          label: rez
            ? `${sourceLabel} rezzen (${cost})`
            : `${sourceLabel}: Trash verhindern (${cost})`,
          metadata: {
            optionKind: rez
              ? "rez_installed_ice_protector"
              : "prevent_installed_ice_trash",
            amount: cost,
            secondaryAmount: rule.credits,
            creditAmount: corpGeneralCreditAvailability(state),
            sourceCardInstanceId: id,
            sourceDefinitionId: source.definitionId,
            sourceServerId: server.id,
            sourceRootPosition: index + 1,
            targetCardInstanceId: target.instance.instanceId,
            targetDefinitionId: target.instance.definitionId,
            targetServerId: target.server.id,
            targetIcePosition: target.position,
          },
        },
      ];
    }),
  );
}

function attemptTargetPayload(
  state: GameState,
  target: ReturnType<typeof attemptTarget>,
  attempt: Attempt,
) {
  return {
    iceTrashAttemptOriginDefinitionId: attempt.originDefinitionId,
    iceTrashAttemptServerId: target.server.id,
    iceTrashAttemptPosition: target.position,
    ...(attempt.temporary ||
    publicInstalledCorpCardIdentityKnown(state, target.instance.instanceId)
      ? { iceTrashAttemptTargetDefinitionId: target.instance.definitionId }
      : {}),
  };
}

function offer(
  state: GameState,
  attempt: Attempt,
  target: ReturnType<typeof attemptTarget>,
  action: LegalAction,
) {
  const options = optionsFor(state, target);
  if (!options.length) return false;
  if (state.pendingChoice) throw Error("ice_trash_attempt_choice_collision");
  const version = state.stateVersion + 1;
  state.pendingChoice = {
    choiceId: `${INSTALLED_ICE_TRASH_PROTECTION}:${version}`,
    source: INSTALLED_ICE_TRASH_PROTECTION,
    stateVersion: version,
    side: "corp",
    prompt: "Versuch, installiertes ICE zu trashen",
    presentationKey: "installed_ice_trash_protection",
    kind: "select_option",
    options: [
      ...options,
      { id: "decline", label: "Trash zulassen", value: "decline" },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "hidden_info_barrier",
    installedIceTrashAttempt: attempt,
  };
  if (action.payload?.iceTrashAttemptResult === undefined)
    action.payload = {
      ...action.payload,
      ...attemptTargetPayload(state, target, attempt),
      iceTrashAttemptResult: "offered",
    };
  return true;
}

/** Only direct Runner effects enter this window. Rule/Corp/temporary ICE
 * trash follows its own mutation path and never calls this owner. */
export function openInstalledIceTrashAttempt(
  state: GameState,
  action: LegalAction,
  targetId: CardInstanceId,
  originDefinitionId: CardDefinitionId,
  after: Attempt["after"] = "none",
  remainingIds: CardInstanceId[] = [],
  printedTagAfter?: number,
  temporary = false,
): boolean {
  if (action.side !== "runner")
    throw Error("ice_trash_attempt_runner_cause_required");
  assertRunnerMayTrashCorpCards(state);
  const target = attemptTarget(state, targetId, temporary);
  return offer(
    state,
    {
      targetId,
      remainingIds,
      turnSerial: state.turnSerial ?? 0,
      actor: state.activeSide,
      serverId: target.server.id,
      position: target.position,
      ...(state.run ? { runId: state.run.runId } : {}),
      ...(temporary ? { temporary: true } : {}),
      originDefinitionId,
      after,
      ...(printedTagAfter === undefined ? {} : { printedTagAfter }),
    },
    target,
    action,
  );
}

export function resolveInstalledIceTrashAttempt(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  callbacks: InstalledIceTrashCallbacks,
) {
  const choice = state.pendingChoice;
  const receipt = choice?.installedIceTrashAttempt;
  if (
    !choice ||
    !receipt ||
    choice.source !== INSTALLED_ICE_TRASH_PROTECTION ||
    choice.choiceId !==
      `${INSTALLED_ICE_TRASH_PROTECTION}:${state.stateVersion}` ||
    choice.stateVersion !== state.stateVersion ||
    receipt.turnSerial !== (state.turnSerial ?? 0) ||
    receipt.actor !== state.activeSide ||
    receipt.runId !== state.run?.runId ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.side !== "corp"
  )
    throw Error("ice_trash_attempt_unbound");
  assertRunnerMayTrashCorpCards(state);
  const target = attemptTarget(state, receipt.targetId, receipt.temporary);
  if (
    receipt.serverId !== target.server.id ||
    receipt.position !== target.position
  )
    throw Error("ice_trash_attempt_target_slot_changed");
  const options = optionsFor(state, target);
  const id = selectedChoiceIds(player.selectedChoices)[0];
  const current = options.find((o) => o.id === id);
  const bound = choice.options.find((o) => o.id === id);
  if (
    !bound ||
    (id !== "decline" &&
      (!current ||
        JSON.stringify(current.metadata) !== JSON.stringify(bound.metadata)))
  )
    throw Error("ice_trash_attempt_option_no_longer_available");
  const base = attemptTargetPayload(state, target, receipt);
  const sourceId = current?.metadata?.sourceCardInstanceId;
  const sourceDefinition = current?.metadata?.sourceDefinitionId;
  const cost = current?.metadata?.amount;
  const complete = (trashed: boolean) =>
    resumeInstalledIceTrashAttempt(state, receipt, trashed, action, callbacks);
  delete state.pendingChoice;
  if (sourceId && typeof cost === "number" && sourceDefinition !== undefined) {
    if (current?.metadata?.optionKind === "rez_installed_ice_protector") {
      const rezAction = {
        ...action,
        payload: { ...action.payload, cardId: sourceId },
      };
      delete rezAction.resolvedEffects;
      callbacks.rez(sourceId, rezAction);
      if (!state.cardInstances[sourceId]?.rezzed || state.pendingChoice)
        throw Error("ice_trash_attempt_source_rez_not_completed");
      if (offer(state, receipt, target, action)) {
        action.payload = {
          ...action.payload,
          ...base,
          iceTrashAttemptResult: "rezzed",
          iceTrashProtectorDefinitionId: sourceDefinition,
          iceTrashAttemptCredits: cost,
        };
        return;
      }
      // A successful rez can still be useful even when there are no credits left to protect.
      if (callbacks.trash(receipt, action) === "deferred") {
        action.payload = {
          ...action.payload,
          ...base,
          iceTrashAttemptResult: "rezzed",
          iceTrashProtectorDefinitionId: sourceDefinition,
          iceTrashAttemptCredits: cost,
        };
        return;
      }
      action.payload = {
        ...action.payload,
        ...base,
        iceTrashAttemptResult: "rezzed_then_trashed",
        iceTrashProtectorDefinitionId: sourceDefinition,
        iceTrashAttemptTargetDefinitionId: target.instance.definitionId,
        iceTrashAttemptCredits: cost,
      };
      complete(true);
      return;
    }
    spendCredits(state, "corp", cost);
    action.payload = {
      ...action.payload,
      ...base,
      iceTrashAttemptResult: "prevented",
      iceTrashProtectorDefinitionId: sourceDefinition,
      iceTrashAttemptCredits: cost,
    };
    complete(false);
    return;
  }
  if (callbacks.trash(receipt, action) === "deferred") {
    // The second protection decision is still open. Keep its source private.
    action.payload = {
      ...action.payload,
      ...base,
      iceTrashAttemptResult: "deferred",
    };
    return;
  }
  action.payload = {
    ...action.payload,
    ...base,
    iceTrashAttemptResult: "trashed",
    iceTrashAttemptTargetDefinitionId: target.instance.definitionId,
  };
  complete(true);
}
