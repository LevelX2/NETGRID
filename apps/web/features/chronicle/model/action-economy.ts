import type { EventFacts, EventDraft } from "./event-facts";
import { numberValue } from "./payload";
import { phrase, creditText, creditLabel, cardCountText } from "./wording";
import { describeTraceCounterRemoval } from "./counters";
import {
  isExposeServerCardPayload,
  payloadRandomRoll,
} from "../../actions/action-payload";
import { sourceTitleFromActionLabel } from "./card-titles";
import { traceStartTitle } from "./run-details";

export function describeGainCredit(facts: EventFacts, item: EventDraft): void {
  const {
    abilityId,
    payload,
    subject,
    label,
    serverLabel,
    sourceDefinitionId,
    agendaAbility,
    amount,
    hiddenZoneAction,
    titleForDefinitionId,
  } = facts;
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
  if (abilityId === "remove_runner_trace_counter") {
    describeTraceCounterRemoval(facts, item);
    return;
  }
  if (isExposeServerCardPayload(payload) || payload.revealKind === "expose") {
    const sourceTitle = sourceTitleFromActionLabel(label);
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "eine Korp-Karte"}${serverLabel ? ` in ${serverLabel}` : ""}${sourceTitle ? ` mit ${sourceTitle}` : ""} vorübergehend offengelegt`,
    );
    item.chips.push(
      "Expose",
      ...(serverLabel ? [serverLabel] : []),
      ...(sourceTitle ? [sourceTitle] : []),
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
    );
    return;
  }
  if (
    agendaAbility === "corporate_coup" ||
    agendaAbility === "political_coup"
  ) {
    const gainedCredits =
      amount ?? numberValue(payload.removePowerCounterAmount) ?? 0;
    const spentCredits =
      numberValue(payload.spentPowerCounters) ??
      numberValue(payload.removePowerCounterAmount) ??
      gainedCredits;
    const remainingCredits = numberValue(payload.remainingPowerCounters);
    item.category = "economy";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${creditText(gainedCredits)} von ${item.cardTitle ?? "der Coup-Agenda"} genommen`,
    );
    item.chips.push(
      `+${gainedCredits} ${creditLabel(gainedCredits)}`,
      `${spentCredits} ${creditLabel(spentCredits)} von Karte`,
      ...(remainingCredits !== undefined
        ? [`${remainingCredits} ${creditLabel(remainingCredits)} übrig`]
        : []),
    );
    return;
  }
  if (
    hiddenZoneAction === "superior_net_barriers_reveal_walls" ||
    hiddenZoneAction === "encryption_breakthrough_reveal_code_gates"
  ) {
    const revealedCount = numberValue(payload.revealedCount) ?? 0;
    const rezzedCount = numberValue(payload.rezzedMatchingIceCount) ?? 0;
    const countedCount =
      numberValue(payload.countedMatchingIceCount) ??
      revealedCount + rezzedCount;
    const gainedCredits = numberValue(payload.gainedCredits) ?? countedCount;
    const source =
      hiddenZoneAction === "superior_net_barriers_reveal_walls"
        ? "Superior Net Barriers"
        : "Encryption Breakthrough";
    const subtypeLabel =
      hiddenZoneAction === "superior_net_barriers_reveal_walls"
        ? "Wall"
        : "Code Gate";
    item.category = "agenda";
    item.importance = gainedCredits > 0 ? "important" : "normal";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${source} genutzt: ${revealedCount} ${subtypeLabel}${revealedCount === 1 ? "" : "s"} aufgedeckt, ${creditText(gainedCredits)} erhalten`,
    );
    item.description = `${countedCount} ${subtypeLabel}${countedCount === 1 ? "" : "s"} waren aufgedeckt oder gerezzt; davon ${rezzedCount} bereits gerezzt.`;
    item.chips.push(
      source,
      `${revealedCount} Reveal`,
      `${rezzedCount} Rez`,
      `+${gainedCredits} ${creditLabel(gainedCredits)}`,
    );
    return;
  }
  if (agendaAbility) {
    item.category =
      agendaAbility.includes("trace") ||
      agendaAbility.includes("solo") ||
      agendaAbility.includes("kali")
        ? "danger"
        : "agenda";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "eine gescorte Agenda"} genutzt`,
    );
    item.chips.push("Agenda-Aktion");
    return;
  }
  if (hiddenZoneAction === "v1911_short_circuit_search") {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      item.cardTitle ??
      "The Short Circuit";
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.title = phrase(
      subject,
      `${source} genutzt und eine Stack-Suche geöffnet`,
    );
    item.chips.push(source, "Stack-Suche");
    return;
  }
  if (abilityId === "deterministic_die_probe") {
    const dieRoll = payloadRandomRoll(payload);
    item.category = "card";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "eine Kartenfähigkeit"} aktiviert${dieRoll !== undefined ? ` und eine ${dieRoll} gewürfelt` : ""}`,
    );
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Würfel",
      ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
    );
    return;
  }
  if (abilityId === "schlaghund_tag_damage") {
    const dieRoll = payloadRandomRoll(payload);
    const runnerTags = numberValue(payload.runnerTags);
    const thresholdMet = payload.tagThresholdMet === true;
    const damageAmount = numberValue(payload.damageAmount);
    item.category = thresholdMet ? "danger" : "card";
    item.importance = thresholdMet ? "critical" : "important";
    item.title = phrase(
      subject,
      `Schlaghund aktiviert${dieRoll !== undefined ? ` und eine ${dieRoll} gewürfelt` : ""}`,
    );
    if (!thresholdMet) item.description = `${runnerTags} Tags reichen nicht aus.`;
    else if (payload.damageResolved !== true)
      item.description = "Die Tags reichen aus. Der Fleischschaden wird noch ermittelt.";
    else
      item.description = payload.selfTrashed === true
        ? `${runnerTags} Tags reichen aus: ${damageAmount} Meat Damage und Schlaghund wird getrasht.`
        : `${runnerTags} Tags reichen aus. ${damageAmount} Fleischschaden.`;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Schlaghund",
      ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
      `${runnerTags ?? 0} Tags`,
      thresholdMet ? "Damage" : "Kein Schaden",
    );
    return;
  }
  item.category = "economy";
  item.title = phrase(subject, `${creditText(amount ?? 1)} genommen`);
  item.chips.push(`+${amount ?? 1} ${creditLabel(amount ?? 1)}`);
}

export function describeDrawCard(facts: EventFacts, item: EventDraft): void {
  const { subject, amount } = facts;
  item.category = "card";
  item.title = phrase(subject, `${cardCountText(amount ?? 1)} gezogen`);
  item.chips.push(amount && amount > 1 ? `${amount} Karten` : "Karte ziehen");
}
