import type { EventFacts, EventDraft } from "./event-facts";
import { numberValue, stringValue } from "./payload";
import { creditText, phrase, creditLabel } from "./wording";
import { breakSubroutineLabel } from "./run-details";
import { chronicleRandomBreakOutcome } from "../chronicle-random-break";

export function describePumpBreaker(facts: EventFacts, item: EventDraft): void {
  const { payload, subject } = facts;
  item.category = "run";
  {
    const pumpDuration =
      payload.pumpStrengthDuration === "current_run"
        ? "bis zum Ende des Runs"
        : payload.pumpStrengthDuration === "current_turn"
          ? "bis zum Ende des Zuges"
          : "für diese Begegnung";
    const pumpCount = numberValue(payload.pumpCount);
    const pumpStrengthStart = numberValue(payload.pumpStrengthStart);
    const pumpStrengthTotal = numberValue(payload.pumpStrengthTotal);
    const pumpCreditCostTotal = numberValue(payload.pumpCreditCostTotal);
    const breakerStrengthAfter = numberValue(payload.breakerStrengthAfter);
    if (
      payload.aiPumpPresentation === true &&
      pumpCount !== undefined &&
      pumpCount > 1 &&
      pumpStrengthStart !== undefined &&
      pumpStrengthTotal !== undefined &&
      breakerStrengthAfter !== undefined
    ) {
      const pumpCountLabel = `${pumpCount}× gepumpt`;
      const totalStrengthLabel = `+${pumpStrengthTotal} Stärke`;
      const totalCostLabel =
        pumpCreditCostTotal !== undefined
          ? `${creditText(pumpCreditCostTotal)} insgesamt`
          : undefined;
      item.title = phrase(
        subject,
        `${item.cardTitle ?? "einen Icebreaker"} von Stärke ${pumpStrengthStart} auf ${breakerStrengthAfter} gepumpt (${pumpCountLabel}, ${totalStrengthLabel}${totalCostLabel ? `, ${totalCostLabel}` : ""})`,
      );
      item.description = `${pumpCountLabel}: ${totalStrengthLabel} ${pumpDuration}${totalCostLabel ? `; ${totalCostLabel}` : ""}.`;
      item.chips.push(
        "Breaker",
        pumpCountLabel,
        totalStrengthLabel,
        `Stärke ${pumpStrengthStart} → ${breakerStrengthAfter}`,
        ...(totalCostLabel ? [totalCostLabel] : []),
      );
      return;
    }
    const pumpStrengthAmount = numberValue(payload.pumpStrengthAmount) ?? 1;
    const signedStrength = `${pumpStrengthAmount >= 0 ? "+" : "−"}${Math.abs(pumpStrengthAmount)}`;
    const pumpBreakerCreditCost = numberValue(payload.pumpBreakerCreditCost);
    item.description = `${pumpBreakerCreditCost !== undefined ? `${creditText(pumpBreakerCreditCost)}: ` : ""}${signedStrength} Stärke ${pumpDuration}${breakerStrengthAfter !== undefined ? `; Stärke danach ${breakerStrengthAfter}` : ""}.`;
    const pumpSummary = [
      `${signedStrength} Stärke`,
      ...(breakerStrengthAfter !== undefined
        ? [`Stärke ${breakerStrengthAfter}`]
        : []),
      ...(pumpBreakerCreditCost !== undefined
        ? [`Kosten ${creditText(pumpBreakerCreditCost)}`]
        : []),
    ].join(", ");
    item.chips.push(
      "Breaker",
      `${signedStrength} Stärke`,
      ...(breakerStrengthAfter !== undefined
        ? [`Stärke ${breakerStrengthAfter}`]
        : []),
      ...(pumpBreakerCreditCost !== undefined
        ? [`${pumpBreakerCreditCost} ${creditLabel(pumpBreakerCreditCost)}`]
        : []),
    );
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "einen Icebreaker"} gepumpt (${pumpSummary})`,
    );
  }
}

export function describeBreakSubroutine(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { payload, abilityId, subject } = facts;
  item.category = "run";
  {
    const breakSubroutineCount = numberValue(payload.breakSubroutineCount) ?? 1;
    const breakSubroutineBaseCost = numberValue(
      payload.breakSubroutineBaseCost,
    );
    const breakSubroutineTotalCost =
      numberValue(payload.breakSubroutineTotalCost) ?? breakSubroutineBaseCost;
    const breakSubroutineAdditionalCost = numberValue(
      payload.breakSubroutineAdditionalCost,
    );
    const virizzBreakCostApplied =
      abilityId === "virizz_break_cost_modifier" &&
      breakSubroutineAdditionalCost !== undefined &&
      breakSubroutineAdditionalCost > 0;
    const subroutineLabel = breakSubroutineLabel(payload, breakSubroutineCount);
    const targetIceTitle = stringValue(payload.targetIceTitle);
    const targetIceSuffix = targetIceTitle ? ` auf ${targetIceTitle}` : "";
    const endsRunAfterBreak = payload.breakerEndsRunAfterBreak === true;
    const randomBreak = chronicleRandomBreakOutcome(payload);
    if (randomBreak) {
      if (!item.cardTitle)
        throw new Error("chronicle_random_break_source_missing");
      const { roll, success, damageAmount } = randomBreak;
      item.importance = success ? "important" : "critical";
      item.description = success
        ? `${item.cardTitle} würfelt eine ${roll}: ${subroutineLabel}${targetIceSuffix} wurde gebrochen.`
        : `${item.cardTitle} würfelt eine ${roll}: ${subroutineLabel}${targetIceSuffix} wurde nicht gebrochen; der Runner erleidet ${damageAmount} Netzwerkschaden.`;
      item.chips.push(
        item.cardTitle,
        `Wurf ${roll}`,
        success ? "Gebrochen" : "Nicht gebrochen",
        ...(success ? [] : [`${damageAmount} Netzwerkschaden`]),
        ...(targetIceTitle ? [targetIceTitle] : []),
      );
      item.title = success
        ? phrase(
            subject,
            `mit ${item.cardTitle} ${subroutineLabel}${targetIceSuffix} nach Wurf ${roll} gebrochen`,
          )
        : phrase(
            subject,
            `mit ${item.cardTitle} ${subroutineLabel}${targetIceSuffix} nach Wurf ${roll} nicht gebrochen; der Runner erleidet ${damageAmount} Netzwerkschaden`,
          );
      return;
    }
    item.description = `${breakSubroutineTotalCost !== undefined ? `${creditText(breakSubroutineTotalCost)}: ` : ""}${subroutineLabel}${targetIceSuffix} gebrochen${endsRunAfterBreak ? "; der Run endet durch diesen Break-Effekt, ohne dass das ICE als passiert gilt" : ""}.${virizzBreakCostApplied ? " Die Gesamtkosten enthalten Zusatzkosten durch Virizz." : ""}`;
    item.chips.push(
      "Subroutine",
      subroutineLabel,
      "Gebrochen",
      ...(endsRunAfterBreak ? ["Run endet", "ICE nicht passiert"] : []),
      ...(breakSubroutineTotalCost !== undefined
        ? [
            `${breakSubroutineTotalCost} ${creditLabel(breakSubroutineTotalCost)}`,
          ]
        : []),
      ...(virizzBreakCostApplied
        ? [
            "Virizz",
            `${breakSubroutineAdditionalCost} ${creditLabel(breakSubroutineAdditionalCost)} Zusatzkosten gesamt`,
          ]
        : []),
      ...(item.cardTitle ? [item.cardTitle] : []),
      ...(targetIceTitle ? [targetIceTitle] : []),
    );
    item.title = phrase(
      subject,
      `${item.cardTitle ? `mit ${item.cardTitle} ` : ""}${subroutineLabel}${targetIceSuffix} gebrochen${endsRunAfterBreak ? " und den Run beendet" : ""}`,
    );
    if (payload.breakerTrashedAsCost === true) {
      if (!item.cardTitle)
        throw new Error("chronicle_breaker_trash_result_missing");
      const consequence = `${item.cardTitle} wurde getrasht.`;
      item.title += ` ${consequence}`;
      item.description += ` ${consequence}`;
    }
    if (payload.breakerEnteredMaintenance === true) {
      if (!item.cardTitle)
        throw new Error("chronicle_breaker_maintenance_result_missing");
      const consequence = `${item.cardTitle} ist überlastet und bis zur Wartung abgeschaltet.`;
      item.title += ` ${consequence}`;
      item.description += ` ${consequence}`;
      item.chips.push("Überlastet");
    }
  }
}
