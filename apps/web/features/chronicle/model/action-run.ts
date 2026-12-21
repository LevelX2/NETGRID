import type { EventFacts, EventDraft } from "./event-facts";
import { runTargetFromLabel, displayServerLabel } from "./locations";
import {
  phrase,
  subtypeLabelListFromPayload,
  creditText,
  rezSuffix,
  creditLabel,
  subjectFor,
  baseChips,
  openArchivesCardCountText,
  runPhaseLabel,
} from "./wording";
import {
  numberValue,
  stringValue,
  publicRevealTitleList,
  payloadBooleanValue,
  payloadNumberValue,
  positiveIntegerValue,
} from "./payload";
import {
  cardDefinitionIdsFromCsv,
  cardDefinitionIdValue,
} from "../../cards/card-definition-id";
import { SOCIAL_ENGINEERING_ID, VIRAL_15_ID, VACUUM_LINK_ID } from "./card-ids";
import { gypsyScheduleAnalyzerChronicleSummary } from "./access";
import { payloadRandomRoll } from "../../actions/action-payload";
import {
  vacuumLinkTitleOutcome,
  vacuumLinkDescription,
  traceStartTitle,
} from "./run-details";

export function describeStartRun(facts: EventFacts, item: EventDraft): void {
  const { serverLabel, label, payload, abilityId, subject } = facts;
  item.category = "run";
  item.importance = "important";
  const target = serverLabel ?? runTargetFromLabel(label);
  const isWilsonRun =
    payload.runOnlyAction === true ||
    abilityId === "gain_run_only_action" ||
    /^Wilson-Run\b/i.test(label ?? "");
  item.title = phrase(
    subject,
    `einen ${isWilsonRun ? "Wilson-Run" : "Run"} auf ${target} gestartet`,
  );
  item.chips.push("Run", target);
}

export function describeRezCard(facts: EventFacts, item: EventDraft): void {
  const {
    hiddenZoneAction,
    titleForDefinitionId,
    sourceDefinitionId,
    sourceTitle,
    subject,
    mergedCardResolverEffect,
    effect,
    payload,
    context,
  } = facts;
  {
    if (hiddenZoneAction === "shuffle_source_into_corp_rd") {
      const source =
        item.cardTitle ??
        titleForDefinitionId(sourceDefinitionId) ??
        sourceTitle ??
        "eine Karte";
      item.category = "card";
      item.importance = "important";
      item.visibility = "public";
      item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
      item.cardTitle = source;
      item.title = phrase(
        subject,
        `${source} gerezzt und durch seine Fähigkeit in F&E gemischt`,
      );
      item.description =
        "Die Karte verlässt dadurch den angegriffenen Server; die Runfortsetzung wird anschließend regelkonform bestimmt.";
      item.chips.push("Rez", source, "F&E", "Gemischt");
      return;
    }
    const rezEffect = mergedCardResolverEffect ?? effect;
    const selectedSubtypes = subtypeLabelListFromPayload(
      payload.selectedSubtypesAfterRez,
    );
    item.category =
      rezEffect.category ??
      (context.cardType === "asset" || context.cardType === "upgrade"
        ? "card"
        : "run");
    if (payload.oliviaSalazarTemporaryDerez === true) {
      const paid = numberValue(payload.rezCostPaid) ?? 0;
      const base = numberValue(payload.oliviaSalazarRezCostBase);
      item.title = phrase(
        subject,
        `${item.cardTitle ?? "ein ICE"} mit Olivia Salazar für ${creditText(paid)} gerezzt${rezSuffix(context.cardType, rezEffect)}`,
      );
      item.description = `Olivia Salazar reduziert die effektiven Rez-Kosten${base !== undefined ? ` von ${creditText(base)}` : ""} auf ${creditText(paid)}; das ICE wird am Runende derezzt.`;
      item.chips.push(
        "Olivia Salazar",
        `${paid} ${creditLabel(paid)}`,
        "Temporär",
      );
    } else {
      const paid = numberValue(payload.rezCostPaid);
      const additionalCost = numberValue(payload.variableRezAdditionalCost);
      item.title = phrase(
        subject,
        `${item.cardTitle ?? "eine Karte"}${selectedSubtypes ? ` als ${selectedSubtypes}` : ""} gerezzt${rezSuffix(context.cardType, rezEffect)}`,
      );
      const descriptionParts = [
        paid !== undefined
          ? `Rez-Kosten: ${creditText(paid)}${additionalCost && additionalCost > 0 ? `, davon ${creditText(additionalCost)} über den Basis-Rez-Kosten` : ""}.`
          : undefined,
        selectedSubtypes
          ? `Aktiver ICE-Subtyp: ${selectedSubtypes}.`
          : undefined,
      ].filter((part): part is string => part !== undefined);
      if (descriptionParts.length > 0) {
        item.description = descriptionParts.join(" ");
      }
    }
    item.chips.push("Rez", ...rezEffect.chips);
    if (selectedSubtypes) item.chips.push(selectedSubtypes);
    const paid = numberValue(payload.rezCostPaid);
    if (paid !== undefined) item.chips.push(`${paid} ${creditLabel(paid)}`);
    if (context.cardType === "ice" || item.cardTitle?.includes("ICE"))
      item.chips.push("Begegnung");
  }
}

