import type {
  CardInstanceId,
  ServerId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

type Runtime = {
  options: (state: GameState) => LegalAction[];
  installWithoutClick: (state: GameState, action: LegalAction) => void;
  clone: (state: GameState) => GameState;
};
let runtime: Runtime | undefined;
export const CORP_HQ_INSTALL_SEQUENCE = "corp.install_hq_in_sequence";

export function configureCorpHqInstallSequenceRuntime(
  registered: Runtime,
): void {
  runtime = registered;
}
function runtimeForSequence() {
  if (!runtime) throw Error("corp_hq_install_sequence_runtime_missing");
  return runtime;
}

function safeProjection(
  state: GameState,
  action: LegalAction,
): GameState | undefined {
  const rt = runtimeForSequence();
  const next = rt.clone(state);
  delete next.pendingChoice;
  delete next.corpHqInstallSequence;
  try {
    rt.installWithoutClick(next, structuredClone(action));
  } catch {
    return undefined;
  }
  return !next.winner && !next.pendingChoice ? next : undefined;
}

function hasEnoughInstalls(state: GameState, count: number): boolean {
  if (count === 0) return true;
  if (state.corp.hq.length < count) return false;
  const options = runtimeForSequence().options(state);
  if (!options.length) return false;
  if (count === 1) return true;
  for (const action of options) {
    const next = safeProjection(state, action);
    if (next && hasEnoughInstalls(next, count - 1)) return true;
  }
  return false;
}

function activeLocalFort(state: GameState, source: CardInstanceId): Exclude<ServerId, "new_remote"> | undefined {
  const instance = state.cardInstances[source];
  if (!instance?.rezzed || instance.maintenance || instance.zone.side !== "corp" || instance.zone.zone !== "serverRoot") return;
  const serverId = instance.zone.serverId;
  const fort = state.corp.servers.find((s) => s.id === serverId);
  return fort?.kind === "remote" && fort.root.includes(source) ? fort.id : undefined;
}

function installationOptions(state: GameState, serverId?: ServerId): LegalAction[] {
  return runtimeForSequence().options(state).filter((action) => !serverId || action.payload?.serverId === serverId);
}

export function canStartCorpHqInstallSequence(
  state: GameState,
  count: number,
  localSource?: CardInstanceId,
): boolean {
  if (localSource !== undefined) {
    const fort = activeLocalFort(state, localSource);
    return count === 1 && !state.corpHqInstallSequence && !!fort && installationOptions(state, fort).length > 0;
  }
  return (
    count === 3 &&
    !state.corpHqInstallSequence &&
    hasEnoughInstalls(state, count)
  );
}

function installKey(action: LegalAction): string {
  const p = action.payload;
  return JSON.stringify([
    action.source,
    p?.serverId,
    p?.placement,
    p?.iceInstallIndex,
    p?.replacedRootCardId,
  ]);
}

export function startCorpHqInstallSequence(
  state: GameState,
  action: LegalAction,
  source: CardInstanceId,
  count: number,
  sameFortThenRoll?: true,
) {
  const localSource = sameFortThenRoll ? source : undefined;
  if (action.side !== "corp" || !canStartCorpHqInstallSequence(state, count, localSource))
    throw Error("corp_hq_install_sequence_not_legal");
  state.corpHqInstallSequence = {
    sourceId: source,
    installedIds: [],
    remaining: count,
    ...(localSource ? { localDie: { serverId: activeLocalFort(state, localSource)! } } : {}),
  };
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    sourceDefinitionId: definitionFor(state, source).id,
  };
  resumeCorpHqInstallSequence(state);
}

