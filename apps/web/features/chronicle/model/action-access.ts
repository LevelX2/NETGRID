import type { EventFacts, EventDraft } from "./event-facts";
import { accessPositionFromPayload } from "../../actions/access-progress";
import { accessLocation } from "./chronicle-public-location";
import {
  highlighterAccessExplanation,
  agendaPointSuffix,
  stealCostPaymentSuffix,
  agendaPointChips,
  stealCostPaymentChips,
  freeAccessTrashSourceLabel,
} from "./access";
import { stringValue, publicRevealTitleList, numberValue } from "./payload";
import {
  accessServerLocationSuffix,
  accessChronicleLocationLabel,
  accessServerSourceSuffix,
} from "./locations";
import {
  cardDefinitionIdsFromCsv,
  cardDefinitionIdValue,
} from "../../cards/card-definition-id";
import { phrase } from "./wording";

export function describeAccessCard(facts: EventFacts, item: EventDraft): void {
  const {
    payload,
    serverLabel,
    hiddenZoneAction,
    titleForDefinitionId,
    sourceDefinitionId,
    sourceTitle,
    subject,
  } = facts;
  item.category = "run";
  item.importance = "important";
  {
    const position = accessPositionFromPayload(payload);
    const highlighterAccess = highlighterAccessExplanation(payload, position);
    const { grouped, root } = accessLocation(facts.context.runGroupServerId, payload);
    const accessOrigin = root ? "central_root" : stringValue(payload.accessOrigin);
    const location = grouped
      ? root ? " im Root" : ""
      : accessServerLocationSuffix(serverLabel, accessOrigin);
    const accessLocationLabel = grouped
      ? root ? "Root" : null
      : accessChronicleLocationLabel(serverLabel, accessOrigin);
    const protectedAccess = payload.redactedKind === "accessed_card" && !item.cardDefinitionId;
    if (protectedAccess) item.visibility = "redacted";
    const schematicsExpose =
      hiddenZoneAction ===
      "schematics_search_engine_expose_installed_cards_review";
    const source = schematicsExpose
      ? (titleForDefinitionId(sourceDefinitionId) ??
        sourceTitle ??
        "Schematics Search Engine")
      : undefined;
    const revealedTitles = schematicsExpose
      ? publicRevealTitleList(payload.publicRevealTitles)
      : [];
    const revealedDefinitionCount = schematicsExpose
      ? cardDefinitionIdsFromCsv(stringValue(payload.publicRevealDefinitionIds))
          .length
      : 0;
    const exposedCount = schematicsExpose
      ? (numberValue(payload.revealedCount) ??
        (revealedTitles.length > 0
          ? revealedTitles.length
          : revealedDefinitionCount))
      : 0;
    const exposedText =
      exposedCount === 1
        ? "eine installierte Korp-Karte"
        : `${exposedCount} installierte Korp-Karten`;
    item.title = phrase(
      subject,
      `auf ${(protectedAccess ? undefined : item.cardTitle) ?? "eine Karte"}${location} zugegriffen${schematicsExpose ? ` und ${exposedText} durch ${source} aufgedeckt` : ""}${highlighterAccess ? `, weil die Korp ${highlighterAccess.counterCount} Highlighter-Counter hat` : ""}`,
    );
    if (grouped && position && position.total > 1)
      item.title = `Karte ${position.number} von ${position.total} – ${item.title}`;
    if (schematicsExpose) {
      item.description =
        revealedTitles.length > 0
          ? `Aufgedeckt: ${revealedTitles.join(", ")}. Die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`
          : `${source} hat ${exposedText} aufgedeckt; die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`;
      item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    } else {
      item.description = highlighterAccess
        ? grouped
          ? "Highlighter erlaubt diesen zusätzlichen Zugriff."
          : `Das ist Zugriff ${highlighterAccess.accessNumber} von ${highlighterAccess.totalAccesses}; Highlighter erlaubt diesen zusätzlichen F&E-Zugriff.`
        : undefined;
    }
    item.chips.push(
      "Zugriff",
      ...(accessLocationLabel ? [accessLocationLabel] : []),
      ...(schematicsExpose
        ? [
            source ?? "Schematics Search Engine",
            "Expose",
            `${exposedCount} ${exposedCount === 1 ? "Karte" : "Karten"}`,
          ]
        : []),
      ...(highlighterAccess
        ? [
            `${highlighterAccess.counterCount} Highlighter`,
            `Zugriff ${highlighterAccess.accessNumber}/${highlighterAccess.totalAccesses}`,
          ]
        : []),
    );
  }
}

export function describeStealAgenda(facts: EventFacts, item: EventDraft): void {
  const { payload, titleForDefinitionId, subject, serverLabel, agendaPoints } =
    facts;
  item.category = "agenda";
  item.importance = "critical";
  if (
    stringValue(payload.agendaAccessReplacement) ===
      "delay_score_until_runner_next_turn_start" &&
    payload.delayedAgendaAccessScoreScheduled === true
  ) {
    const delayedSourceDefinitionId = cardDefinitionIdValue(
      payload.delayedAgendaAccessSourceDefinitionId,
    );
    const delayedSourceTitle = titleForDefinitionId(delayedSourceDefinitionId);
    if (!delayedSourceTitle) throw Error("chronicle_delayed_agenda_source_unbound");
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "die Agenda"}${accessServerSourceSuffix(serverLabel, stringValue(payload.accessOrigin))} wegen ${delayedSourceTitle} noch nicht gestohlen`,
    );
    item.description =
      "Die Agenda wird zu Beginn des nächsten Runnerzugs gewertet, wenn sie bis dahin im Fort bleibt.";
    item.chips.push(
      "Agenda",
      "Verzögert",
      ...(accessChronicleLocationLabel(
        serverLabel,
        stringValue(payload.accessOrigin),
      )
        ? [
            accessChronicleLocationLabel(
              serverLabel,
              stringValue(payload.accessOrigin),
            )!,
          ]
        : []),
      delayedSourceTitle,
    );
    return;
  }
  const points = agendaPointSuffix(agendaPoints);
  const payment = stealCostPaymentSuffix(payload);
  item.title = phrase(
    subject,
    `${item.cardTitle ?? "eine Agenda"}${accessServerSourceSuffix(serverLabel, stringValue(payload.accessOrigin))} gestohlen${points}${payment}`,
  );
  item.chips.push(
    "Steal",
    ...(accessChronicleLocationLabel(
      serverLabel,
      stringValue(payload.accessOrigin),
    )
      ? [
          accessChronicleLocationLabel(
            serverLabel,
            stringValue(payload.accessOrigin),
          )!,
        ]
      : []),
    ...agendaPointChips(agendaPoints),
    ...stealCostPaymentChips(payload),
  );
}

export function describeTrashAccessedCard(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject, serverLabel, payload } = facts;
  item.category = "card";
  item.importance = "important";
  item.title = phrase(
    subject,
    `${item.cardTitle ?? "die zugegriffene Karte"}${accessServerSourceSuffix(serverLabel, stringValue(payload.accessOrigin))} getrasht`,
  );
  {
    const freeTrashSource = freeAccessTrashSourceLabel(payload);
    if (freeTrashSource) {
      item.description = `${freeTrashSource} erlaubt dieses kostenlose Trashen auch für Karten, die normalerweise nicht getrasht werden können.`;
      item.chips.push(
        "Trashen",
        ...(serverLabel ? [serverLabel] : []),
        freeTrashSource,
        "Kostenlos",
      );
    } else {
      item.chips.push("Trashen", ...(serverLabel ? [serverLabel] : []));
    }
  }
}