export function describeDeclineRez(facts: EventFacts, item: EventDraft): void {
  const {
    hiddenZoneAction,
    titleForDefinitionId,
    sourceDefinitionId,
    sourceTitle,
    payload,
    side,
    subject,
  } = facts;
  if (
    hiddenZoneAction ===
    "schematics_search_engine_expose_installed_cards_review"
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "Schematics Search Engine";
    const exposeSubject =
      stringValue(payload.effectSide) === "runner"
        ? subjectFor("runner", side, false)
        : subject;
    const revealedTitles = publicRevealTitleList(payload.publicRevealTitles);
    const revealedDefinitionCount = cardDefinitionIdsFromCsv(
      stringValue(payload.publicRevealDefinitionIds),
    ).length;
    const exposedCount =
      numberValue(payload.revealedCount) ??
      (revealedTitles.length > 0
        ? revealedTitles.length
        : revealedDefinitionCount);
    const exposedText =
      exposedCount === 1
        ? "eine installierte Korp-Karte"
        : `${exposedCount} installierte Korp-Karten`;
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = sourceDefinitionId ?? item.cardDefinitionId;
    item.cardTitle = source;
    if (stringValue(payload.effectSide) === "runner") {
      item.chips.splice(0, item.chips.length, ...baseChips("runner", false));
    }
    item.title = phrase(
      exposeSubject,
      `mit ${source} ${exposedText} beim HQ-Breach aufgedeckt`,
    );
    item.description =
      revealedTitles.length > 0
        ? `Aufgedeckt: ${revealedTitles.join(", ")}. Die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`
        : `${source} hat ${exposedText} aufgedeckt; die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`;
    item.chips.push(
      source,
      "HQ-Breach",
      "Expose",
      `${exposedCount} ${exposedCount === 1 ? "Karte" : "Karten"}`,
    );
    return;
  }
  item.category = "run";
  item.title = phrase(subject, "nicht gerezzt. Der Run geht weiter");
  item.chips.push("Run", "Kein Rez");
}