export function resumeCorpHqInstallSequence(state: GameState) {
  const sequence = state.corpHqInstallSequence;
  if (!sequence || state.pendingChoice || state.winner) return;
  if (!sequence.remaining) {
    if (!sequence.localDie) delete state.corpHqInstallSequence;
    return;
  }
  const offered = installationOptions(state, sequence.localDie?.serverId)
    .filter((action) => {
      if (sequence.remaining === 1) return true;
      const projected = safeProjection(state, action);
      return (
        !!projected && hasEnoughInstalls(projected, sequence.remaining - 1)
      );
    });
  const distinct = [
    ...new Map(offered.map((action) => [installKey(action), action])).values(),
  ];
  if (!distinct.length)
    throw Error("corp_hq_install_sequence_no_legal_completion");
  const sourceDef = definitionFor(state, sequence.sourceId);
  const version = state.stateVersion + 1;
  state.pendingChoice = {
    choiceId: `${CORP_HQ_INSTALL_SEQUENCE}:${version}:${sequence.sourceId}:${sequence.remaining}`,
    source: CORP_HQ_INSTALL_SEQUENCE,
    side: "corp",
    sourceCardInstanceId: sequence.sourceId,
    sourceCardDefinitionId: sourceDef.id,
    kind: "select_option",
    presentationKey: sequence.localDie ? "local_install_then_die_install" : "corp_install_hq_in_sequence",
    visibility: "hidden_info_barrier",
    stateVersion: version,
    minSelections: 1,
    maxSelections: 1,
    prompt: "Wähle die nächste Installation aus dem HQ.",
    corpHqInstallSequence: { ...sequence, optionActions: distinct },
    options: distinct.map((install, i) => ({
      id: `install:${i}`,
      value: install.source,
      label: `${definitionFor(state, install.source).title} · ${install.label}`,
      metadata: {
        amount: sequence.remaining,
        ...(sequence.localDie && typeof install.payload?.iceInstallIndex === "number"
          ? { secondaryAmount: install.payload.iceInstallIndex + 1 }
          : {}),
        creditCost: install.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
        targetDefinitionId: definitionFor(state, install.source).id,
        targetTitle: install.label,
        ...(typeof install.payload?.serverId === "string"
          ? { targetServerId: install.payload.serverId as import("@netgrid/shared").ServerId }
          : {}),
        optionKind: typeof install.payload?.placement === "string"
          ? install.payload.placement
          : "root",
      },
    })),
  };
}

export function resolveCorpHqInstallSequence(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice;
  const sequence = state.corpHqInstallSequence;
  const receipt = choice?.corpHqInstallSequence;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    choice?.source !== CORP_HQ_INSTALL_SEQUENCE ||
    !receipt ||
    !sequence ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    receipt.sourceId !== sequence.sourceId ||
    receipt.remaining !== sequence.remaining ||
    selected.length !== 1
  )
    throw Error("corp_hq_install_sequence_choice_stale");
  const index = choice.options.findIndex((o) => o.id === selected[0]);
  const prior = receipt.optionActions[index];
  const fresh =
    prior && installationOptions(state, sequence.localDie?.serverId)
      .find((candidate) => installKey(candidate) === installKey(prior));
  if (
    !fresh ||
    (sequence.localDie && activeLocalFort(state, sequence.sourceId) !== sequence.localDie.serverId) ||
    !state.corp.hq.includes(fresh.source) ||
    sequence.installedIds.includes(fresh.source)
  )
    throw Error("corp_hq_install_sequence_target_stale");
  delete state.pendingChoice;
  const chosen = structuredClone(fresh);
  if (sequence.remaining > 1) {
    const projected = safeProjection(state, chosen);
    if (!projected || !hasEnoughInstalls(projected, sequence.remaining - 1))
      throw Error("corp_hq_install_sequence_suffix_stale");
  }
  runtimeForSequence().installWithoutClick(state, chosen);
  sequence.installedIds.push(chosen.source);
  sequence.remaining--;
  action.payload = {
    ...action.payload,
    ...(typeof chosen.payload?.serverId === "string" ? { serverId: chosen.payload.serverId } : {}),
    ...(typeof chosen.payload?.placement === "string" ? { placement: chosen.payload.placement } : {}),
    hiddenZoneAction: CORP_HQ_INSTALL_SEQUENCE,
    hiddenZoneBarrier: true,
    corpHqInstallSequenceCount: sequence.installedIds.length,
    corpHqInstallSequenceRemaining: sequence.remaining,
  };
  (action.resolvedEffects ??= []).push({
    effectId: `${choice.choiceId}:installed`,
    kind: "corp_hq_install_sequence",
    ...(sequence.localDie ? { reason: "local_install_then_die_installed", sourceTitle: definitionFor(state, sequence.sourceId).title } : {}),
    visibility: "public",
    side: "corp",
    sourceDefinitionId: definitionFor(state, sequence.sourceId).id,
    amount: sequence.installedIds.length,
    paidCredits: chosen.costs.reduce((sum, item) => sum + (item.credits ?? 0), 0),
  });
  if (chosen.resolvedEffects?.length)
    (action.resolvedEffects ??= []).push(...chosen.resolvedEffects);
  resumeCorpHqInstallSequence(state);
}
