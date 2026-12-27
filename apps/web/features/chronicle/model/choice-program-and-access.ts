import type { EventFacts, EventDraft } from "./event-facts";
import { stringValue, numberValue } from "./payload";
import { phrase, cardCountText } from "./wording";

export function describeProgramAndAccessChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const { payload, sourceDefinitionId, subject } = facts;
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