export function describeContinueRun(facts: EventFacts, item: EventDraft): void {
  const {
    hiddenZoneAction,
    titleForDefinitionId,
    sourceDefinitionId,
    sourceTitle,
    payload,
    side,
    subject,
    serverLabel,
    context,
    abilityId,
    encounterContinue,
    result,
    runPhase,
  } = facts;
  if (
    hiddenZoneAction ===
    "schematics_search_engine_expose_installed_cards_review"
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "Schematics Search Engine";
    const exposeSubject =
      stringValue(payload.effectSide) === "runner"
        ? subjectFor("runner", side, false)
        : subject;
    const revealedTitles = publicRevealTitleList(payload.publicRevealTitles);
    const revealedDefinitionCount = cardDefinitionIdsFromCsv(
      stringValue(payload.publicRevealDefinitionIds),
    ).length;
    const exposedCount =
      numberValue(payload.revealedCount) ??
      (revealedTitles.length > 0
        ? revealedTitles.length
        : revealedDefinitionCount);
    const exposedText =
      exposedCount === 1
        ? "eine installierte Korp-Karte"
        : `${exposedCount} installierte Korp-Karten`;
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = sourceDefinitionId ?? item.cardDefinitionId;
    item.cardTitle = source;
    if (stringValue(payload.effectSide) === "runner") {
      item.chips.splice(0, item.chips.length, ...baseChips("runner", false));
    }
    item.title = phrase(
      exposeSubject,
      `mit ${source} ${exposedText} beim HQ-Breach aufgedeckt`,
    );
    item.description =
      revealedTitles.length > 0
        ? `Aufgedeckt: ${revealedTitles.join(", ")}. Die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`
        : `${source} hat ${exposedText} aufgedeckt; die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`;
    item.chips.push(
      source,
      "HQ-Breach",
      "Expose",
      `${exposedCount} ${exposedCount === 1 ? "Karte" : "Karten"}`,
    );
    return;
  }
  if (
    payload.temporaryEncounterTrashed === true &&
    payload.successfulRunFinalizedAfterIntervention === true
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      stringValue(payload.temporaryIceSourceTitle) ??
      "Dr. Dreff";
    const temporaryIce =
      titleForDefinitionId(
        cardDefinitionIdValue(payload.temporaryIceDefinitionId),
      ) ?? "das temporäre ICE";
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${temporaryIce} passiert und nach der ${source}-Begegnung getrasht`,
    );
    item.description =
      "Die zusätzliche Begegnung ist abgeschlossen; der ursprüngliche Run kann jetzt erfolgreich fortgesetzt werden.";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = source;
    item.chips.push(
      source,
      temporaryIce,
      "ICE passiert",
      "Trashen",
      "Run läuft weiter",
    );
    return;
  }
  if (
    stringValue(payload.postPassFutureStrengthAbility) ===
    "cancel_future_ice_strength_bonus"
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "Coyote";
    const decision = stringValue(payload.decision);
    const paymentAmount =
      numberValue(payload.paidCredits) ??
      numberValue(payload.paymentAmount) ??
      0;
    const strengthBonusAmount = numberValue(payload.strengthBonusAmount) ?? 1;
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = source;
    if (decision === "pay") {
      item.title = phrase(
        subject,
        `${creditText(paymentAmount)} beim Passieren von ${source} bezahlt`,
      );
      item.description = `Der +${strengthBonusAmount}-Stärke-Bonus von ${source} für alle weiteren ICE in diesem Run wurde verhindert.`;
      item.chips.push(
        source,
        `${paymentAmount} ${creditLabel(paymentAmount)} bezahlt`,
        "Folge-ICE-Bonus verhindert",
      );
      return;
    }
    item.title = phrase(
      subject,
      `den Stärke-Bonus von ${source} für spätere ICE zugelassen`,
    );
    item.description = `Alle weiteren ICE werden in diesem Run mit +${strengthBonusAmount} Stärke begegnet.`;
    item.chips.push(source, `+${strengthBonusAmount} Stärke`, "Weitere ICE");
    return;
  }
  if (
    stringValue(payload.corpPostPassIceAbility) === "return_passed_ice_to_hq"
  ) {
    const passedIceDefinitionId = cardDefinitionIdValue(
      payload.passedIceDefinitionId,
    );
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      titleForDefinitionId(passedIceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "das passierte ICE";
    const decision = stringValue(payload.decision);
    const paymentAmount =
      numberValue(payload.paymentAmount) ??
      numberValue(payload.paidCredits) ??
      0;
    const target =
      serverLabel ?? displayServerLabel(stringValue(payload.serverId));
    item.category = "run";
    item.importance = decision === "return_to_hq" ? "important" : "normal";
    item.visibility = "public";
    item.cardDefinitionId =
      item.cardDefinitionId ?? sourceDefinitionId ?? passedIceDefinitionId;
    item.cardTitle = source;
    item.cardText = undefined;
    item.cardDetailLines = [];
    if (decision === "return_to_hq") {
      item.title = phrase(
        subject,
        `${source} nach dem Passieren${target ? ` auf ${target}` : ""} ins HQ zurückgenommen`,
      );
      item.description =
        paymentAmount > 0
          ? `${source} wurde statt ${creditText(paymentAmount)} zu zahlen uninstalliert und im HQ gespeichert.`
          : `${source} wurde uninstalliert und im HQ gespeichert.`;
      item.chips.push(source, "Post-Pass", "HQ", ...(target ? [target] : []));
      return;
    }
    if (decision === "pay") {
      item.title = phrase(
        subject,
        `${creditText(paymentAmount)} für ${source} nach dem Passieren bezahlt`,
      );
      item.description = target
        ? `${source} bleibt auf ${target} installiert; der Run läuft weiter.`
        : `${source} bleibt installiert; der Run läuft weiter.`;
      item.chips.push(source, "Post-Pass", creditText(paymentAmount));
      return;
    }
    if (decision === "decline") {
      item.title = phrase(
        subject,
        `${source} nach dem Passieren liegen gelassen`,
      );
      item.description = target
        ? `${source} bleibt auf ${target} installiert; der Run läuft weiter.`
        : `${source} bleibt installiert; der Run läuft weiter.`;
      item.chips.push(source, "Post-Pass", "Liegen gelassen");
      return;
    }
  }
  if (
    payloadBooleanValue(payload, "socialEngineeringAutoPassedIce") === true ||
    (payloadBooleanValue(payload, "autoPassChosenIce") === true &&
      (sourceDefinitionId === SOCIAL_ENGINEERING_ID ||
        payload.socialEngineeringRun === true))
  ) {
    const target =
      serverLabel ?? displayServerLabel(stringValue(payload.serverId));
    const chosenIcePosition = payloadNumberValue(payload, "chosenIcePosition");
    const chosenIceLabel =
      chosenIcePosition !== undefined
        ? `ICE ${chosenIcePosition + 1}`
        : "das gewählte ICE";
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = SOCIAL_ENGINEERING_ID;
    item.cardTitle = "Social Engineering";
    item.title = phrase(
      subject,
      `${chosenIceLabel} durch Social Engineering automatisch passiert`,
    );
    item.description = target
      ? `Der Social-Engineering-Run auf ${target} läuft nach dem Auto-Pass weiter.`
      : "Der Social-Engineering-Run läuft nach dem Auto-Pass weiter.";
    item.chips.push(
      "Social Engineering",
      "Auto-Pass",
      ...(target ? [target] : []),
      chosenIceLabel,
    );
    return;
  }
  if (
    payload.passIceTrashProgramPrompt === true &&
    payload.hiddenZoneBarrier === true
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId ?? VIRAL_15_ID) ??
      sourceTitle ??
      item.cardTitle ??
      "Viral 15";
    const candidateCount = numberValue(
      payload.passIceTrashProgramCandidateCount,
    );
    item.category = "run";
    item.importance = "critical";
    item.visibility = "public";
    item.cardDefinitionId = sourceDefinitionId ?? VIRAL_15_ID;
    item.cardTitle = source;
    item.title = phrase(
      subject,
      `trotz ${source} weitergemacht; Programmtrash muss gewählt werden`,
    );
    item.description =
      candidateCount !== undefined
        ? `${candidateCount} installierte Programme stehen in der Runner-privaten Auswahl.`
        : "Der Runner muss ein installiertes Programm über eine private Auswahl trashen.";
    item.chips.push(
      source,
      "Programmtrash-Choice",
      ...(candidateCount !== undefined ? [`${candidateCount} Kandidaten`] : []),
    );
    return;
  }
  if (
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
  if (stringValue(payload.accessReplacement) === "archives_faceup_to_rd") {
    const movedCount = numberValue(payload.movedCount) ?? 0;
    const shuffledCount =
      numberValue(payload.shuffledFaceUpArchivesCount) ?? movedCount;
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "Record Reconstructor";
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${source} abgeschlossen: ${openArchivesCardCountText(movedCount)} oben auf F&E gelegt`,
    );
    item.description = `${openArchivesCardCountText(shuffledCount)} wurden vorher gemischt; es gab keinen normalen Archiv-Zugriff.`;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(source, "Archiv", "F&E", `${movedCount} bewegt`);
    return;
  }
  if (abilityId === "rio_de_janeiro_passed_ice") {
    const dieRoll = payloadRandomRoll(payload);
    const runEnded = payload.rioRunEnded === true;
    const passedIceDefinitionId = cardDefinitionIdValue(
      payload.passedIceDefinitionId,
    );
    const passedIce =
      titleForDefinitionId(passedIceDefinitionId) ?? "ein gerezztes ICE";
    item.category = "run";
    item.importance = runEnded ? "critical" : "important";
    item.title = phrase(
      subject,
      `${passedIce} passiert und Rio de Janeiro City Grid würfelt${dieRoll !== undefined ? ` eine ${dieRoll}` : ""}`,
    );
    item.description = runEnded
      ? "Der Run endet durch Rio de Janeiro City Grid."
      : "Der Run läuft weiter.";
    item.cardDefinitionId =
      passedIceDefinitionId ??
      item.cardDefinitionId ??
      cardDefinitionIdValue(payload.sourceDefinitionId);
    item.cardTitle = passedIceDefinitionId ? passedIce : item.cardTitle;
    item.chips.push(
      "Rio",
      ...(serverLabel ? [serverLabel] : []),
      ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
      runEnded ? "Run endet" : "Weiter",
    );
    return;
  }
  {
    const vacuumLinkDieRoll =
      numberValue(payload.vacuumLinkDieRoll) ??
      numberValue(payload.rezzedIceRewindDieRoll);
    if (vacuumLinkDieRoll !== undefined) {
      const rewindApplied =
        payload.vacuumLinkRewindApplied === true ||
        payload.rezzedIceRewindApplied === true;
      const rewindBack =
        numberValue(payload.vacuumLinkRewindRezzedIceBack) ??
        numberValue(payload.rezzedIceRewindRezzedIceBack);
      const targetIceIndex =
        numberValue(payload.vacuumLinkTargetIceIndex) ??
        numberValue(payload.rezzedIceRewindTargetIceIndex);
      const targetIcePosition =
        targetIceIndex !== undefined ? targetIceIndex + 1 : undefined;
      item.category = "run";
      item.importance = rewindApplied ? "important" : "normal";
      item.visibility = "public";
      item.cardDefinitionId =
        item.cardDefinitionId ?? sourceDefinitionId ?? VACUUM_LINK_ID;
      item.cardTitle =
        item.cardTitle ??
        titleForDefinitionId(item.cardDefinitionId) ??
        "Vacuum Link";
      item.title = phrase(
        subject,
        `${item.cardTitle} ausgelöst und eine ${vacuumLinkDieRoll} gewürfelt${vacuumLinkTitleOutcome(vacuumLinkDieRoll, rewindApplied, rewindBack)}`,
      );
      item.description = vacuumLinkDescription(
        vacuumLinkDieRoll,
        rewindApplied,
        rewindBack,
        targetIcePosition,
      );
      item.chips.push(
        "Vacuum Link",
        `Wurf ${vacuumLinkDieRoll}`,
        rewindApplied ? "Run zurückgesetzt" : "Weiter",
        ...(rewindBack !== undefined ? [`${rewindBack} ICE zurück`] : []),
        ...(targetIcePosition !== undefined
          ? [`Ziel ICE ${targetIcePosition}`]
          : []),
      );
      return;
    }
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
    );
    return;
  }
  item.category = "run";
  {
    const unbrokenSubroutineCount = numberValue(
      payload.unbrokenSubroutineCount,
    );
    const trashedProgramTitle =
      stringValue(payload.trashedCardType) === "program"
        ? (titleForDefinitionId(
            cardDefinitionIdValue(payload.trashedCardDefinitionId),
          ) ?? stringValue(payload.trashedCardTitle))
        : undefined;
    const passedIceDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    const passedIcePosition = positiveIntegerValue(payload.passedIcePosition);
    const destinationIcePosition = positiveIntegerValue(
      payload.runDestinationIcePosition,
    );
    const destination =
      payload.runDestination === "ice" && destinationIcePosition !== undefined
        ? `zu ICE ${destinationIcePosition}`
        : payload.runDestination === "root"
          ? "zum Root"
          : undefined;
    const passedIceTitle =
      item.cardTitle ??
      sourceTitle ??
      titleForDefinitionId(passedIceDefinitionId);
    if (encounterContinue && unbrokenSubroutineCount === 0) {
      if (passedIceDefinitionId)
        item.cardDefinitionId = item.cardDefinitionId ?? passedIceDefinitionId;
      if (passedIceTitle) item.cardTitle = passedIceTitle;
      item.title = phrase(
        subject,
        passedIceTitle
          ? `das ICE ${passedIceTitle} passiert`
          : "das ICE passiert",
      );
      item.chips.push(
        "Run",
        "ICE passiert",
        ...(passedIceTitle ? [passedIceTitle] : []),
      );
    } else {
      if (encounterContinue && trashedProgramTitle) {
        item.title = phrase(
          subject,
          result === "ended"
            ? `ungebrochene Subroutinen ausgelöst, ${trashedProgramTitle} getrasht und der Run endete`
            : `ungebrochene Subroutinen ausgelöst und ${trashedProgramTitle} getrasht`,
        );
      } else {
        item.title = encounterContinue
          ? phrase(
              subject,
              result === "ended"
                ? "ungebrochene Subroutinen ausgelöst und der Run endete"
                : "ungebrochene Subroutinen ausgelöst",
            )
          : phrase(
              subject,
              result === "ended"
                ? "den Run beendet"
                : destination
                  ? `den Run${serverLabel ? ` auf ${serverLabel}` : ""} ${destination} fortgesetzt`
                  : passedIcePosition
                    ? `den Run nach dem Passieren von ICE ${passedIcePosition} fortgesetzt`
                    : "den Run fortgesetzt",
            );
      }
      item.chips.push(
        "Run",
        ...(encounterContinue
          ? ["Subroutinen"]
          : runPhase
            ? [runPhaseLabel(runPhase)]
            : []),
        ...(!encounterContinue && passedIcePosition
          ? [`ICE ${passedIcePosition} passiert`]
          : []),
        ...(trashedProgramTitle
          ? [trashedProgramTitle, "Programm getrasht"]
          : []),
      );
    }
  }
}

