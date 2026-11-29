import { ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS, type PublicGameEvent } from "@netgrid/shared";
import type { LegalAction } from "../lib/presented-player-view";

type PayloadLike = Record<string, unknown> | undefined;

export function isRunCreditLossReplacementPayload(
  payload: PayloadLike,
): boolean {
  return payload?.accessReplacement === "runner_spend_corp_lose_credits";
}

export function runStartRedirectResult(payload: PayloadLike) {
  const targets = payload?.targets;
  const targetFields =
    targets && typeof targets === "object" && !Array.isArray(targets)
      ? (targets as Record<string, unknown>)
      : undefined;
  const text = (key: string) =>
    stringValue(payload?.[key]) ?? stringValue(targetFields?.[key]);
  const decision = text("startOfRunRedirectDecision");
  if (
    payloadAbilityId(payload) !== "start_run_redirect_to_source_fort" &&
    decision !== "apply" &&
    decision !== "pass"
  )
    return null;
  const amounts = payload?.amounts;
  const amountFields =
    amounts && typeof amounts === "object" && !Array.isArray(amounts)
      ? (amounts as Record<string, unknown>)
      : undefined;
  return {
    decision,
    originalServer: text("originalServerLabel") ?? text("originalServerId"),
    redirectedServer:
      text("redirectedServerLabel") ?? text("redirectedServerId"),
    paidCredits:
      numberValue(payload?.paidCredits) ?? numberValue(amountFields?.paidCredits),
  };
}

export function payloadAbilityId(payload: PayloadLike): string | null {
  const stable = stringValue(payload?.abilityId);
  if (stable) return stable;
  for (const field of ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS) {
    const discriminator = stringValue(payload?.[field]);
    if (discriminator) return discriminator;
  }
  return (
    stringValue(payload?.hiddenZoneAction) ??
    stringValue(payload?.agendaAbility)
  );
}

export function payloadHasAbility(
  payload: PayloadLike,
  abilityId: string,
): boolean {
  return payloadAbilityId(payload) === abilityId;
}

export function payloadRandomRoll(payload: PayloadLike): number | undefined {
  const amounts = payload?.amounts;
  return (
    numberValue(payload?.randomRoll) ??
    numberValue(payload?.dieRoll) ??
    (amounts && typeof amounts === "object" && !Array.isArray(amounts)
      ? numberValue((amounts as Record<string, unknown>).randomRoll)
      : undefined) ??
    numberValue(payload?.v1921DieRoll)
  );
}

export function isDataFortReclamationInstallPayload(
  payload: PayloadLike,
): boolean {
  return payloadHasAbility(
    payload,
    "v1922_data_fort_reclamation_install_sequence",
  );
}

export function isDataFortReclamationRezPayload(payload: PayloadLike): boolean {
  return payloadHasAbility(payload, "v1922_data_fort_reclamation_rez_sequence");
}

export function isExposeServerCardPayload(payload: PayloadLike): boolean {
  return payloadHasAbility(payload, "v1911_expose_server_card");
}

export function isExposeOutermostIceEachDataFortPayload(
  payload: PayloadLike,
): boolean {
  return payloadHasAbility(
    payload,
    "v1911_expose_outermost_ice_each_data_fort",
  );
}

export function isSecurityPurgePayload(payload: PayloadLike): boolean {
  return (
    payloadHasAbility(payload, "v1922_security_purge") ||
    payloadHasAbility(payload, "agenda_purge")
  );
}

export function actionNeedsRegionReplacementConfirmation(
  action: Partial<Pick<LegalAction, "payload" | "side" | "type">>,
): boolean {
  return (
    action.side === "corp" &&
    action.type === "install_card" &&
    action.payload?.regionReplacementWarning === true
  );
}

export function actionHasAbility(
  action: Partial<Pick<LegalAction, "payload">>,
  abilityId: string,
): boolean {
  return payloadHasAbility(action.payload, abilityId);
}

export function publicEventHasAbility(
  event: PublicGameEvent,
  abilityId: string,
): boolean {
  return payloadHasAbility(event.publicPayload, abilityId);
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}
