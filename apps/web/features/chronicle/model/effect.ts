import type {
  PublicGameEvent,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../../cards/public-card-presentation";
import type {
  ChronicleItem,
  ChronicleCategory,
  ChronicleImportance,
  ChronicleVisibility,
  ChronicleViewer,
} from "./types";
import { leavePlayPayment } from "./leave-play-payment";
import { sideValue, stringValue, numberValue } from "./payload";
import {
  subjectFor,
  baseChips,
  damageTypeLabel,
  ensurePeriod,
  uniqueChips,
  creditText,
  sideLabel,
  phrase,
  creditLabel,
  cardCountText,
} from "./wording";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import {
  chronicleEffectVisibility,
  isSelfStrengthChange,
  accessEffectDamageChronicleItem,
  accessAmbushTrashInstalledChronicleItem,
  redactedAccessAmbushCounterChronicleItem,
  redactedChronicleEffectItem,
  pattelAccessCounterChronicleText,
  resolvedSubroutineOutcomeText,
} from "./effect-outcomes";
import {
  displayServerLabel,
  forcedRandomActionChronicleText,
} from "./locations";
import {
  startTurnRandomEffectOutcome,
  startTurnRandomEffectDamageType,
  groupLabelFor,
} from "./grouping";
import { titleForDefinitionId } from "./card-titles";
import { SKIVVISS_ID, SHELL_TRADERS_ID } from "./card-ids";
import { counterLabel, isSocketCounterType } from "./counters";
import { deflectionItem } from "./deflection";
import { subroutineDamagePreventionSummary } from "./damage-and-tags";

export function formatChronicleEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  side: ChronicleViewer,
  cardPresentationsById?: PublicCardPresentationsById,
): ChronicleItem {
  let actor = sideValue(effect.side);
  let subject = subjectFor(actor, side, false);
  const sourceDefinitionId = cardDefinitionIdValue(effect.sourceDefinitionId);
  const sourceTitle =
    publicCardTitle(sourceDefinitionId, cardPresentationsById) ??
    stringValue(effect.sourceTitle);
  let displayCardDefinitionId = sourceDefinitionId;
  let displayCardTitle = sourceTitle;
  const cardDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
  const cardTitle =
    publicCardTitle(cardDefinitionId, cardPresentationsById) ??
    stringValue(effect.cardTitle);
  const amount = numberValue(effect.amount) ?? 0;
  const chips = [...baseChips(actor, false)];
  let category: ChronicleCategory = "system";
  let importance: ChronicleImportance = "normal";
  let visibility: ChronicleVisibility = chronicleEffectVisibility(effect, side);
  let title = "Ein automatischer Effekt wurde aufgelöst";
  let description: string | undefined;
  let groupServerLabel = displayServerLabel(effect.serverLabel);
  const through =
    sourceTitle && sourceTitle !== cardTitle ? ` durch ${sourceTitle}` : "";

  if (visibility === "redacted") {
    const accessDamage = accessEffectDamageChronicleItem(
      event,
      effect,
      actor,
      subject,
      sourceTitle,
      sourceDefinitionId,
      amount,
      cardPresentationsById,
    );
    if (accessDamage) return accessDamage;
    const accessAmbushTrash = accessAmbushTrashInstalledChronicleItem(
      event,
      effect,
      actor,
      cardPresentationsById,
    );
    if (accessAmbushTrash) return accessAmbushTrash;
    const redactedAccessAmbushCounter =
      redactedAccessAmbushCounterChronicleItem(
        event,
        effect,
        actor,
        subject,
        cardPresentationsById,
      );
    if (redactedAccessAmbushCounter) return redactedAccessAmbushCounter;
    return redactedChronicleEffectItem(event, effect, actor, subject, amount);
  }

  const randomStartTurnOutcome = startTurnRandomEffectOutcome(effect);
  if (effect.reason === "start_of_turn" && randomStartTurnOutcome) {
    const payload = effect as Record<string, unknown>;
    const dieRoll = numberValue(payload.v1921DieRoll);
    const outcome = randomStartTurnOutcome;
    const outcomeDamageType = startTurnRandomEffectDamageType(outcome);
    const displayDamageType = damageTypeLabel(
      stringValue(effect.damageType) ?? outcomeDamageType,
    );
    category =
      outcomeDamageType !== undefined
        ? "danger"
        : outcome === "permanent_action"
          ? "turn"
          : "card";
    importance =
      outcomeDamageType !== undefined
        ? "critical"
        : outcome === "permanent_action"
          ? "important"
          : "normal";
    const source =
      sourceTitle ??
      titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
      "Die Quelle";
    const rollText =
      dieRoll !== undefined ? ` würfelt eine ${dieRoll}` : " würfelt";
    const gainsAction = subject === "Du" ? "Du erhältst" : `${subject} erhält`;
    const suffersDamage =
      subject === "Du" ? "Du erleidest" : `${subject} erleidet`;
    if (outcome === "permanent_action") {
      title = `${source}${rollText}: ${gainsAction} dauerhaft 1 zusätzliche Aktion`;
      description = `${source} wurde getrasht; die zusätzliche Aktion gilt ab diesem und den folgenden Runner-Zügen.`;
      chips.push(
        source,
        ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
        "Extra-Aktion",
        "Dauerhaft",
        "Trashen",
      );
    } else if (outcomeDamageType !== undefined) {
      title = `${source}${rollText}: ${suffersDamage} ${amount || 1} ${displayDamageType}`;
      if (payload.damageCannotBePrevented === true)
        description = `Der Schaden von ${source} kann nicht verhindert werden.`;
      chips.push(
        source,
        ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
        displayDamageType,
        ...(payload.damageCannotBePrevented === true
          ? ["Nicht verhinderbar"]
          : []),
      );
    } else {
      title = `${source}${rollText}: kein weiterer Effekt`;
      chips.push(
        source,
        ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
        "Kein Effekt",
      );
    }
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category,
      importance,
      visibility,
      ...(actor ? { actor } : {}),
      title: ensurePeriod(title),
      ...(description ? { description: ensurePeriod(description) } : {}),
      chips: uniqueChips(chips.filter(Boolean)),
      ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
      cardTitle: source,
      cardDetailLines: [],
      groupLabel: groupLabelFor(
        category,
        actor,
        undefined,
        displayServerLabel(effect.serverLabel),
        undefined,
      ),
    };
  }

  switch (effect.kind) {
    case "gain_credits": {
      category = "economy";
      title =
        effect.reason === "installed_economy_start_of_corp_turn" && sourceTitle
          ? `${sourceTitle} gibt ${actor === side ? "dir" : actor === "corp" ? "der Korp" : "dem Runner"} ${creditText(amount)}`
          : effect.reason === "start_of_turn" && sourceTitle
            ? `${sourceTitle} gibt ${sideLabel(actor)} ${creditText(amount)}`
            : phrase(subject, `${creditText(amount)}${through} erhalten`);
      chips.push(`+${amount} Credit${amount === 1 ? "" : "s"}`, "Automatisch");
      break;
    }
    case "lose_credits":
      category = "danger";
      title = phrase(subject, `${creditText(amount)}${through} verloren`);
      chips.push(`-${amount} ${creditLabel(amount)}`, "Automatisch");
      break;
    case "look_top_stack_take_matching":
      category = "card";
      title = phrase(
        subject,
        `die obersten ${amount} Stackkarten${through} privat angesehen`,
      );
      break;
    case "draw_cards":
      category = "card";
      if (sourceDefinitionId === SKIVVISS_ID) {
        const targetSubject = subject === "Du" ? "Du" : subject;
        title = `${sourceTitle ?? "Skivviss"}: ${targetSubject} ${
          targetSubject === "Du" ? "ziehst" : "zieht"
        } zu Beginn ${
          targetSubject === "Du" ? "deines" : "ihres"
        } Zugs ${amount} ${
          amount === 1 ? "zusätzliche Karte" : "zusätzliche Karten"
        }`;
        description = `Grund: ${amount} Skivviss-Counter auf der Korp.`;
        chips.push(
          "Skivviss",
          "Automatisch",
          "Korp-Zugstart",
          `${amount} Skivviss-Counter`,
          amount === 1 ? "1 Zusatzkarte" : `${amount} Zusatzkarten`,
        );
      } else {
        title = phrase(subject, `${cardCountText(amount)}${through} gezogen`);
        chips.push(
          amount === 1 ? "Karte ziehen" : `${amount} Karten`,
          "Automatisch",
        );
      }
      break;
    case "rez_card":
      category = "card";
      importance =
        effect.reason === "region_install" ||
        effect.reason === "install_rez" ||
        effect.reason === "on_score"
          ? "important"
          : "normal";
      title = `${cardTitle ?? sourceTitle ?? "Eine Karte"} wurde${
        effect.reason === "region_install" || effect.reason === "install_rez"
          ? " sofort"
          : ""
      } gerezzt`;
      chips.push("Rez", "Automatisch");
      break;
    case "score_agenda":
      category = "agenda";
      importance = "critical";
      title = phrase(
        subject,
        `${cardTitle ?? "eine Agenda"}${through} gewertet`,
      );
      chips.push(
        "Agenda",
        ...(amount > 0 ? [`+${amount} Agenda`] : []),
        "Automatisch",
      );
      break;
    case "steal_agenda":
      category = "agenda";
      importance = "critical";
      title = phrase(
        subject,
        `${cardTitle ?? "eine Agenda"}${through} gestohlen`,
      );
      chips.push(
        "Agenda",
        ...(amount > 0 ? [`+${amount} Agenda`] : []),
        "Automatisch",
      );
      break;
    case "trash_card":
      category = "card";
      importance = "important";
      title =
        effect.reason === "region_limit"
          ? `${cardTitle ?? "Eine vorhandene Region"} wurde${through} ins Archiv gelegt`
          : `${cardTitle ?? "Eine Karte"} wurde${through} getrasht`;
      chips.push(
        "Trashen",
        effect.reason === "region_limit" ? "Region" : "Automatisch",
      );
      break;
    case "purge_counters":
      category = "danger";
      importance = "important";
      title = phrase(
        subject,
        `${amount} ${counterLabel(effect.counterType)} entfernt`,
      );
      chips.push("Purge", counterLabel(effect.counterType));
      break;
    case "prohibit_server_run":
      if (
        !sourceTitle ||
        !effect.serverId ||
        effect.reason !== "until_turn_end"
      )
        throw new Error("chronicle_server_run_prohibition_incomplete");
      category = "run";
      importance = "important";
      title = `${sourceTitle}: Bis Zugende keine neuen Runs auf ${displayServerLabel(effect.serverId)}; der laufende Run geht weiter`;
      break;
    case "icebreaker_strength_change":
      if (
        !sourceTitle ||
        !cardTitle ||
        !Number.isSafeInteger(amount) ||
        !amount
      )
        throw new Error("chronicle_icebreaker_strength_change_incomplete");
      category = "run";
      if (isSelfStrengthChange(effect)) {
        title =
          amount > 0
            ? `${cardTitle} erhält +${amount} Stärke`
            : `${cardTitle} verliert ihren Stärkebonus (−${Math.abs(amount)})`;
        break;
      }
      title =
        amount > 0
          ? `Stärkebeitrag von ${sourceTitle} für ${cardTitle}: +${amount}`
          : `Stärkebeitrag von ${sourceTitle} für ${cardTitle} endet (−${Math.abs(amount)})`;
      break;
    case "counter_change":
      if (
        (effect.reason === "run_destination_lock_placed" ||
          effect.reason === "run_destination_lock_released") &&
        effect.serverId && sourceTitle
      ) {
        category = "run";
        importance = "important";
        const fort = displayServerLabel(effect.serverId);
        title = effect.reason === "run_destination_lock_placed"
          ? `${sourceTitle}: Glasmarker auf ${fort}. Runs nur auf dieses Fort bis zum ersten Erfolg.`
          : `${sourceTitle}: Glasmarker nach erfolgreichem Run auf ${fort} entfernt. Die Fort-Sperre endet.`;
        break;
      }
 {
      const counterText = counterLabel(effect.counterType);
      const added = numberValue(effect.addedCounterAmount) ?? 0;
      const removed = numberValue(effect.removedCounterAmount) ?? 0;
      if (effect.reason === "cockroach_successful_hq_run" && added > 0) {
        const source = sourceTitle ?? "Cockroach";
        category = "run";
        importance = "important";
        title = phrase(
          subject,
          `${added} ${counterText} durch ${source} erhalten`,
        );
        description = `Diese Cockroach-Counter zählen als Virus-Counter, weil Cockroach ein Programm-Virus ist, und werden durch Virus-Purge entfernt.`;
        chips.push(
          source,
          `+${added} ${counterText}`,
          ...(effect.remainingCounters !== undefined
            ? [`${effect.remainingCounters} gesamt`]
            : []),
          "Virus/Purge",
          "Erfolgreicher HQ-Run",
        );
        break;
      }
      const pattelAccessCounter = pattelAccessCounterChronicleText(
        event,
        effect,
        cardPresentationsById,
      );
      if (pattelAccessCounter) {
        category = "run";
        importance = "important";
        title = pattelAccessCounter.title;
        description = pattelAccessCounter.description;
        chips.push(
          "Access-Ambush",
          "Pattel Antibody",
          counterText,
          ...(pattelAccessCounter.targetChips ?? []),
        );
        break;
      }
      if (
        effect.reason === "proteus_runner_virus_successful_run" &&
        added > 0
      ) {
        const source = sourceTitle ?? "Proteus-Virus";
        const server = displayServerLabel(effect.serverLabel);
        category = "run";
        importance = "important";
        if (isSocketCounterType(effect.counterType) && server) {
          title = `${server} hat ${added} ${counterText} durch ${source} erhalten`;
        } else {
          title = phrase(
            subject,
            `${added} ${counterText} durch ${source} erhalten`,
          );
        }
        if (effect.counterType === "cascade") {
          const serverText = server ? ` auf ${server}` : "";
          description = `Nach einem erfolgreichen Run${serverText} hat die Korp ${added} ${counterText} erhalten. Je 2 Cascade-Counter zwingen die Korp zu Beginn ihres Zugs, 1 offene Karte aus F&E ins Archiv zu legen.`;
        }
        chips.push(
          source,
          `+${added} ${counterText}`,
          ...(server ? [server] : []),
          ...(effect.remainingCounters !== undefined
            ? [`${effect.remainingCounters} gesamt`]
            : []),
          "Erfolgreicher Run",
        );
        break;
      }
      const shellTradersRemoval =
        sourceDefinitionId === SHELL_TRADERS_ID &&
        effect.counterType === "shell" &&
        removed > 0;
      const counterTargetTitle = shellTradersRemoval
        ? (cardTitle ?? "einer Karte")
        : (sourceTitle ?? cardTitle ?? "einer Karte");
      category = "card";
      if (removed > 0) {
        title = phrase(
          subject,
          `${removed} ${counterText} von ${counterTargetTitle} entfernt`,
        );
        chips.push(
          counterText,
          `${removed} entfernt`,
          `${amount} übrig`,
          "Automatisch",
        );
        if (shellTradersRemoval) {
          displayCardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
          displayCardTitle = cardTitle ?? sourceTitle;
          chips.push("The Shell Traders");
        }
      } else {
        title = phrase(
          subject,
          `${counterText} auf ${sourceTitle ?? cardTitle ?? "einer Karte"} aufgefrischt`,
        );
        chips.push(
          counterText,
          `${amount} bereit`,
          ...(added > 0 ? [`+${added}`] : []),
          "Automatisch",
        );
      }
      break;
    }
    case "add_hosted_credits":
      category = "economy";
      title = `${creditText(amount)} wurden auf ${sourceTitle ?? cardTitle ?? "die Karte"} gelegt`;
      chips.push(`+${amount} ${creditLabel(amount)} auf Karte`, "Automatisch");
      break;
    case "take_hosted_credits": {
      const remaining = numberValue(effect.remainingCounters) ?? 0;
      category = "economy";
      title =
        effect.reason === "start_of_turn" && sourceTitle
          ? `${sourceTitle} gibt ${sideLabel(actor)} ${creditText(amount)} von der Karte`
          : phrase(
              subject,
              `${creditText(amount)} von ${sourceTitle ?? cardTitle ?? "der Karte"} genommen`,
            );
      chips.push(
        `+${amount} ${creditLabel(amount)}`,
        `${amount} ${creditLabel(amount)} von Karte`,
        `${remaining} ${creditLabel(remaining)} übrig`,
        "Automatisch",
      );
      break;
    }
    case "trash_source_when_empty":
      category = "economy";
      title = `${sourceTitle ?? cardTitle ?? "Die Quelle"} wurde getrasht`;
      chips.push("Quelle getrasht", "Automatisch");
      break;
    case "trash_source":
      category = "card";
      title =
        effect.reason === "run_start"
          ? `${sourceTitle ?? cardTitle ?? "Die Quelle"} wurde getrasht, weil Runner einen Run startet`
          : `${sourceTitle ?? cardTitle ?? "Die Quelle"} wurde getrasht`;
      chips.push("Quelle getrasht", "Automatisch");
      break;
    case "pay_credits_or_lose_game": {
      const { amount: due, paid } = leavePlayPayment(effect);
      if (!sourceTitle) throw Error("chronicle_leave_play_source_missing");
      category = effect.gameLost === true ? "danger" : "economy";
      importance = effect.gameLost === true ? "critical" : "important";
      title =
        effect.gameLost === true
          ? `${sourceTitle} verlässt das Spiel. ${sideLabel(actor)} kann ${creditText(due)} nicht zahlen und verliert das Spiel`
          : `${sourceTitle} verlässt das Spiel. ${sideLabel(actor)} zahlt ${creditText(paid)}`;
      chips.push(
        effect.gameLost === true
          ? "Spielverlust"
          : `${paid} ${creditLabel(paid)} gezahlt`,
        "Leave play",
      );
      break;
    }
    case "lose_actions":
      category = "turn";
      title = `${sourceTitle}: ${sideLabel(actor)} verliert ${amount} Aktion${amount === 1 ? "" : "en"}`;
      chips.push(`-${amount} Aktion${amount === 1 ? "" : "en"}`);
      break;
    case "gain_actions":
      category = "turn";
      {
        const forcedAction = forcedRandomActionChronicleText(effect);
        const dieRoll = numberValue(
          (effect as Record<string, unknown>).dieRoll,
        );
        if (
          effect.reason === "start_of_turn" &&
          sourceTitle &&
          dieRoll !== undefined &&
          forcedAction
        ) {
          importance = "important";
          title = `${sourceTitle} würfelt eine ${dieRoll}: ${sideLabel(actor)} muss ${forcedAction.title}`;
          chips.push(
            `+${amount} Aktion${amount === 1 ? "" : "en"}`,
            `Wurf ${dieRoll}`,
            "Erzwungene Aktion",
            forcedAction.chip,
          );
        } else {
          title =
            effect.reason === "start_of_turn" && sourceTitle
              ? `${sourceTitle} gibt ${sideLabel(actor)} ${amount} Aktion${amount === 1 ? "" : "en"}`
              : phrase(
                  subject,
                  `${amount} zusätzliche Aktion${amount === 1 ? "" : "en"}${through} erhalten`,
                );
          chips.push(`+${amount} Aktion${amount === 1 ? "" : "en"}`);
        }
      }
      break;
    case "add_tags":
      category = "danger";
      importance = "important";
      title = phrase(
        subject,
        `${amount} Tag${amount === 1 ? "" : "s"}${through} erhalten`,
      );
      chips.push("Tag erhalten", `+${amount} Tag${amount === 1 ? "" : "s"}`);
      break;
    case "remove_tags":
      category = "danger";
      title = phrase(
        subject,
        `${amount} Tag${amount === 1 ? "" : "s"} entfernt`,
      );
      chips.push("Tag entfernt");
      break;
    case "remove_bad_publicity":
      category = "danger";
      importance = "important";
      title = phrase(subject, `${amount} Bad Publicity${through} entfernt`);
      break;
    case "add_bad_publicity":
    case "bad_publicity":
      category = "danger";
      importance = "important";
      title = phrase(subject, `${amount} Bad Publicity${through} erhalten`);
      chips.push(`+${amount} Bad Publicity`);
      break;
    case "damage_pending":
      category = "danger";
      importance = "important";
      title = `${sourceTitle}: Dem Runner drohen ${amount} ${damageTypeLabel(stringValue(effect.damageType))}; das Schadensfenster ist offen.`;
      chips.push("Schadensfenster", ...(sourceTitle ? [sourceTitle] : []));
      break;
    case "damage":
      category = "danger";
      importance = "critical";
      {
        const damageType = damageTypeLabel(stringValue(effect.damageType));
        const cardsTrashed = numberValue(effect.cardsTrashed) ?? 0;
        title = phrase(subject, `${amount} ${damageType}${through} erlitten`);
        if (cardsTrashed > 0)
          description = `${cardCountText(cardsTrashed)} ${cardsTrashed === 1 ? "wurde" : "wurden"} dadurch in die Ablage bewegt.`;
        chips.push(
          "Schaden",
          damageType,
          ...(sourceTitle ? [sourceTitle] : []),
          ...(cardsTrashed > 0 ? [`${cardsTrashed} Ablage`] : []),
          ...(effect.reason === "access_effect" ? ["Access-Effekt"] : []),
        );
      }
      break;
    case "resolve_subroutine": {
      const source = sourceTitle ?? "ICE";
      const subroutineIndex = numberValue(effect.subroutineIndex);
      const subroutineNumber =
        subroutineIndex !== undefined ? subroutineIndex + 1 : undefined;
      const subroutineChip =
        subroutineNumber !== undefined
          ? `Subroutine ${subroutineNumber}`
          : "Subroutine";
      const subroutineType = stringValue(effect.subroutineType);
      const runLockActions =
        subroutineType === "set_runner_run_lock_actions"
          ? (numberValue(effect.amount) ??
            numberValue(event.publicPayload.runLockActionsAdded) ??
            0)
          : 0;
      const dieRoll = numberValue(effect.dieRoll);
      const randomDamageApplied = effect.randomDamageApplied === true;
      const damageType = stringValue(effect.damageType);
      const cardsTrashed = numberValue(effect.cardsTrashed) ?? 0;
      const damageLabel = damageTypeLabel(damageType);
      const preventionSummary = subroutineDamagePreventionSummary(
        event.publicPayload ?? {},
        amount,
        damageType,
        source,
        cardPresentationsById,
      );
      const trashedProgramTitle =
        subroutineType === "trash_installed_program" && cardsTrashed > 0
          ? (titleForDefinitionId(cardDefinitionId, cardPresentationsById) ??
            cardTitle ??
            "ein Programm")
          : undefined;
      category =
        subroutineType === "do_damage" ||
        (subroutineType === "random_damage" && randomDamageApplied)
          ? "danger"
          : "run";
      importance =
        subroutineType === "do_damage" ||
        (subroutineType === "random_damage" && randomDamageApplied) ||
        effect.endedRun === true
          ? "critical"
          : "important";
      if (
        subroutineType === "deflect_run" &&
        event.publicPayload.classicDeflector === true
      ) {
        if (event.publicPayload.deflectorChoiceOpened === true || event.publicPayload.deflectorBlocked) {
          const result = deflectionItem(event, effect, side, cardPresentationsById);
          return {
            ...result,
            chips: [...result.chips, subroutineChip, source,
              ...(event.publicPayload.deflectorChoiceOpened === true
                ? ["Entscheidung offen", "Redirect möglich"] : ["Kein Redirect"])],
          };
        }
        const decisionActor = sideValue(event.publicPayload.actor);
        if (decisionActor) {
          actor = decisionActor;
          subject = subjectFor(actor, side, false);
          chips.splice(0, chips.length, ...baseChips(actor, false));
        }
        const paidCredits =
          numberValue(effect.paidCredits) ??
          numberValue(event.publicPayload.paidCredits) ??
          0;
        const targetServerLabel =
          displayServerLabel(
            stringValue(event.publicPayload.selectedServerLabel),
          ) ??
          displayServerLabel(stringValue(event.publicPayload.selectedServerId));
        const deflectedRun = event.publicPayload.deflectedRun === true;
        const choiceResolved =
          (stringValue(event.publicPayload.actionType) ?? event.type) ===
          "resolve_choice";
        if (deflectedRun && targetServerLabel) {
          title =
            paidCredits > 0
              ? phrase(
                  subject,
                  `${creditText(paidCredits)} für ${source} bezahlt und den Run auf ${targetServerLabel} umgeleitet`,
                )
              : `${source}: ${subroutineChip} leitet den Run auf ${targetServerLabel} um`;
          description =
            event.publicPayload.redirectedToRezzedIce === true
              ? "Der Runner begegnet dort dem äußersten gerezzten ICE."
              : "Der Runner gilt dort als am letzten ICE des Data Forts vorbeigekommen.";
          groupServerLabel = targetServerLabel;
          chips.push(
            "Run umgeleitet",
            targetServerLabel,
            ...(paidCredits > 0 ? [`${creditText(paidCredits)} bezahlt`] : []),
            event.publicPayload.redirectedToRezzedIce === true
              ? "Äußerstes gerezztes ICE"
              : "Letztes ICE passiert",
          );
        } else if (choiceResolved) {
          title = phrase(
            subject,
            `nicht für ${source} bezahlt; der Run wurde nicht umgeleitet`,
          );
          description = `Die Begegnung mit ${source} wird normal fortgesetzt.`;
          chips.push("Nicht bezahlt", "Kein Redirect");
        } else {
          title = `${source}: ${subroutineChip} leitet den Run nicht um`;
          chips.push("Kein Redirect");
        }
      } else {
        title =
          subroutineType === "random_damage" && dieRoll !== undefined
            ? randomDamageApplied
              ? `${source}: ${subroutineChip} würfelt eine ${dieRoll} und macht ${amount} ${damageLabel}`
              : `${source}: ${subroutineChip} würfelt eine ${dieRoll}; kein ${damageLabel}`
            : subroutineType === "do_damage" && preventionSummary
              ? `${source}: ${subroutineChip} macht ${preventionSummary.originalAmount} ${damageLabel}; ${preventionSummary.preventedAmount} durch ${preventionSummary.sourceTitle} verhindert, Ergebnis ${preventionSummary.finalAmount} ${damageLabel}`
              : subroutineType === "do_damage"
                ? `${source}: ${subroutineChip} macht ${amount} ${damageLabel}`
                : subroutineType === "set_runner_run_lock_actions"
                  ? `${source}: ${subroutineChip} verhindert Runs für die nächsten ${runLockActions} ${runLockActions === 1 ? "Aktion" : "Aktionen"}`
                  : trashedProgramTitle
                    ? `${source}: ${subroutineChip} trasht ${trashedProgramTitle}`
                    : `${source}: ${subroutineChip} ${resolvedSubroutineOutcomeText(
                        subroutineType,
                        amount,
                        effect,
                        event.publicPayload ?? {},
                      )}`;
      }
      if (
        (subroutineType === "do_damage" ||
          (subroutineType === "random_damage" && randomDamageApplied)) &&
        cardsTrashed > 0
      )
        description = `${cardCountText(cardsTrashed)} ${cardsTrashed === 1 ? "wurde" : "wurden"} in die Ablage bewegt.`;
      if (
        subroutineType === "do_damage" &&
        preventionSummary &&
        preventionSummary.finalAmount === 0
      )
        description = `Kein ${damageLabel} bleibt übrig.`;
      if (trashedProgramTitle)
        description = `${trashedProgramTitle} wurde in die Ablage bewegt.`;
      if (subroutineType === "set_runner_run_lock_actions")
        description =
          runLockActions === 1
            ? "Der Runner kann während der nächsten Aktion keinen Run starten."
            : `Der Runner kann während der nächsten ${runLockActions} Aktionen keinen Run starten.`;
      chips.push(
        subroutineChip,
        ...(subroutineType === "random_damage" && dieRoll !== undefined
          ? [
              `Wurf ${dieRoll}`,
              randomDamageApplied
                ? `${amount} ${damageLabel}`
                : `Kein ${damageLabel}`,
            ]
          : []),
        ...(subroutineType === "do_damage"
          ? [
              ...(preventionSummary
                ? [
                    `${preventionSummary.originalAmount} ${damageLabel}`,
                    `${preventionSummary.preventedAmount} verhindert`,
                    `${preventionSummary.finalAmount} ${damageLabel}`,
                    preventionSummary.sourceTitle,
                  ]
                : [`${amount} ${damageLabel}`]),
              ...(cardsTrashed > 0 ? [`${cardsTrashed} Ablage`] : []),
            ]
          : []),
        ...(trashedProgramTitle
          ? [trashedProgramTitle, "Programm getrasht"]
          : []),
        ...(subroutineType === "set_runner_run_lock_actions"
          ? [
              "Run-Sperre",
              `${runLockActions} ${runLockActions === 1 ? "Aktion" : "Aktionen"}`,
            ]
          : []),
        ...(effect.endedRun === true ? ["Run endet"] : []),
        source,
      );
      break;
    }
  }

  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category,
    importance,
    visibility,
    ...(actor ? { actor } : {}),
    title: ensurePeriod(title),
    ...(description ? { description: ensurePeriod(description) } : {}),
    chips: uniqueChips(chips.filter(Boolean)),
    ...(displayCardDefinitionId
      ? { cardDefinitionId: displayCardDefinitionId }
      : {}),
    ...(displayCardTitle ? { cardTitle: displayCardTitle } : {}),
    cardDetailLines: [],
    groupLabel: groupLabelFor(
      category,
      actor,
      undefined,
      groupServerLabel,
      undefined,
    ),
  };
}
