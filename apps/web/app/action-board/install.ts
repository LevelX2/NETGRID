import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import { actionPresentationText } from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "./servers";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import { runnerRigCardInstanceMarker } from "./breakers";
import { installedIceActionTargetDetail } from "./targets";
import { formatSubtypeLabel } from "./ice-badges";
import { normalizeVisibleTerms } from "./terminology";

export type InstallMenuLabel = "mode" | "heading" | "payment" | "full";

export function serverInstallActionLabel(
  action: LegalAction,
  locale: AppLocale,
): string | null {
  const serverId =
    typeof action.payload?.serverId === "string"
      ? action.payload.serverId
      : null;
  const selectedServerId =
    typeof action.payload?.selectedServerId === "string"
      ? action.payload.selectedServerId
      : null;
  if (!serverId)
    return selectedServerId
      ? actionPresentationText(locale, "actionSelectInstallServer", {
          server: localizedServerDisplayLabel(selectedServerId, locale),
        })
      : null;
  if (isNewRemoteInstallAction(action))
    return actionPresentationText(locale, "actionCreateRemote");
  const server = localizedServerDisplayLabel(serverId, locale);
  if (
    action.payload?.placement === "ice" &&
    typeof action.payload.iceInstallIndex === "number"
  )
    return actionPresentationText(
      locale,
      "actionInstallProtectServerPosition",
      {
        server,
        position: action.payload.iceInstallIndex + 1,
      },
    );
  const replacement = action.payload?.rootReplacement;
  const card = action.payload?.replacedRootCardTitle;
  const position = action.payload?.replacedRootCardPosition;
  if (
    replacement === "asset_to_asset" &&
    typeof card === "string" &&
    typeof position === "number"
  )
    return actionPresentationText(locale, "actionInstallReplaceNamedAsset", {
      server,
      card,
      position,
    });
  const key =
    action.payload?.placement === "ice"
      ? "actionInstallProtectServer"
      : action.payload?.placement === "root"
        ? replacement === "asset_to_agenda" || replacement === "asset_to_asset"
          ? "actionInstallReplaceAsset"
          : "actionInstallInServer"
        : "actionInstallOnServer";
  return actionPresentationText(locale, key, { server });
}

export function installContextLabel(
  action: LegalAction,
  knownHostTitle?: string,
): string {
  const runnerInstallPaymentLabel =
    typeof action.payload?.runnerInstallPaymentLabel === "string"
      ? action.payload.runnerInstallPaymentLabel
      : null;
  const hostOnCardId =
    typeof action.payload?.hostOnCardId === "string"
      ? action.payload.hostOnCardId
      : null;
  if (action.payload?.runnerProgramTrashBeforeInstall === true)
    return runnerInstallPaymentLabel
      ? `Mit Programmtrash und ${runnerInstallPaymentLabel.replace(/^Mit\s+/u, "").replace(/^Ohne\s+/u, "ohne ")} installieren`
      : "Mit Programmtrash installieren";
  if (hostOnCardId) {
    const hostTitle =
      knownHostTitle ?? hostedProgramInstallTargetTitle(action.label);
    if (hostTitle)
      return runnerInstallPaymentLabel
        ? `${runnerInstallPaymentLabel} in ${hostTitle} installieren`
        : `In ${hostTitle} installieren`;
    return runnerInstallPaymentLabel
      ? `${runnerInstallPaymentLabel} gehostet installieren`
      : "Gehostet installieren";
  }
  const serverLabel = serverInstallActionLabel(action, "de");
  if (serverLabel) return serverLabel;
  return runnerInstallPaymentLabel
    ? `${runnerInstallPaymentLabel} installieren`
    : "Installieren";
}

export function isRunnerProgramInstallContextAction(
  action: LegalAction,
): boolean {
  return (
    action.side === "runner" &&
    action.type === "install_card" &&
    typeof action.payload?.serverId !== "string" &&
    typeof action.payload?.selectedServerId !== "string"
  );
}

export function hasInstallPayment(action: LegalAction): boolean {
  return (
    isRunnerProgramInstallContextAction(action) &&
    (action.payload?.runnerInstallPaymentSourceIds !== undefined ||
      action.payload?.runnerInstallPaymentSourceAmounts !== undefined)
  );
}

export function installHostLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | undefined {
  const hostId = action.payload?.hostOnCardId;
  if (hostId === undefined) return undefined;
  return rigHostLabel(view, hostId, presentations, locale);
}

