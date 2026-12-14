import { stringValue, numberValue } from "./payload";
import { counterLabel } from "./counters";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import {
  titleForDefinitionId,
  titlesForDefinitionIds,
  iceTitlesForDefinitionIds,
} from "./card-titles";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { displayServerLabel } from "./locations";
import { joinChronicleParts } from "./wording";

export function purgeableRunnerVirusCounterSummaryParts(
  payload: Record<string, unknown>,
): string[] {
  const summary = stringValue(payload.purgedCounterSummary);
  if (!summary) return [];
  return summary
    .split(";")
    .map((part) => part.trim())
    .flatMap((part) => {
      const match = part.match(/:([a-z_]+)=(\d+)$/);
      const counterType = match?.[1];
      const amount = Number(match?.[2]);
      if (!counterType || !Number.isInteger(amount) || amount <= 0) return [];
      return [`${amount} ${counterLabel(counterType)}`];
    });
}

export function securityPurgeChronicleSummary(
  payload: Record<string, unknown>,
  fallbackTitle: string | null | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): { title: string; description?: string; chips: string[] } {
  const agendaTitle =
    fallbackTitle ??
    titleForDefinitionId(
      cardDefinitionIdValue(payload.sourceDefinitionId),
      cardPresentationsById,
    ) ??
    "Security Purge";
  const revealedCount = numberValue(payload.revealedCount) ?? 0;
  const installedIceCount = numberValue(payload.installedIceCount) ?? 0;
  const revealedIceCount =
    numberValue(payload.revealedIceCount) ?? installedIceCount;
  const trashedCount = numberValue(payload.trashedCount) ?? 0;
  const pendingTrashCount = numberValue(payload.pendingTrashCount) ?? 0;
  const runnerReviewOpened = payload.agendaPurgeRunnerReviewOpened === true;
  const runnerReviewResolved = payload.agendaPurgeRunnerReviewResolved === true;
  const revealedTitles = titlesForDefinitionIds(
    stringValue(payload.publicRevealDefinitionIds),
    cardPresentationsById,
  );
  const revealedIceTitles = iceTitlesForDefinitionIds(
    stringValue(payload.publicRevealDefinitionIds),
    cardPresentationsById,
  );
  const installedTitles = titlesForDefinitionIds(
    stringValue(payload.installedIceDefinitionIds),
    cardPresentationsById,
  );
  const installedServerLabels = (
    stringValue(payload.installedIceServerLabels) ?? ""
  )
    .split(",")
    .map((label) => displayServerLabel(label.trim()))
    .filter((label): label is string => Boolean(label));
  const trashedTitles = titlesForDefinitionIds(
    stringValue(payload.trashedDefinitionIds),
    cardPresentationsById,
  );
  const revealedDescription =
    revealedTitles.length > 0
      ? `Aufgedeckt: ${revealedTitles.join(", ")}`
      : undefined;
  const targetChoiceResolved =
    payload.securityPurgeTargetChoiceResolved === true ||
    payload.agendaPurgeTargetChoiceResolved === true;
  const targetChoiceOpened =
    payload.securityPurgeTargetChoiceOpened === true ||
    payload.agendaPurgeTargetChoiceOpened === true;
  if (
    runnerReviewResolved &&
    revealedIceCount === 0 &&
    installedIceCount === 0 &&
    trashedCount > 0
  ) {
    const trashDescription =
      trashedTitles.length > 0
        ? `Offen getrasht: ${joinChronicleParts(trashedTitles)}`
        : `${trashedCount} ${trashedCount === 1 ? "Karte wurde" : "Karten wurden"} offen getrasht`;
    return {
      title: `${revealedCount} Security-Purge-${revealedCount === 1 ? "Karte" : "Karten"} angesehen; kein ICE gefunden`,
      description: [revealedDescription, trashDescription]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Security Purge",
        revealedCount > 0 ? `Top ${revealedCount}` : "F&E Reveal",
        "Kein ICE",
        `${trashedCount} Trash`,
      ],
    };
  }
  if (targetChoiceResolved) {
    const singleInstalledTitle = installedTitles[0];
    const singleServerLabel = installedServerLabels[0];
    const installedPairs = installedTitles.map((title, index) => {
      const serverLabel = installedServerLabels[index];
      return serverLabel ? `${title} vor ${serverLabel}` : title;
    });
    const installedDescription =
      installedPairs.length > 0
        ? `Installiert und gerezzt: ${installedPairs.join("; ")}`
        : `${installedIceCount} ICE installiert und gerezzt`;
    const trashDescription =
      trashedTitles.length > 0
        ? `Getrasht: ${joinChronicleParts(trashedTitles)}`
        : trashedCount > 0
          ? `${trashedCount} übrige ${trashedCount === 1 ? "Karte" : "Karten"} getrasht`
          : undefined;
    return {
      title:
        installedIceCount === 1 && singleInstalledTitle && singleServerLabel
          ? `${singleInstalledTitle} durch ${agendaTitle} vor ${singleServerLabel} installiert und gerezzt`
          : `${agendaTitle} aufgelöst: ${installedIceCount} ICE installiert und gerezzt`,
      description: [revealedDescription, installedDescription, trashDescription]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Security Purge",
        revealedCount > 0 ? `Top ${revealedCount}` : "F&E Reveal",
        `${installedIceCount} ICE`,
        ...installedServerLabels,
        `${trashedCount} Trash`,
      ],
    };
  }
  if (runnerReviewResolved && targetChoiceOpened) {
    const iceText =
      revealedIceTitles.length > 0
        ? `ICE zur Installation: ${joinChronicleParts(revealedIceTitles)}`
        : `${revealedIceCount} ICE gefunden`;
    return {
      title: `${revealedCount} Security-Purge-${revealedCount === 1 ? "Karte" : "Karten"} angesehen`,
      description: [
        revealedDescription,
        `${iceText}; die Korp wählt jetzt die Zielserver`,
        `${pendingTrashCount} Nicht-ICE ${pendingTrashCount === 1 ? "wird" : "werden"} anschließend offen getrasht`,
      ]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Security Purge",
        "Runner bestätigt",
        `${revealedIceCount} ICE`,
        `${pendingTrashCount} Trash offen`,
      ],
    };
  }
  if (runnerReviewOpened) {
    return {
      title: `${agendaTitle} gescored und ${revealedCount} F&E-Karten aufgedeckt`,
      description: [
        revealedDescription,
        "Der Runner sieht die Karten an; erst nach seiner Bestätigung wird der Effekt fortgesetzt",
      ]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Score",
        "F&E Reveal",
        revealedCount > 0 ? `Top ${revealedCount}` : "",
        "Runner-Anzeige offen",
      ],
    };
  }
  if (targetChoiceOpened) {
    const iceText =
      revealedIceTitles.length > 0
        ? `ICE zur Installation: ${joinChronicleParts(revealedIceTitles)}`
        : `${revealedIceCount} ICE gefunden`;
    return {
      title: `${agendaTitle} gescored und ${revealedCount} F&E-Karten aufgedeckt`,
      description: [
        revealedDescription,
        `${iceText}; die Korp wählt Zielserver`,
        `${pendingTrashCount} Nicht-ICE ${pendingTrashCount === 1 ? "wird" : "werden"} anschließend getrasht`,
      ]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Score",
        "F&E Reveal",
        revealedCount > 0 ? `Top ${revealedCount}` : "",
        `${revealedIceCount} ICE`,
        `${pendingTrashCount} Trash offen`,
      ],
    };
  }
  return {
    title: `${agendaTitle} gescored und ${revealedCount} F&E-Karten aufgedeckt`,
    description: [
      revealedDescription,
      installedIceCount > 0
        ? `${installedIceCount} ICE installiert und gerezzt; ${trashedCount} Nicht-ICE getrasht`
        : `Kein ICE gefunden; ${trashedCount} Nicht-ICE getrasht`,
    ]
      .filter((part): part is string => Boolean(part))
      .join(". "),
    chips: [
      "Score",
      "F&E Reveal",
      revealedCount > 0 ? `Top ${revealedCount}` : "",
      `${installedIceCount || revealedIceCount} ICE`,
      `${trashedCount} Trash`,
    ],
  };
}
