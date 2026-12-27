import { basicResourceTrashPayment } from "./chronicle-corp-resource-trash";
import { endTurnSourceTrash } from "./leave-play-payment";
import type { EventFacts, EventDraft } from "./event-facts";
import {
  sideLabel,
  phrase,
  possessiveFor,
  actionCountText,
  joinChronicleParts,
  cardCountText,
  safeLabel,
} from "./wording";
import { accessServerStatusLabel } from "./locations";
import { numberValue, stringValue } from "./payload";
import { purgeableRunnerVirusCounterSummaryParts } from "./purge";

export function describeTimeExpired(facts: EventFacts, item: EventDraft): void {
  const { label, actor } = facts;
  item.category = "danger";
  item.importance = "critical";
  item.title =
    label ??
    `${actor ? sideLabel(actor) : "Eine Seite"} verliert durch Zeitablauf.`;
  item.chips.push("Spielerzeit");
}

export function describeGameCreated(item: EventDraft): void {
  item.category = "system";
  item.visibility = "system";
  item.title = "Das Spiel wurde erstellt.";
  item.chips.push("Spielstart");
}

export function describeMandatoryDraw(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject, turnChip, actor, side, isAi } = facts;
  item.category = "turn";
  item.title = phrase(
    subject,
    `${possessiveFor(actor, side, isAi)} Pflichtkarte gezogen`,
  );
  item.chips.push("Pflichtkarte", ...(turnChip ? [turnChip] : []));
}

export function describeTrashResource(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject } = facts;
  item.category = "danger";
  item.importance = "important";
  const { amount: paid, card } = basicResourceTrashPayment(facts.event, facts.context);
  item.cardTitle = card;
  item.visibility = "public";
  item.title = phrase(
    subject,
    `${card} für ${paid} ${paid === 1 ? "Credit" : "Credits"} getrasht`,
  );
  item.chips.push("Resource", "Trashen");
}

export function describeDeclineTrash(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject, serverLabel } = facts;
  item.category = "run";
  item.title = phrase(
    subject,
    `${serverLabel ? `den ${accessServerStatusLabel(serverLabel)}` : "den Zugriff"} abgeschlossen`,
  );
  item.chips.push("Zugriff", ...(serverLabel ? [serverLabel] : []));
}

export function describeRemoveTag(facts: EventFacts, item: EventDraft): void {
  const { subject } = facts;
  item.category = "danger";
  item.importance = "important";
  item.title = phrase(subject, "einen Tag entfernt");
  item.chips.push("Tag entfernt");
}

export function describePurgeVirusCounters(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { payload, subject } = facts;
  const removed = numberValue(payload.purgedVirusCounters);
  const clicks = numberValue(payload.actionCostClicks) ?? 3;
  item.category = "danger";
  item.importance = "important";
  item.visibility = "public";
  item.title = phrase(
    subject,
    removed && removed > 0
      ? `${removed} Virus-Counter entfernt`
      : "alle Virus-Counter entfernt",
  );
  item.description = `Kosten: ${clicks} Aktion${clicks === 1 ? "" : "en"}; keine Credits.`;
  item.chips.push(
    "Purge",
    `${clicks} Aktion${clicks === 1 ? "" : "en"}`,
    ...(removed && removed > 0
      ? [`${removed} entfernt`]
      : ["Alle Virus-Counter"]),
  );
}

export function describePurgeRunnerVirusCounters(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { payload, subject } = facts;
  const removed = numberValue(payload.purgedRunnerVirusCounters);
  const debt = numberValue(payload.actionDebtAdded) ?? 3;
  const summaryParts = purgeableRunnerVirusCounterSummaryParts(payload);
  const mustVerb = subject === "Du" ? "musst" : "muss";
  item.category = "danger";
  item.importance = "important";
  item.visibility = "public";
  item.title = `${phrase(
    subject,
    removed && removed > 0
      ? `${removed} Runner-Virus-Counter entfernt`
      : "Runner-Virus-Counter entfernt",
  )} und ${mustVerb} ${actionCountText(debt)} aussetzen`;
  item.description = `${summaryParts.length > 0 ? `Entfernt: ${joinChronicleParts(summaryParts)}. ` : ""}${subject} ${mustVerb} dafür die nächsten ${actionCountText(debt)} aussetzen.`;
  item.chips.push(
    "Runner-Virus-Purge",
    `${actionCountText(debt)} Schuld`,
    ...(removed && removed > 0
      ? [`${removed} entfernt`]
      : ["Runner-Virus-Counter"]),
    ...summaryParts.slice(0, 3),
  );
}

