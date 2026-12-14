import type { EventFacts, EventDraft } from "./event-facts";
import {
  payloadBooleanValue,
  definitionIdFromRecord,
  numberValue,
  numberArrayValue,
  stringValue,
} from "./payload";
import {
  phrase,
  creditText,
  creditLabel,
  cardCountText,
  damageTypeLabel,
} from "./wording";
import {
  runnerHardwareDeckReplacementSuffix,
  runnerHardwareDeckReplacementChips,
} from "./installation";
import {
  installLocation,
  installAreaFromPayload,
  installDestinationForTitle,
  displayServerLabel,
  runTargetFromLabel,
  advanceTitlePart,
} from "./locations";
import {
  payloadRandomRoll,
  isRunCreditLossReplacementPayload,
  isExposeOutermostIceEachDataFortPayload,
  isSecurityPurgePayload,
} from "../../actions/action-payload";
import { playfulAiRollChips, traceStartTitle } from "./run-details";
import {
  gypsyScheduleAnalyzerChronicleSummary,
  accessReplacementEffectParts,
  agendaPointSuffix,
  agendaPointChips,
} from "./access";
import { maintenancePaymentChronicle } from "./maintenance-payment-chronicle";
import { securityPurgeChronicleSummary } from "./purge";
import {
  projectZurichScoreSummary,
  scoreAgendaPayloadEffect,
} from "./card-summary";

export function describeInstallCard(facts: EventFacts, item: EventDraft): void {
  const {
    abilityId,
    payload,
    sourceDefinitionId,
    titleForDefinitionId,
    sourceTitle,
    subject,
    mergedCardResolverEffect,
    context,
    actor,
    selectedServerLabel,
    redactedKind,
    serverLabel,
    zoneLabel,
    label,
  } = facts;
  {
    if (
      abilityId === "runner_program_trash_before_install" &&
      payloadBooleanValue(payload, "installDeferredForMemory") === true
    ) {
      const pendingDefinitionId =
        definitionIdFromRecord(
          payload.targets,
          "installedProgramDefinitionId",
        ) ?? sourceDefinitionId;
      const pendingTitle =
        titleForDefinitionId(pendingDefinitionId) ??
        sourceTitle ??
        item.cardTitle ??
        "das Programm";
      item.category = "card";
      item.visibility = "public";
      item.cardDefinitionId = pendingDefinitionId ?? item.cardDefinitionId;
      item.cardTitle = pendingTitle;
      item.title = phrase(
        subject,
        `${pendingTitle} zur Installation ausgewählt; dafür muss zuerst MU freigemacht werden`,
      );
      item.description =
        "Die Installation wird erst nach der Programmtrash-Auswahl abgeschlossen.";
      item.chips.push(pendingTitle, "Install ausstehend", "MU freimachen");
      return;
    }
    const installEffect = mergedCardResolverEffect;
    const installSuffix = installEffect?.suffix
      ? ` und ${installEffect.suffix}`
      : "";
    const deckReplacementSuffix = runnerHardwareDeckReplacementSuffix(
      payload,
      context.cardPresentationsById,
    );
    if (actor === "runner" && selectedServerLabel) {
      item.category = "card";
      item.title = phrase(
        subject,
        `${item.cardTitle ?? "eine Karte"} auf ${selectedServerLabel} ausgerichtet installiert${installSuffix}${deckReplacementSuffix}`,
      );
      item.chips.push(
        "Install",
        "Resource",
        selectedServerLabel,
        ...(installEffect?.chips ?? []),
        ...runnerHardwareDeckReplacementChips(
          payload,
          context.cardPresentationsById,
        ),
      );
    } else if (
      actor === "runner" &&
      payload.hiddenRunnerResourceInstall === true
    ) {
      item.category = "hidden";
      item.visibility = "redacted";
      item.title = phrase(
        subject,
        `eine verdeckte Ressource installiert${installSuffix}`,
      );
      item.chips.push("Verdeckt", "Ressource", ...(installEffect?.chips ?? []));
    } else if (actor === "corp" && (redactedKind || !item.cardTitle)) {
      item.category = "hidden";
      item.visibility = "redacted";
      item.title = phrase(
        subject,
        `eine verdeckte Karte${installLocation(serverLabel, zoneLabel, label)} installiert`,
      );
      item.chips.push(
        "Verdeckt",
        installAreaFromPayload(serverLabel, zoneLabel, label),
      );
    } else {
      item.category = installEffect?.category ?? "card";
      item.title = phrase(
        subject,
        `${item.cardTitle ?? "eine Karte"}${installDestinationForTitle(actor, serverLabel, zoneLabel, label)} installiert${installSuffix}${deckReplacementSuffix}`,
      );
      item.chips.push(
        "Install",
        installAreaFromPayload(serverLabel, zoneLabel, label),
        ...(installEffect?.chips ?? []),
        ...runnerHardwareDeckReplacementChips(
          payload,
          context.cardPresentationsById,
        ),
      );
    }
  }
}