export function describeJackOut(facts: EventFacts, item: EventDraft): void {
  const {
    serverLabel,
    abilityId,
    payload,
    sourceDefinitionId,
    titleForDefinitionId,
    sourceTitle,
    subject,
  } = facts;
  const target = serverLabel ?? "dem angegriffenen Server";
  item.category = "run";
  if (abilityId === "viral_15_jack_out_tax") {
    const jackOutAdditionalCost = numberValue(payload.jackOutAdditionalCost);
    const cost = jackOutAdditionalCost ?? 1;
    item.cardDefinitionId = sourceDefinitionId ?? VIRAL_15_ID;
    item.cardTitle =
      titleForDefinitionId(item.cardDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "Viral 15";
    item.title = phrase(subject, `den Run für ${creditText(cost)} abgebrochen`);
    item.description = `Viral 15: Der Runner hat bezahlt, um den Run abzubrechen. Auf ${target} wurde keine Karte zugegriffen und kein Programm getrasht.`;
    item.chips.push(
      "Run",
      "Run abgebrochen",
      "Viral 15",
      creditText(cost),
      "Rig geschützt",
      ...(serverLabel ? [serverLabel] : []),
    );
    return;
  }
  item.title = phrase(subject, "den Run abgebrochen");
  item.description = `Auf ${target} wurde keine Karte zugegriffen.`;
  item.chips.push(
    "Run",
    "Run abgebrochen",
    "Kein Zugriff",
    ...(serverLabel ? [serverLabel] : []),
  );
}
