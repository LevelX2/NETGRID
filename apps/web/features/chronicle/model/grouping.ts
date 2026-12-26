import { isRemoteServerId, publicEventIdentity } from "@netgrid/shared";
import { cardRunOpening } from "./card-run-opening";
import type {
  PublicGameEvent,
  Side,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import {
  stringValue,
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
  const { nextTurnSide, turnStartOrderOpened, resolvedEffects } =
    event.publicPayload;
  if (!nextTurnSide) return null;
  const atTurnStart =
    // A flatline before the switch ends play without ever opening the next turn.
    (item.id === `${event.eventId}:game-end:flatline` &&
      event.publicPayload.gameEndReason === "flatline") ||
    (item.id === `${event.eventId}:turn-start-order` &&
      turnStartOrderOpened?.side === nextTurnSide) ||
    resolvedEffectsFromPayload(resolvedEffects).some(
      (effect) =>
        effect.atTurnStart &&
        item.id === `${event.eventId}:effect:${effect.effectId}`,
    );
  if (!atTurnStart) return null;
  return {
    label: chronicleTurnGroupLabel(
      nextTurnSide,
      eventTurnNumber ? eventTurnNumber + 1 : null,
      translate,
    ),
    kind: nextTurnSide,
  };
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
    return translate(turnNumber == null ? "group.partialTurn" : "group.turn", {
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
  const opening = cardRunOpening(event);
  if (opening) return opening.start?.serverId;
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

export function chronicleRunGroupFromEvent(event: PublicGameEvent) {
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
  if (
    !startsRun ||
    event.publicPayload.prepaidRunPaymentPending === true ||
    event.publicPayload.runnerCostPenaltySupportWindowOpened === true
  )
    return null;
  const serverId =
    stringValue(event.publicPayload.selectedServerId) ??
    resolvedServer ??
    stringValue(event.publicPayload.serverId);
  if (
    serverId !== undefined &&
    serverId !== "hq" &&
    serverId !== "rd" &&
    serverId !== "archives" &&
    !isRemoteServerId(serverId)
  )
    throw new Error("chronicle_run_server_binding_invalid");
  const { eventId, historyRevision } = publicEventIdentity(event);
  return {
    key: `run:${historyRevision}:${eventId}`,
    startedByRunner: !redirectsRun && event.publicPayload.actor === "runner",
    serverId: serverId ?? null,
    target:
      serverId ??
      stringValue(event.publicPayload.selectedServerLabel) ??
      stringValue(event.publicPayload.serverLabel),
  };
}

export function chronicleRunGroupLabelFromEvent(
  event: PublicGameEvent,
  translate?: ChronicleTranslate,
): string | null {
  const run = chronicleRunGroupFromEvent(event);
  return run && chronicleRunGroupLabel(run, translate);
}

export function chronicleRunGroupLabel(
  run: NonNullable<ReturnType<typeof chronicleRunGroupFromEvent>>,
  translate?: ChronicleTranslate,
): string {
  if (translate)
    return translate("group.run", {
      server: semanticServerLabel(run.target, translate),
    });
  return `Run auf ${displayServerLabel(run.target) ?? "einen Server"}`;
}

export function turnLabel(
  side: Side | undefined,
  turnNumber: number | undefined,
): string | undefined {
  if (!side || !turnNumber) return undefined;
  return chronicleTurnGroupLabel(side, turnNumber);
}
