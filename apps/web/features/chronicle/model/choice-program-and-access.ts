import type { EventFacts, EventDraft } from "./event-facts";
import {
  definitionIdFromRecord,
  stringValueFromRecord,
  payloadNumberValue,
  payloadBooleanValue,
  stringValue,
  numberValue,
  resolvedEffectsFromPayload,
} from "./payload";
import {
  joinChronicleParts,
  phrase,
  creditText,
  creditLabel,
  cardCountText,
} from "./wording";
import {
  cardDefinitionIdsFromCsv,
  cardDefinitionIdValue,
} from "../../cards/card-definition-id";
import { VIRAL_15_ID } from "./card-ids";
import { isPattelAccessCounterType } from "./counters";

export function describeProgramAndAccessChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const {
    abilityId,
    payload,
    sourceDefinitionId,
    titleForDefinitionId,
    sourceTitle,
    titlesForDefinitionIds,
    subject,
  } = facts;
  if (abilityId === "runner_program_trash_before_install") {
    const installedDefinitionId =
      definitionIdFromRecord(payload.targets, "installedProgramDefinitionId") ??
      sourceDefinitionId;
    const installedTitle =
      titleForDefinitionId(installedDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "das Programm";
    const trashedTitles = titlesForDefinitionIds(
      stringValueFromRecord(payload.targets, "trashedCardDefinitionIds"),
    );
    const trashedCount =
      payloadNumberValue(payload, "trashedCount") ?? trashedTitles.length;
    const trashedText =
      trashedTitles.length > 0
        ? joinChronicleParts(trashedTitles)
        : trashedCount > 0
          ? `${trashedCount} Programm${trashedCount === 1 ? "" : "e"}`
          : undefined;
    const installed = payloadBooleanValue(payload, "installed") === true;
    const memoryUsedAfter = payloadNumberValue(payload, "memoryUsedAfter");
    const memoryLimitAfter = payloadNumberValue(payload, "memoryLimitAfter");
    item.category = "card";
    item.importance = installed ? "important" : "normal";
    item.visibility = "public";
    item.cardDefinitionId = installedDefinitionId ?? item.cardDefinitionId;
    item.cardTitle = installedTitle;
    item.title = installed
      ? phrase(
          subject,
          `${installedTitle} im Rig installiert${
            trashedText
              ? ` und dafür ${trashedText} getrasht, um MU freizumachen`
              : ""
          }`,
        )
      : phrase(
          subject,
          `${installedTitle} nicht installiert; MU wurde nicht freigemacht`,
        );
    item.description =
      memoryUsedAfter !== undefined && memoryLimitAfter !== undefined
        ? `MU nach Installation: ${memoryUsedAfter}/${memoryLimitAfter}.`
        : installed
          ? undefined
          : "Die Installation wurde abgebrochen, weil nicht genug MU freigemacht wurde.";
    item.chips.push(
      installedTitle,
      "Programmtrash",
      installed ? "Installiert" : "Nicht installiert",
      installed ? "MU freigemacht" : "MU blockiert",
      ...(trashedCount > 0 ? [`${trashedCount} Trash`] : []),
      ...trashedTitles,
    );
    return true;
  }
  if (payload.runnerMemoryCheckpointResolved === true) {
    const trashedDefinitionIds = cardDefinitionIdsFromCsv(
      stringValue(payload.trashedCardDefinitionIds),
    );
    const trashedTitles = titlesForDefinitionIds(
      stringValue(payload.trashedCardDefinitionIds),
    );
    const trashedCount =
      numberValue(payload.trashedProgramCount) ?? trashedTitles.length;
    const trashedText =
      trashedTitles.length > 0
        ? joinChronicleParts(trashedTitles)
        : `${trashedCount} Programm${trashedCount === 1 ? "" : "e"}`;
    const memoryFreed = numberValue(payload.memoryFreed);
    const memoryUsedAfter = numberValue(payload.runnerMemoryUsedAfter);
    const memoryLimitAfter = numberValue(payload.runnerMemoryLimitAfter);
    const descriptionParts = [
      memoryUsedAfter !== undefined && memoryLimitAfter !== undefined
        ? `MU danach: ${memoryUsedAfter}/${memoryLimitAfter}`
        : undefined,
      memoryFreed !== undefined ? `${memoryFreed} MU freigemacht` : undefined,
    ].filter((part): part is string => part !== undefined);
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = trashedDefinitionIds[0] ?? item.cardDefinitionId;
    item.cardTitle =
      trashedTitles.length === 1 ? trashedTitles[0] : item.cardTitle;
    item.title = phrase(subject, `${trashedText} für das MU-Limit getrasht`);
    item.description =
      descriptionParts.length > 0
        ? `${descriptionParts.join("; ")}.`
        : undefined;
    item.chips.push(
      "MU-Checkpoint",
      "Programm getrasht",
      `${trashedCount} Trash`,
      ...trashedTitles,
      ...(memoryUsedAfter !== undefined && memoryLimitAfter !== undefined
        ? [`MU ${memoryUsedAfter}/${memoryLimitAfter}`]
        : []),
    );
    return true;
  }
  {
    const hiddenZoneAction = stringValue(payload.hiddenZoneAction);
    const programTrashCount = numberValue(payload.programTrashCount);
    const isViral15ProgramTrash =
      hiddenZoneAction === "v1922_viral_15_program_trash" ||
      (sourceDefinitionId === VIRAL_15_ID && programTrashCount !== undefined);
    if (isViral15ProgramTrash && programTrashCount !== undefined) {
      const source =
        titleForDefinitionId(sourceDefinitionId ?? VIRAL_15_ID) ??
        sourceTitle ??
        item.cardTitle ??
        "Viral 15";
      const trashedDefinitionId = cardDefinitionIdValue(
        payload.trashedCardDefinitionId,
      );
      const trashedTitle =
        titleForDefinitionId(trashedDefinitionId) ??
        stringValue(payload.trashedTitle) ??
        `${programTrashCount} Programm${programTrashCount === 1 ? "" : "e"}`;
      item.category = "danger";
      item.importance = "critical";
      item.visibility = "public";
      item.cardDefinitionId = sourceDefinitionId ?? VIRAL_15_ID;
      item.cardTitle = source;
      item.title = phrase(subject, `${trashedTitle} durch ${source} getrasht`);
      item.description =
        "Der Programmtrash wurde über eine Runner-private Auswahl aufgelöst; verdeckte Hand- oder Stack-Daten bleiben verborgen.";
      item.chips.push(source, "Programm getrasht", trashedTitle);
      return true;
    }
  }
  {
    const ambushEffect = resolvedEffectsFromPayload(
      payload.resolvedEffects,
    ).find(
      (effect) =>
        (effect.visibility === "hidden_info_barrier" ||
          stringValue(effect.reason) === "access_effect" ||
          isPattelAccessCounterType(effect.counterType)) &&
        (cardDefinitionIdValue(effect.sourceDefinitionId) ||
          stringValue(effect.sourceTitle)),
    );
    const ambushDefinitionId =
      cardDefinitionIdValue(payload.ambushDefinitionId) ??
      cardDefinitionIdValue(payload.accessEffectSourceDefinitionId) ??
      cardDefinitionIdValue(ambushEffect?.sourceDefinitionId);
    const ambushPaidCost =
      numberValue(payload.ambushPaidCost) ??
      (isPattelAccessCounterType(ambushEffect?.counterType) &&
      payload.ambushPaymentDeclined !== true
        ? 3
        : undefined);
    if (
      ambushDefinitionId &&
      (ambushPaidCost !== undefined ||
        payload.ambushPaymentDeclined === true ||
        ambushEffect)
    ) {
      const source =
        titleForDefinitionId(ambushDefinitionId) ??
        stringValue(ambushEffect?.sourceTitle) ??
        sourceTitle ??
        item.cardTitle ??
        "Access-Ambush";
      item.category = "run";
      item.importance =
        ambushPaidCost === 0 || payload.ambushPaymentDeclined === true
          ? "normal"
          : "important";
      item.visibility = "public";
      item.cardDefinitionId = item.cardDefinitionId ?? ambushDefinitionId;
      item.cardTitle = item.cardTitle ?? source;
      item.title =
        ambushPaidCost && ambushPaidCost > 0
          ? phrase(
              subject,
              `${creditText(ambushPaidCost)} für den Access-Ambush von ${source} bezahlt`,
            )
          : payload.ambushPaymentDeclined === true
            ? phrase(subject, `den Access-Ambush von ${source} nicht bezahlt`)
            : phrase(subject, `den Access-Ambush von ${source} ausgelöst`);
      item.chips.push(
        "Access-Ambush",
        source,
        ambushPaidCost && ambushPaidCost > 0
          ? `${ambushPaidCost} ${creditLabel(ambushPaidCost)}`
          : payload.ambushPaymentDeclined === true
            ? "Nicht bezahlt"
            : "Ausgelöst",
      );
      return true;
    }
  }
  if (sourceDefinitionId === 411) {
    const decision = stringValue(payload.employeeEmpowermentStartDrawDecision);
    const drawn =
      numberValue(payload.drawnCards) ?? numberValue(payload.drawnCount) ?? 0;
    item.category = "card";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = item.cardTitle ?? "Employee Empowerment";
    item.title =
      decision === "draw"
        ? phrase(
            subject,
            `${item.cardTitle} genutzt und ${cardCountText(drawn)} zusätzlich gezogen`,
          )
        : phrase(subject, `${item.cardTitle} übersprungen`);
    item.chips.push(
      "Employee Empowerment",
      "Start-of-turn",
      decision === "draw" ? "Zusatzkarte" : "Übersprungen",
    );
    return true;
  }
  return false;
}