export function describePlayOperation(
  facts: EventFacts,
  item: EventDraft,
): void {
  const {
    actionType,
    abilityId,
    payload,
    subject,
    playfulAiDiceLoop,
    sourceDefinitionId,
    titleForDefinitionId,
    sourceTitle,
    context,
    mergedCardResolverEffect,
    effect,
    serverLabel,
    selectedServerLabel,
    label,
  } = facts;
  if (
    actionType === "play_event" &&
    abilityId === "program_install_action_bundle"
  ) {
    const gainedActions = numberValue(payload.gainedActions) ?? 0;
    const temporaryCredits =
      numberValue(payload.temporaryProgramInstallCredits) ?? 0;
    const remaining = numberValue(
      payload.valuPakProgramInstallActionsRemaining,
    );
    item.category = "turn";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "Valu-Pak Software Bundle"} gespielt und ${gainedActions} Programminstall-Aktionen erhalten`,
    );
    item.description =
      temporaryCredits > 0
        ? `${temporaryCredits} temporärer Credit ist nur für Programminstallationen verfügbar.`
        : undefined;
    item.chips.push(
      "Event",
      `+${gainedActions} Aktionen`,
      ...(temporaryCredits > 0 ? [`+${temporaryCredits} Install-Credit`] : []),
      ...(remaining !== undefined ? [`${remaining} offen`] : []),
    );
    return;
  }
  if (
    actionType === "play_operation" &&
    abilityId === "install_action_bundle"
  ) {
    const gainedActions = numberValue(payload.gainedActions) ?? 0;
    const remaining = numberValue(
      payload.edgerunnerTempsInstallActionsRemaining,
    );
    item.category = "turn";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "Edgerunner, Inc., Temps"} gespielt und ${gainedActions} Installaktionen erhalten`,
    );
    item.chips.push(
      "Operation",
      `+${gainedActions} Installaktionen`,
      ...(remaining !== undefined ? [`${remaining} offen`] : []),
    );
    return;
  }
  if (actionType === "play_event" && playfulAiDiceLoop) {
    const dieRoll = payloadRandomRoll(payload);
    const dieRolls = numberArrayValue(
      payload.playfulAiDieRolls ?? payload.randomDiceLoopRolls,
    );
    const choiceOpened =
      (payload.playfulAiChoiceOpened ?? payload.randomDiceSplitChoiceOpened) ===
      true;
    const complete =
      (payload.playfulAiComplete ?? payload.randomDiceLoopComplete) === true;
    item.category = "card";
    item.importance = choiceOpened ? "important" : "normal";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "Playful AI"} gespielt${dieRoll !== undefined ? ` und eine ${dieRoll} gewürfelt` : ""}`,
    );
    item.description = choiceOpened
      ? "Der Wurf öffnet eine Entscheidung: Credits nehmen oder Würfel beiseitelegen."
      : complete
        ? "Die Playful-AI-Schleife ist ohne weitere Entscheidung abgeschlossen."
        : undefined;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      actionType === "play_event" ? "Event" : "Operation",
      "Playful AI",
      ...playfulAiRollChips(dieRolls, dieRoll),
      choiceOpened ? "Choice" : "Fertig",
    );
    return;
  }
  if (actionType === "play_event" && abilityId === "three_dice_gain_credits") {
    const dieRolls = numberArrayValue(payload.randomDiceLoopRolls);
    const gainedCredits = numberValue(payload.gainedCredits) ?? 0;
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "Finders Keepers";
    item.category = "economy";
    item.importance = "important";
    item.visibility = "public";
    const rollTitlePart =
      dieRolls.length > 0 ? `Würfe ${dieRolls.join(", ")} und ` : "";
    item.title = phrase(
      subject,
      `${source} gespielt: ${rollTitlePart}${creditText(gainedCredits)} erhalten`,
    );
    item.description =
      dieRolls.length > 0
        ? `Die drei öffentlichen Würfel ergeben ${creditText(gainedCredits)}.`
        : `${creditText(gainedCredits)} durch öffentliche Würfel erhalten.`;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = source;
    item.chips.push(
      "Event",
      source,
      dieRolls.length > 0 ? `Würfe ${dieRolls.join(", ")}` : "Würfel",
      `+${gainedCredits} ${creditLabel(gainedCredits)}`,
    );
    return;
  }
  if (payload.traceStarted === true) {
    const traceLimit = numberValue(payload.traceLimit);
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.title = traceStartTitle(subject, item.cardTitle, traceLimit);
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Trace",
      ...(traceLimit !== undefined ? [`Limit ${traceLimit}`] : []),
      actionType === "play_event" ? "Event" : "Operation",
    );
    return;
  }
  if (
    actionType === "play_event" &&
    stringValue(payload.accessReplacement) ===
      "reveal_rd_until_agenda_store_in_hq"
  ) {
    const summary = gypsyScheduleAnalyzerChronicleSummary(
      payload,
      item.cardTitle,
      context.cardPresentationsById,
    );
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(subject, summary.title);
    item.description = summary.description;
    item.cardDefinitionId = item.cardDefinitionId ?? summary.cardDefinitionId;
    item.cardTitle = summary.sourceTitle;
    item.chips.push(...summary.chips);
    return;
  }
  if (
    actionType === "play_event" &&
    stringValue(payload.accessReplacement) &&
    !isRunCreditLossReplacementPayload(payload)
  ) {
    const creditLoss = numberValue(payload.creditLoss) ?? 0;
    const tagsAdded = numberValue(payload.tagsAdded) ?? 0;
    const corpDrawnCount = numberValue(payload.corpDrawnCount) ?? 0;
    const gainedCredits = numberValue(payload.gainedCredits) ?? 0;
    const effectParts = accessReplacementEffectParts(
      creditLoss,
      tagsAdded,
      corpDrawnCount,
      gainedCredits,
    );
    item.category =
      tagsAdded > 0 ? "danger" : creditLoss > 0 ? "economy" : "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "eine Karte"} gespielt: ${effectParts.join(", ")}`,
    );
    item.description =
      "Der erfolgreiche Run wurde ohne Zugriff auf verdeckte Korp-Karten ersetzt.";
    item.chips.push(
      "Event",
      "Access ersetzt",
      ...(creditLoss > 0 ? [`Korp -${creditLoss}`] : []),
      ...(tagsAdded > 0
        ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
        : []),
      ...(corpDrawnCount > 0 ? [`Korp zieht ${corpDrawnCount}`] : []),
      ...(gainedCredits > 0 ? [`Runner +${gainedCredits}`] : []),
    );
    return;
  }
  if (
    actionType === "play_event" &&
    isExposeOutermostIceEachDataFortPayload(payload)
  ) {
    const exposedCount = numberValue(payload.revealedCount) ?? 0;
    const serverLabels = (stringValue(payload.exposedServerLabels) ?? "")
      .split(",")
      .map((label) => displayServerLabel(label.trim()))
      .filter((label): label is string => Boolean(label));
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "Ice and Data's Guide to the Net"} gespielt und ${cardCountText(exposedCount)} äußerstes ICE aufgedeckt`,
    );
    item.description =
      serverLabels.length > 0
        ? `Betroffene Remotes: ${serverLabels.join(", ")}.`
        : undefined;
    item.chips.push("Event", "Expose", `${exposedCount} ICE`, ...serverLabels);
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    return;
  }
  if (
    actionType === "play_event" &&
    stringValue(payload.runnerEventAbility) ===
      "do_the_drine_unpreventable_core_damage_for_credits"
  ) {
    const damageAmount =
      numberValue(payload.damageAmount) ?? numberValue(payload.xValue) ?? 0;
    const gainedCredits = numberValue(payload.gainedCredits) ?? 0;
    const cardsTrashed = numberValue(payload.cardsTrashed) ?? damageAmount;
    const maxHandSizeAfter = numberValue(payload.runnerMaxHandSizeAfter);
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "Do the 'Drine"} gespielt: ${damageAmount} Core Damage gewählt und ${creditText(gainedCredits)} erhalten`,
    );
    item.description = `${cardCountText(cardsTrashed)} ${cardsTrashed === 1 ? "wurde" : "wurden"} von der Hand in die Ablage bewegt; der Damage konnte nicht verhindert werden${maxHandSizeAfter !== undefined ? `; Handlimit danach: ${maxHandSizeAfter}` : ""}`;
    item.chips.push(
      "Event",
      `${damageAmount} Core Damage`,
      `+${gainedCredits} ${creditLabel(gainedCredits)}`,
      `${cardsTrashed} Ablage`,
      "Unverhinderbar",
    );
    return;
  }
  const playEffect = mergedCardResolverEffect ?? effect;
  item.category = playEffect.category ?? item.category;
  if (actionType === "play_event" && payload.runnerEventRun === true) {
    const target =
      serverLabel ?? selectedServerLabel ?? runTargetFromLabel(label);
    item.category = "run";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? playEffect.sourceTitle ?? "eine Karte"} gespielt und einen Run auf ${target} gestartet`,
    );
    item.chips.push("Event", "Run", target, ...playEffect.chips);
    return;
  }
  item.title = phrase(
    subject,
    `${item.cardTitle ?? playEffect.sourceTitle ?? "eine Karte"} gespielt${playEffect.suffix ? ` und ${playEffect.suffix}` : ""}`,
  );
  if (payload.flatline === true && payload.damageResolved === true) {
    const damageAmount = numberValue(payload.damageAmount) ?? 0;
    item.title = phrase(
      subject,
      `${item.cardTitle ?? playEffect.sourceTitle ?? "eine Karte"} gespielt und den Runner mit ${damageAmount} ${damageTypeLabel(stringValue(payload.damageType))} flatlined`,
    );
    item.category = "danger";
    item.importance = "critical";
    item.chips.push("Flatline");
  }
  item.chips.push(
    actionType === "play_event" ? "Event" : "Operation",
    ...playEffect.chips,
  );
}

export function describeRepairCard(facts: EventFacts, item: EventDraft): void {
  const {
    payload,
    context,
    redactedKind,
    titleForDefinitionId,
    serverLabel,
    subject,
  } = facts;
  item.category = "card";
  item.description = maintenancePaymentChronicle(
    payload,
    context.cardPresentationsById,
  );
  const hidden = Boolean(redactedKind) || item.cardDefinitionId === undefined;
  item.visibility = hidden ? "redacted" : "public";
  item.cardTitle = hidden
    ? undefined
    : (titleForDefinitionId(item.cardDefinitionId) ?? item.cardTitle);
  if (!hidden && !item.cardTitle)
    throw new Error("chronicle_maintenance_source_missing");
  const placement = stringValue(payload.installPlacement);
  const target = hidden
    ? placement === "ice"
      ? `einem verdeckten ICE vor ${serverLabel}`
      : placement === "root"
        ? `einer verdeckten Karte im Root von ${serverLabel}`
        : "einer verdeckten Karte"
    : item.cardTitle;
  item.title = phrase(
    subject,
    `Wartung an ${target} durchgeführt · Überlastungsmarker entfernt${item.description ? `. ${item.description}` : ""}`,
  );
}

export function describeAdvanceCard(facts: EventFacts, item: EventDraft): void {
  const { actor, redactedKind, subject, context, serverLabel } = facts;
  item.category = "hidden";
  item.visibility =
    actor === "corp" && (redactedKind || !item.cardTitle)
      ? "redacted"
      : "public";
  item.title = phrase(
    subject,
    advanceTitlePart(
      item.cardTitle,
      context.cardType,
      serverLabel,
      item.visibility === "redacted",
    ),
  );
  item.chips.push(
    "+1 Entwicklung",
    ...(serverLabel ? [serverLabel] : []),
    ...(item.visibility === "redacted" ? ["Verdeckt"] : []),
  );
}

export function describeScoreAgenda(facts: EventFacts, item: EventDraft): void {
  const {
    payload,
    context,
    subject,
    agendaPoints,
    mergedCardResolverEffect,
    selectedServerLabel,
  } = facts;
  item.category = "agenda";
  item.importance = "important";
  if (isSecurityPurgePayload(payload)) {
    const summary = securityPurgeChronicleSummary(
      payload,
      item.cardTitle,
      context.cardPresentationsById,
    );
    item.title = phrase(subject, summary.title);
    item.description = summary.description;
    item.chips.push(...summary.chips);
    return;
  }
  const points = agendaPointSuffix(agendaPoints);
  const zurichSummary = projectZurichScoreSummary(payload);
  if (zurichSummary) {
    item.category = "economy";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "Project Zurich"} gescored${points} und ${zurichSummary.suffix}`,
    );
    item.description = zurichSummary.description;
    item.chips.push(
      "Score",
      ...agendaPointChips(agendaPoints),
      ...zurichSummary.chips,
    );
    return;
  }
  const scoreEffect =
    scoreAgendaPayloadEffect(payload) ?? mergedCardResolverEffect;
  const selectedServerSuffix = selectedServerLabel
    ? ` und ${selectedServerLabel} gewählt`
    : "";
  item.category = scoreEffect?.category ?? item.category;
  item.title = phrase(
    subject,
    `${item.cardTitle ?? "eine Agenda"} gescored${points}${selectedServerSuffix}${scoreEffect?.suffix ? ` und ${scoreEffect.suffix}` : ""}`,
  );
  item.chips.push(
    "Score",
    ...agendaPointChips(agendaPoints),
    ...(selectedServerLabel ? [selectedServerLabel] : []),
    ...(scoreEffect?.chips ?? []),
  );
}