export function rigHostLabel(
  view: PlayerView,
  hostId: unknown,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string {
  const rig = view.own.rig ?? [];
  const host = rig.find((c) => c.instanceId === hostId);
  if (!host?.known) throw Error("card_action_program_install_host_missing");
  const title = publicCardTitle(host.definitionId, presentations, locale);
  if (!title) throw Error("card_action_program_install_host_missing");
  return [title, runnerRigCardInstanceMarker(rig, host.instanceId)]
    .filter(Boolean)
    .join(" ");
}

export function installPaymentLabels(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): Record<InstallMenuLabel, string> {
  const ids = action.payload?.runnerInstallPaymentSourceIds;
  const amounts = action.payload?.runnerInstallPaymentSourceAmounts;
  if (typeof ids !== "string" || typeof amounts !== "string")
    throw Error("runner_install_payment_presentation_missing");
  const sources = ids.split(",");
  const values = amounts.split(",");
  if (
    sources.length !== values.length ||
    new Set(sources).size !== sources.length
  )
    throw Error("runner_install_payment_presentation_invalid");
  const rig = view.own.rig ?? [];
  const payments = sources.map((id, index) => {
    const raw = values[index]!;
    const amount = Number(raw);
    if (!/^\d+$/u.test(raw) || !Number.isSafeInteger(amount))
      throw Error("runner_install_payment_presentation_invalid");
    const card = rig.find((c) => c.instanceId === id);
    if (!card?.known) throw Error("runner_install_payment_source_missing");
    const title = publicCardTitle(card.definitionId, presentations, locale);
    if (!title) throw Error("runner_install_payment_source_title_missing");
    const marker = runnerRigCardInstanceMarker(rig, id);
    const bits = actionPresentationText(
      locale,
      amount === 1 ? "installOneBit" : "installBits",
      { amount },
    );
    return { title, marker, amount, bits };
  });
  const hostTitle = installHostLabel(view, action, presentations, locale);
  const base = runnerProgramInstallModeLabel(action, locale, hostTitle);
  const mode = programInstallVariantLabel(
    view,
    action,
    presentations,
    locale,
    base,
  );
  const titles = new Set(payments.map((p) => p.title));
  const active = payments
    .filter((p) => p.amount > 0)
    .sort((a, b) =>
      (a.marker ?? "").localeCompare(b.marker ?? "", locale, { numeric: true }),
    );
  const describe = (short: boolean) => {
    if (!active.length)
      return actionPresentationText(locale, "installNoCardCredits");
    return active
      .map(({ title, marker, bits }) => {
        const source = [short && titles.size === 1 ? null : title, marker]
          .filter(Boolean)
          .join(" ");
        return source ? `${source}: ${bits}` : bits;
      })
      .join(" + ");
  };
  return {
    mode,
    heading: titles.size === 1 ? `${mode} · ${payments[0]!.title}` : mode,
    payment: describe(true),
    full: `${mode} · ${describe(false)}`,
  };
}

export function programInstallVariantLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  base: string,
): string {
  const ice = installedIceActionTargetDetail(
    view,
    action,
    presentations,
    locale,
    base,
  );
  return [
    base,
    typeof action.payload?.selectedSubtype === "string" &&
      formatSubtypeLabel(action.payload.selectedSubtype),
    ice,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function runnerProgramInstallContextLabel(
  action: LegalAction,
  locale: AppLocale,
  knownHostTitle?: string,
): string {
  if (knownHostTitle && action.payload?.runnerProgramTrashBeforeInstall)
    return runnerProgramInstallModeLabel(action, locale, knownHostTitle);
  const runnerInstallPaymentLabel =
    typeof action.payload?.runnerInstallPaymentLabel === "string"
      ? action.payload.runnerInstallPaymentLabel
      : null;
  if (locale === "de" && runnerInstallPaymentLabel)
    return installContextLabel(action, knownHostTitle);
  return runnerProgramInstallModeLabel(action, locale, knownHostTitle);
}

function runnerProgramInstallModeLabel(
  action: LegalAction,
  locale: AppLocale,
  knownHostTitle?: string,
): string {
  if (knownHostTitle && action.payload?.runnerProgramTrashBeforeInstall)
    return actionPresentationText(locale, "choiceReplaceOnHost", {
      target: knownHostTitle,
    });
  if (action.payload?.runnerProgramTrashBeforeInstall === true)
    return actionPresentationText(locale, "actionInstallWithProgramTrash");
  if (typeof action.payload?.hostOnCardId === "string") {
    const hostTitle =
      knownHostTitle ?? hostedProgramInstallTargetTitle(action.label);
    return hostTitle
      ? actionPresentationText(locale, "actionInstallIn", {
          target: hostTitle,
        })
      : actionPresentationText(locale, "actionInstallHosted");
  }
  return actionPresentationText(locale, "actionInstallNormal");
}

function hostedProgramInstallTargetTitle(label: string): string | null {
  const match = normalizeVisibleTerms(label).match(
    /^.*\sin\s+(.+?)\s+hosten(?:\s+\([^)]*\))?$/u,
  );
  return match?.[1]?.trim() || null;
}

export function isNewRemoteInstallAction(
  action: Pick<LegalAction, "type" | "payload">,
): boolean {
  return (
    action.type === "install_card" && action.payload?.serverId === "new_remote"
  );
}

export function preEncounterProgramInstallLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.type !== "install_card" ||
    action.payload?.preEncounterInstallSourceId === undefined
  )
    return null;
  const source = view.own.rig?.find(
    (card) => card.instanceId === action.payload!.preEncounterInstallSourceId,
  );
  if (!source?.known)
    throw Error("card_action_pre_encounter_install_source_missing");
  const program = view.own.gripOrHq.find(
    (card) => card.instanceId === action.payload?.cardId,
  );
  if (!program?.known)
    throw Error("card_action_pre_encounter_install_program_missing");
  const sourceTitle = publicCardTitle(
    source.definitionId,
    presentations,
    locale,
  );
  const programTitle = publicCardTitle(
    program.definitionId,
    presentations,
    locale,
  );
  if (!sourceTitle || !programTitle)
    throw Error("card_action_pre_encounter_install_presentation_missing");
  let hostTitle: string | undefined;
  if (action.payload?.hostOnCardId !== undefined) {
    const host = view.own.rig?.find(
      (card) => card.instanceId === action.payload!.hostOnCardId,
    );
    if (!host?.known)
      throw Error("card_action_pre_encounter_install_host_missing");
    hostTitle = publicCardTitle(host.definitionId, presentations, locale);
    if (!hostTitle)
      throw Error(
        "card_action_pre_encounter_install_host_presentation_missing",
      );
  }
  const mode = programInstallVariantLabel(
    view,
    action,
    presentations,
    locale,
    runnerProgramInstallContextLabel(action, locale, hostTitle),
  );
  return `${sourceTitle}: ${programTitle} · ${mode}`;
}
