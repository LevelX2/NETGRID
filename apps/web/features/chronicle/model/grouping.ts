import type {
  PublicGameEvent,
  Side,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import {
  stringValue,
  sideValue,
  resolvedEffectsFromPayload,
  payloadBooleanValue,
} from "./payload";
import type {
  ChronicleItem,
  ChronicleTranslate,
  ChronicleCategory,
} from "./types";
import { runTargetFromLabel, displayServerLabel } from "./locations";
import { chronicleServerLabel as semanticServerLabel } from "./chronicle-public-location";

export function isDiscardPhaseResolution(event: PublicGameEvent): boolean {
  const payload = event.publicPayload ?? {};
  return (
    payload.discardResolved === true ||
    stringValue(payload.hiddenZoneAction) === "discard_phase"
  );
}

export function chronicleGroupLabel(item: ChronicleItem): string {
  return item.groupLabel;
}

export function chronicleItemBelongsToSystemSetup(
  item: ChronicleItem,
): boolean {
  return item.visibility === "system";
}

export function chronicleStartTurnEffectGroupFromEvent(
  event: PublicGameEvent,
  eventTurnNumber: number | null | undefined,
  item: ChronicleItem,
  translate?: ChronicleTranslate,
): { label: string; kind: Side } | null {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const eventActor = sideValue(payload.actor);
  if (
    !chronicleEventCanCarryNextTurnStartEffects(event, actionType) ||
    !eventActor ||
    !item.actor ||
    item.actor === eventActor
  )
    return null;
  if (!chronicleItemIsStartTurnEffectFromEvent(event, item)) return null;
  const label = chronicleTurnGroupLabel(
    item.actor,
    eventTurnNumber ? eventTurnNumber + 1 : null,
    translate,
  );
  return { label, kind: item.actor };
}

function chronicleEventCanCarryNextTurnStartEffects(
  event: PublicGameEvent,
  actionType: string,
): boolean {
  return actionType === "end_turn" || isDiscardPhaseResolution(event);
}

function chronicleItemIsStartTurnEffectFromEvent(
  event: PublicGameEvent,
  item: ChronicleItem,
): boolean {
  if (item.id === `${event.eventId}:turn-start-order`)
    return (
      (item.actor === "corp" &&
        event.publicPayload.corpStartOrderSourceDefinitionIds !== undefined) ||
      (item.actor === "runner" &&
        event.publicPayload.runnerStartOrderOpened === true)
    );
  const effectPrefix = `${event.eventId}:effect:`;
  if (!item.id.startsWith(effectPrefix)) return false;
  return resolvedEffectsFromPayload(event.publicPayload.resolvedEffects).some(
    (effect) =>
      item.id === `${effectPrefix}${effect.effectId}` &&
      (effect.reason === "start_of_turn" ||
        effect.reason === "central_run_credit_bank_filled" ||
        effect.reason === "installed_economy_start_of_corp_turn") &&
      sideValue(effect.side) === item.actor,
  );
}

export function startTurnRandomEffectOutcome(
  effect: PublicResolvedGameEffect,
): string | undefined {
  const outcome = stringValue(effect.randomEffectOutcome);
  if (
    outcome === "no_effect" ||
    outcome === "permanent_action" ||
    startTurnRandomEffectDamageType(outcome) !== undefined
  )
    return outcome;
  return undefined;
}

export function startTurnRandomEffectDamageType(
  outcome: string | undefined,
): string | undefined {
  const match = outcome?.match(/^(net|meat|core)_damage$/);
  return match?.[1];
}

export function groupLabelFor(
  category: ChronicleCategory,
  actor: Side | undefined,
  label: string | undefined,
  serverLabel: string | undefined,
  turnNumber?: number,
  turnSide?: Side,
): string {
  if (category === "system") return "System";
  if (category === "run")
    return `Run${serverLabel ? ` auf ${serverLabel}` : label && /Run auf/i.test(label) ? ` auf ${runTargetFromLabel(label)}` : ""}`;
  if (category === "turn" && actor)
    return chronicleTurnGroupLabel(actor, turnNumber);
  if (turnSide) return chronicleTurnGroupLabel(turnSide, turnNumber);
  if (actor) return chronicleTurnGroupLabel(actor, undefined);
  return "Spiel";
}

export function chronicleTurnGroupLabel(
  side: Side,
  turnNumber: number | undefined | null,
  translate?: ChronicleTranslate,
): string {
  if (translate)
    return translate("group.turn", {
      side: translate(`side.${side}`),
      number: turnNumber ?? "",
    });
  return turnNumber
    ? `Zug ${turnNumber} - ${side === "corp" ? "Korp" : "Runner"}`
    : `Zug - ${side === "corp" ? "Korp" : "Runner"}`;
}

/** Actual public run creation, including runs started by installed cards. */
export function resolvedRunStartServer(
  event: PublicGameEvent,
): string | undefined {
  const effect = resolvedEffectsFromPayload(
    event.publicPayload.resolvedEffects,
  ).find(
    (effect) => effect.kind === "start_run" && effect.visibility === "public",
  );
  if (!effect) return undefined;
  const server = stringValue(effect.serverId);
  if (!server) throw Error("chronicle_run_start_server_missing");
  return server;
}

export function chronicleRunGroupLabelFromEvent(
  event: PublicGameEvent,
  translate?: ChronicleTranslate,
): string | null {
  const actionType = stringValue(event.publicPayload.actionType) ?? event.type;
  const redirectsRun =
    event.publicPayload.startOfRunRedirectDecision === "apply" ||
    (event.publicPayload.classicDeflector === true &&
      event.publicPayload.deflectedRun === true);
  const resolvedServer = resolvedRunStartServer(event);
  const startsRun =
    resolvedServer !== undefined ||
    actionType === "start_run" ||
    (actionType === "play_event" &&
      event.publicPayload.runnerEventRun === true) ||
    (actionType === "resolve_choice" &&
      (event.publicPayload.socialEngineeringRun === true ||
        payloadBooleanValue(event.publicPayload, "autoPassChosenIce") ===
          true)) ||
    redirectsRun;
  if (!startsRun) return null;
  const serverLabel =
    resolvedServer ??
    stringValue(event.publicPayload.selectedServerLabel) ??
    stringValue(event.publicPayload.serverLabel);
  const label = stringValue(event.publicPayload.label);
  if (translate) {
    const target = serverLabel
      ? semanticServerLabel(serverLabel, translate)
      : translate("server.unknown");
    return translate("group.run", { server: target });
  }
  const target =
    (serverLabel
      ? displayServerLabel(serverLabel)
      : runTargetFromLabel(label)) ?? "einen Server";
  return `Run auf ${target}`;
}

export function turnLabel(
  side: Side | undefined,
  turnNumber: number | undefined,
): string | undefined {
  if (!side || !turnNumber) return undefined;
  return chronicleTurnGroupLabel(side, turnNumber);
}
