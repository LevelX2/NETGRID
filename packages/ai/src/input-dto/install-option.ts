import {
  type CorpIceInstallChoiceQuote,
  type PlayerView,
  type VisibleCard,
} from "@netgrid/shared";
import { sanitizeVisibleEffectiveIceRunQuote } from "../actions/visible-effective-ice-run-quote";
import { sanitizeCorpArchivesRootRezQuote } from "../runtime/corp-archives-root-input";
import {
  sanitizeForcedIceRezChoiceQuote,
  sanitizeForcedIceRezPaymentOption,
} from "../runtime/forced-ice-rez-choice-quote";
import { LEGAL_ACTION_PAYLOAD_KEYS } from "./action-fields";
import { sanitizeAllowedPrimitiveRecord } from "./values";
import { sanitizeCorpOptionalRezChoiceQuote } from "./optional-rez";

import type { ChoiceContext, ChoiceOption } from "./choice-context";
const CORP_ICE_INSTALL_PROJECTION_KEYS = new Set(
  [...LEGAL_ACTION_PAYLOAD_KEYS].filter((key) => key.startsWith("postInstall")),
);

export function sanitizeInstallQuotes(
  {
    choice,
    playerViewSide,
    playerViewStateVersion,
    ownCredits,
    ownAgendaPoints,
    ownScoreArea,
    servers,
  }: Pick<
    ChoiceContext,
    | "choice"
    | "playerViewSide"
    | "playerViewStateVersion"
    | "ownCredits"
    | "ownAgendaPoints"
    | "ownScoreArea"
    | "servers"
  >,
  option: ChoiceOption,
  forcedIce: VisibleCard | undefined,
  forcedServer: PlayerView["servers"][number] | undefined,
) {
  const hqInstallRezOptionQuote = sanitizeCorpOptionalRezChoiceQuote(
    option.hqInstallRezOptionQuote,
    {
      choiceId: choice.choiceId,
      optionId: option.id,
      stateVersion: playerViewStateVersion,
      choiceStateVersion: choice.stateVersion,
      actorPrivateCorpChoice:
        playerViewSide === "corp" && choice.side === "corp",
      optionValue: option.value,
      optionCard: option.card,
      ownCredits,
      ownAgendaPoints,
      ownScoreArea,
      servers,
    },
  );
  const offeredIceInstall = option.corpIceInstallQuote;
  if (
    offeredIceInstall &&
    (playerViewSide !== "corp" ||
      choice.side !== "corp" ||
      offeredIceInstall.schemaVersion !== 1 ||
      offeredIceInstall.stateVersion !== playerViewStateVersion ||
      choice.stateVersion !== playerViewStateVersion ||
      offeredIceInstall.choiceId !== choice.choiceId ||
      offeredIceInstall.optionId !== option.id ||
      offeredIceInstall.sourceCardInstanceId !== choice.sourceCardInstanceId ||
      offeredIceInstall.sourceDefinitionId !== choice.sourceCardDefinitionId ||
      offeredIceInstall.cardId !== option.value ||
      offeredIceInstall.targetServerId !== option.metadata?.targetServerId ||
      offeredIceInstall.installCredits !== option.metadata?.creditCost ||
      offeredIceInstall.iceInstallIndex !== option.metadata?.iceInstallIndex ||
      (offeredIceInstall.iceInstallIndex !== undefined &&
        (!Number.isSafeInteger(offeredIceInstall.iceInstallIndex) ||
          offeredIceInstall.iceInstallIndex < 0)) ||
      typeof offeredIceInstall.actionId !== "string" ||
      !Number.isSafeInteger(offeredIceInstall.definitionId) ||
      offeredIceInstall.definitionId <= 0 ||
      !Number.isSafeInteger(offeredIceInstall.installCredits) ||
      offeredIceInstall.installCredits < 0 ||
      !offeredIceInstall.projection)
  )
    throw Error("corp_ice_install_choice_quote_invalid");
  const corpIceInstallQuote = offeredIceInstall
    ? ({
        schemaVersion: offeredIceInstall.schemaVersion,
        actionId: offeredIceInstall.actionId,
        stateVersion: offeredIceInstall.stateVersion,
        choiceId: offeredIceInstall.choiceId,
        optionId: offeredIceInstall.optionId,
        sourceCardInstanceId: offeredIceInstall.sourceCardInstanceId,
        sourceDefinitionId: offeredIceInstall.sourceDefinitionId,
        cardId: offeredIceInstall.cardId,
        definitionId: offeredIceInstall.definitionId,
        targetServerId: offeredIceInstall.targetServerId,
        installCredits: offeredIceInstall.installCredits,
        ...(offeredIceInstall.iceInstallIndex === undefined
          ? {}
          : { iceInstallIndex: offeredIceInstall.iceInstallIndex }),
        projection: sanitizeAllowedPrimitiveRecord(
          offeredIceInstall.projection,
          CORP_ICE_INSTALL_PROJECTION_KEYS,
        ),
      } satisfies CorpIceInstallChoiceQuote)
    : undefined;
  const forcedIceRezQuote =
    playerViewSide === "corp" && choice.side === "corp"
      ? sanitizeForcedIceRezChoiceQuote(
          option.forcedIceRezQuote,
          {
            choice,
            option,
            stateVersion: playerViewStateVersion,
            ownCredits,
            ownAgendaPoints,
            ice: forcedIce,
            serverId: forcedServer?.id,
          },
          sanitizeVisibleEffectiveIceRunQuote,
        )
      : undefined;
  const forcedIceRezPayment =
    playerViewSide === "corp" && choice.side === "corp"
      ? sanitizeForcedIceRezPaymentOption(option, {
          choice,
          stateVersion: playerViewStateVersion,
          ownCredits,
          ice: forcedIce,
          serverId: forcedServer?.id,
        })
      : undefined;
  const archivesRezQuote =
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.source === "corp.archives_root_install_rez"
      ? sanitizeCorpArchivesRootRezQuote(option, playerViewStateVersion)
      : undefined;
  return {
    hqInstallRezOptionQuote,
    corpIceInstallQuote,
    forcedIceRezQuote,
    forcedIceRezPayment,
    archivesRezQuote,
  };
}