export function describeForgoAction(facts: EventFacts, item: EventDraft): void {
  const { payload, actionUse, subject } = facts;
  const paid = numberValue(payload.actionDebtPaid) ?? 1;
  const debtBefore = numberValue(payload.corpActionDebtTotalBefore);
  const debtAfter = numberValue(payload.corpActionDebtTotalAfter);
  const totalDebt =
    actionUse && debtBefore !== undefined
      ? actionUse.start + debtBefore - 1
      : undefined;
  const progress =
    actionUse && totalDebt !== undefined
      ? `Aktion ${actionUse.start} von ${totalDebt}`
      : actionCountText(paid);
  item.category = "danger";
  item.visibility = "public";
  item.title = `${subject} setzt ${progress} aus`;
  item.description =
    debtAfter === undefined
      ? undefined
      : debtAfter > 0
        ? `Aktionsschuld: noch ${actionCountText(debtAfter)} offen.`
        : "Die Aktionsschuld ist vollständig abgetragen.";
  item.chips.push(
    "Aktionsschuld",
    "Ausgesetzt",
    ...(actionUse && totalDebt !== undefined
      ? [`${actionUse.start}/${totalDebt}`]
      : [`-${paid} Aktion${paid === 1 ? "" : "en"}`]),
    ...(debtAfter !== undefined
      ? [debtAfter > 0 ? `${debtAfter} offen` : "Schuld beglichen"]
      : []),
  );
}

export function describeMoveToSetAside(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject } = facts;
  item.category = "card";
  item.importance = "important";
  item.title = phrase(
    subject,
    `${item.cardTitle ?? "eine Karte"} in Set Aside bewegt`,
  );
  item.chips.push("Set Aside");
}

export function describeMoveToRemovedFromGame(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject } = facts;
  item.category = "danger";
  item.importance = "important";
  item.title = phrase(
    subject,
    `${item.cardTitle ?? "eine Karte"} aus dem Spiel entfernt`,
  );
  item.chips.push("Removed");
}

export function describeReturnFromSetAside(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject } = facts;
  item.category = "card";
  item.title = phrase(
    subject,
    `${item.cardTitle ?? "eine Karte"} aus Set Aside zurückgeholt`,
  );
  item.chips.push("Set Aside");
}

export function describeChangeCardControl(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject } = facts;
  item.category = "card";
  item.importance = "important";
  item.title = phrase(
    subject,
    `die Kontrolle von ${item.cardTitle ?? "einer Karte"} geändert`,
  );
  item.chips.push("Kontrolle");
}

export function describeEndTurn(facts: EventFacts, item: EventDraft): void {
  const {
    hiddenZoneAction,
    titlesForDefinitionIds,
    payload,
    subject,
    shellTradersAbility,
    shellTradersTargetTitle,
    turnChip,
  } = facts;
  const forgone = numberValue(payload.runnerEndTurnActionsForgone);
  if (forgone !== undefined) {
    item.category = "turn";
    item.title = phrase(
      subject,
      forgone === 0
        ? "das Zugende eingeleitet"
        : `das Zugende eingeleitet und auf ${forgone} ${forgone === 1 ? "Aktion" : "Aktionen"} verzichtet`,
    );
    return;
  }
  const trash = endTurnSourceTrash(payload);
  if (trash) {
    const source = facts.titleForDefinitionId(trash.sourceDefinitionId) ?? trash.sourceTitle;
    if (!source) throw Error("chronicle_end_turn_trash_source_missing");
    item.title = phrase(subject, `${source} am Zugende getrasht`);
    item.category = "card";
    return;
  }
  if (hiddenZoneAction === "temporary_program_install_end_turn_return") {
    const returnedTitles = titlesForDefinitionIds(
      stringValue(payload.returnedCardDefinitionIds),
    );
    const returnedCount =
      numberValue(payload.returnedCount) ?? returnedTitles.length;
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      returnedTitles.length > 0
        ? `${returnedTitles.join(", ")} vom Rig auf die Hand zurückgenommen`
        : `${cardCountText(returnedCount)} vom Rig auf die Hand zurückgenommen`,
    );
    item.chips.push("Zugende", "Rig → Hand", `${returnedCount}`);
    return;
  }
  if (shellTradersAbility === "start_turn_remove_shell_counter") {
    const remaining = numberValue(payload.remainingCounters) ?? 0;
    const installed = payload.installedFromSpecialZone === true;
    const pendingMemory = payload.shellAutoInstallPendingMemoryTrash === true;
    item.category = "card";
    item.importance = installed || pendingMemory ? "important" : "normal";
    item.title = phrase(
      subject,
      `1 Shell-Counter von ${shellTradersTargetTitle ?? "einer Karte"} entfernt${installed ? "; Karte kostenlos installiert" : pendingMemory ? "; MU muss freigemacht werden" : ""}`,
    );
    item.chips.push(
      "The Shell Traders",
      "Shell -1",
      `${remaining} übrig`,
      ...(installed ? ["Installiert"] : []),
      ...(pendingMemory ? ["MU freimachen"] : []),
    );
    return;
  }
  item.category = "turn";
  item.title = phrase(
    subject,
    `den Zug beendet${turnChip ? ` (${turnChip})` : ""}`,
  );
  item.chips.push("Zugende", ...(turnChip ? [turnChip] : []));
}

export function describeSystemAction(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { actor, subject, label } = facts;
  item.category = "system";
  item.visibility = "system";
  item.title = actor
    ? phrase(subject, "eine legale Aktion ausgeführt")
    : "Das Spiel hat einen Systemschritt ausgeführt.";
  item.chips.push("Aktion");
  if (!item.description && label)
    item.description = `Hinweis: ${safeLabel(label)}`;
}
