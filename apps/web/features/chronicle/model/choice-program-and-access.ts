import type { EventFacts, EventDraft } from "./event-facts";
import { stringValue, numberValue } from "./payload";
import { phrase, cardCountText } from "./wording";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { VIRAL_15_ID } from "./card-ids";

export function describeProgramAndAccessChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const {
    payload,
    sourceDefinitionId,
    titleForDefinitionId,
    sourceTitle,
    subject,
  } = facts;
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
