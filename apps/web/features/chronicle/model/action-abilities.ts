import type { EventFacts, EventDraft } from "./event-facts";
import {
  stringValue,
  numberValue,
  isISpySuccessfulRunFollowupPayload,
} from "./payload";
import {
  phrase,
  openArchivesCardCountText,
  cardCountText,
  creditText,
  creditLabel,
  abilityTextFromLabel,
} from "./wording";
import { privateLookActionText, privateLookChips } from "./access";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { displayServerLabel } from "./locations";

export function describeActivatedCardAbility(
  facts: EventFacts,
  item: EventDraft,
): void {
  const {
    hiddenZoneAction,
    titleForDefinitionId,
    sourceDefinitionId,
    sourceTitle,
    payload,
    subject,
    mergedCardResolverEffect,
  } = facts;
  if (hiddenZoneAction === "p3_37_search_stack_to_grip") {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "eine Kartenfähigkeit";
    const searchesForProgram = stringValue(payload.searchFilter) === "program";
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.title = phrase(
      subject,
      `${source} genutzt, um den Stack nach ${searchesForProgram ? "einem Programm" : "einer passenden Karte"} zu durchsuchen`,
    );
    item.chips.push(
      source,
      "Stack-Suche",
      searchesForProgram ? "Programm" : "Karte",
    );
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
      `${source} genutzt: ${openArchivesCardCountText(movedCount)} oben auf F&E gelegt`,
    );
    item.description = `${openArchivesCardCountText(shuffledCount)} wurden vorher gemischt; es gab keinen normalen Archiv-Zugriff.`;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(source, "Archiv", "F&E", `${movedCount} bewegt`);
    return;
  }
  if (hiddenZoneAction === "p3_33_private_look") {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "eine Karte";
    const lookText = privateLookActionText(payload);
    item.category = "hidden";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(subject, `${source} genutzt und ${lookText}`);
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(source, ...privateLookChips(payload));
    return;
  }
  if (
    hiddenZoneAction === "p3_38_move_top_trash_to_grip" ||
    (payload.returnedToGrip === true &&
      stringValue(payload.sourceZone) === "heap" &&
      stringValue(payload.destinationZone) === "grip")
  ) {
    const returnedCount =
      numberValue(payload.returnedCount) ??
      numberValue(payload.movedCardCount) ??
      1;
    const returnedDefinitionId =
      cardDefinitionIdValue(payload.returnedCardDefinitionId) ??
      cardDefinitionIdValue(payload.targetDefinitionId) ??
      cardDefinitionIdValue(payload.targetCardDefinitionId);
    const returnedTitle = titleForDefinitionId(returnedDefinitionId);
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "eine Karte";
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.title = returnedTitle
      ? phrase(
          subject,
          `${source} genutzt und ${returnedTitle} aus der Ablage auf die Hand genommen`,
        )
      : phrase(
          subject,
          `${source} genutzt und ${cardCountText(returnedCount)} aus der Ablage auf die Hand genommen`,
        );
    if (returnedDefinitionId) item.cardDefinitionId = returnedDefinitionId;
    if (returnedTitle) item.cardTitle = returnedTitle;
    item.cardText = undefined;
    item.cardDetailLines = [];
    item.chips.push(
      source,
      "Ablage",
      "Hand",
      ...(returnedTitle ? [returnedTitle] : [`${returnedCount} bewegt`]),
    );
    return;
  }
  if (mergedCardResolverEffect) {
    const cardResolverEffect = mergedCardResolverEffect;
    item.category = cardResolverEffect.category ?? "card";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? cardResolverEffect.sourceTitle ?? "eine Karte"} genutzt${cardResolverEffect.suffix ? ` und ${cardResolverEffect.suffix}` : ""}`,
    );
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push("Ability", ...cardResolverEffect.chips);
    return;
  }
  item.category = "card";
  item.title = phrase(subject, `${item.cardTitle ?? "eine Karte"} genutzt`);
  item.chips.push("Ability");
}

export function describeTriggerAbility(
  facts: EventFacts,
  item: EventDraft,
): void {
  const {
    abilityId,
    subject,
    payload,
    serverLabel,
    sourceTitle,
    titleForDefinitionId,
    sourceDefinitionId,
    shellTradersAbility,
    shellTradersTargetTitle,
    amount,
    label,
  } = facts;
  const resourceAbility = abilityId;
  if (abilityId === "decline_optional_bonus_run") {
    item.category = "run";
    item.title = phrase(subject, "auf den Bonus-Run verzichtet");
    item.cardDefinitionId = undefined;
    item.cardTitle = undefined;
    return;
  }
  if (isISpySuccessfulRunFollowupPayload(payload)) {
    const targetServerLabel =
      serverLabel ??
      displayServerLabel(stringValue(payload.targetServerLabel)) ??
      "dem angegriffenen Fort";
    const countersAfter =
      numberValue(payload.spyCountersAfter) ??
      numberValue(payload.remainingCounters);
    const exposedCount = numberValue(payload.exposedCount);
    const sourceCardTitle =
      sourceTitle ??
      titleForDefinitionId(sourceDefinitionId) ??
      item.cardTitle ??
      "I Spy";
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = sourceDefinitionId ?? item.cardDefinitionId;
    item.cardTitle = sourceCardTitle;
    item.title = phrase(
      subject,
      `mit ${sourceCardTitle} einen Spy-Counter in ${targetServerLabel} platziert`,
    );
    item.description =
      exposedCount !== undefined
        ? `Solange der Spy-Counter dort liegt, ${exposedCount === 1 ? "bleibt 1 installierte Korp-Karte" : `bleiben ${exposedCount} installierte Korp-Karten`} in oder auf ${targetServerLabel} für den Runner sichtbar`
        : `Solange der Spy-Counter dort liegt, bleiben installierte Korp-Karten in oder auf ${targetServerLabel} für den Runner sichtbar`;
    item.chips.push(
      "I Spy",
      "+1 Spy",
      targetServerLabel,
      ...(countersAfter !== undefined ? [`${countersAfter} dort`] : []),
    );
    return;
  }
  if (abilityId === "pay_to_remove_run_lock") {
    const paid = numberValue(payload.runnerRunLockCreditCost) ?? 0;
    item.category = "run";
    item.importance = "important";
    item.title = phrase(
      subject,
      `die Run-Sperre für ${creditText(paid)} entfernt`,
    );
    item.chips.push("Run-Sperre weg", `${paid} ${creditLabel(paid)}`);
    return;
  }
  if (shellTradersAbility === "set_aside_from_grip") {
    const counters =
      numberValue(payload.shellCounterAmount) ??
      numberValue(payload.remainingCounters) ??
      0;
    const installed = payload.installedFromSpecialZone === true;
    item.category = "card";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${shellTradersTargetTitle ?? "eine Karte"} mit ${counters} Shell-Counter${counters === 1 ? "" : "n"} beiseitegelegt${installed ? " und kostenlos installiert" : ""}`,
    );
    item.chips.push(
      "The Shell Traders",
      ...(shellTradersTargetTitle ? [shellTradersTargetTitle] : []),
      "Set Aside",
      `${counters} Shell`,
    );
    return;
  }
  if (
    shellTradersAbility === "remove_shell_counter" ||
    shellTradersAbility === "start_turn_remove_shell_counter"
  ) {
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
  if (shellTradersAbility === "auto_install_after_memory_choice") {
    item.category = "card";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${shellTradersTargetTitle ?? "eine Karte"} durch The Shell Traders kostenlos installiert`,
    );
    item.chips.push("The Shell Traders", "Installiert", "0 Kosten");
    return;
  }
  if (abilityId === "startup_immolator_trash_ice") {
    const rezCostPaid = numberValue(payload.rezCostPaid) ?? 0;
    const targetDefinitionId =
      cardDefinitionIdValue(payload.targetIceDefinitionId) ??
      cardDefinitionIdValue(payload.trashedCardDefinitionId);
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "Startup Immolator"} erschöpft, das passierte ICE getrasht und ${creditText(rezCostPaid)} bezahlt`,
    );
    item.description =
      "Quelle und Ziel sind öffentlich: Startup Immolator wurde erschöpft; das Ziel-ICE wurde ins Archiv bewegt.";
    item.cardDefinitionId =
      sourceDefinitionId ?? item.cardDefinitionId ?? targetDefinitionId;
    item.chips.push(
      "Startup Immolator",
      "ICE getrasht",
      "Archiv",
      `${rezCostPaid} ${creditLabel(rezCostPaid)}`,
    );
    return;
  }
  if (resourceAbility === "broker_load_credits") {
    const addedCredits =
      numberValue(payload.addedCounterAmount) ??
      numberValue(payload.addCounterAmount) ??
      3;
    item.category = "economy";
    item.title = phrase(
      subject,
      `${creditText(addedCredits)} auf ${item.cardTitle ?? "Broker"} gelegt`,
    );
    return;
  }
  if (resourceAbility === "broker_take_credits") {
    const gainedCredits =
      numberValue(payload.gainedCredits) ??
      numberValue(payload.gainCreditsAmount) ??
      amount ??
      0;
    item.category = "economy";
    item.title = phrase(
      subject,
      `${creditText(gainedCredits)} von ${item.cardTitle ?? "Broker"} genommen`,
    );
    return;
  }
  if (resourceAbility === "short_term_contract_take_credits") {
    const gainedCredits =
      numberValue(payload.gainedCredits) ??
      numberValue(payload.gainCreditsAmount) ??
      amount ??
      0;
    const trashed =
      payload.shortTermContractTrashed === true ? ", Contract getrasht" : "";
    item.category = "economy";
    item.title = phrase(
      subject,
      `${creditText(gainedCredits)} von ${item.cardTitle ?? "Short-Term Contract"} genommen${trashed}`,
    );
    return;
  }
  item.category = "card";
  item.title = phrase(
    subject,
    `${item.cardTitle ?? "eine Kartenfähigkeit"} aktiviert${abilityTextFromLabel(label, item.cardTitle)}`,
  );
  item.chips.push("Kartenaktion", ...(item.cardTitle ? [item.cardTitle] : []));
}
