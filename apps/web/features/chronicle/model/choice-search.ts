import type { EventFacts, EventDraft } from "./event-facts";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import {
  phrase,
  cardCountText,
  agendaRevealCountText,
  creditText,
  creditLabel,
  joinChronicleParts,
} from "./wording";
import { numberValue, stringValue, publicRevealTitleList } from "./payload";
import {
  mysteryBoxRevealedStackText,
  mysteryBoxTopChip,
  installBlockedReasonLabel,
} from "./installation";
import { publicRevealTitlesFromPayload } from "./access";

export function describeSearchChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const {
    hiddenZoneAction,
    payload,
    titleForDefinitionId,
    sourceDefinitionId,
    sourceTitle,
    searchDestination,
    searchReveal,
    subject,
    titlesForDefinitionIds,
    publicRevealTitleFromPayload,
    context,
  } = facts;
  if (
    (hiddenZoneAction === "temporary_program_install" ||
      hiddenZoneAction === "p3_38_stack_or_trash_program_install") &&
    cardDefinitionIdValue(payload.installedProgramDefinitionId)
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "einer Kartenfähigkeit";
    const programDefinitionId = cardDefinitionIdValue(
      payload.installedProgramDefinitionId,
    );
    const programTitle =
      titleForDefinitionId(programDefinitionId) ?? "ein Programm";
    const sourceZone =
      searchDestination === "install_program" && searchReveal === "public"
        ? "Stack"
        : "Ablagestapel";
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = programDefinitionId;
    item.title = phrase(
      subject,
      `${programTitle} mit ${source} kostenlos und temporär aus dem ${sourceZone} im Rig installiert`,
    );
    item.description =
      payload.shuffled === true
        ? "Der Stack wurde danach gemischt; das Programm kehrt am Zugende auf die Hand zurück."
        : "Das Programm kehrt am Zugende auf die Hand zurück.";
    item.chips.push(
      source,
      sourceZone,
      "Kostenlos",
      "Installiert",
      "Temporär",
      ...(payload.shuffled === true ? ["Shuffle"] : []),
    );
    return true;
  }
  if (hiddenZoneAction === "search_stack") {
    const installsProgram = searchDestination === "install_program";
    const destinationLabel = installsProgram ? "das Rig" : "Hand";
    const destinationPhrase = installsProgram ? "ins Rig" : "auf die Hand";
    const installFailed = installsProgram && payload.installSucceeded === false;
    const installPendingMemoryTrash =
      installsProgram && payload.installPendingMemoryTrash === true;
    const temporaryInstall = payload.temporaryInstall === true;
    item.category = searchReveal === "public" ? "card" : "hidden";
    item.importance = "important";
    item.visibility = searchReveal === "public" ? "public" : "redacted";
    item.title =
      searchReveal === "public"
        ? installPendingMemoryTrash
          ? phrase(
              subject,
              `${item.cardTitle ?? "ein Programm"} aus dem Stack vorgezeigt; MU muss freigemacht werden`,
            )
          : installFailed
            ? phrase(
                subject,
                `${item.cardTitle ?? "ein Programm"} aus dem Stack vorgezeigt, aber nicht installiert`,
              )
            : phrase(
                subject,
                `${item.cardTitle ?? "ein Programm"} aus dem Stack vorgezeigt und ${installsProgram ? `im Rig installiert${temporaryInstall ? "; Rückkehr am Zugende" : ""}` : `${destinationPhrase} genommen`}`,
              )
        : phrase(
            subject,
            `${cardCountText(numberValue(payload.selectedCount) ?? 1)} verdeckt aus dem Stack ${destinationPhrase} genommen`,
          );
    item.chips.push(
      "Stack",
      searchReveal === "public" ? "Vorgezeigt" : "Verdeckt",
      installPendingMemoryTrash
        ? "MU freimachen"
        : installFailed
          ? "Nicht installiert"
          : destinationLabel,
      ...(temporaryInstall ? ["Temporär"] : []),
      ...(payload.searchShuffleAfter === true || payload.shuffled === true
        ? ["Shuffle"]
        : []),
    );
    return true;
  }
  if (
    hiddenZoneAction === "p3_37_search_stack_to_grip" ||
    hiddenZoneAction === "p3_37_search_trash_to_grip"
  ) {
    const searchesHeap = hiddenZoneAction === "p3_37_search_trash_to_grip";
    const revealedDefinitionId =
      cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
      item.cardDefinitionId;
    const revealedTitle =
      titleForDefinitionId(revealedDefinitionId) ?? item.cardTitle;
    const isPublicReveal =
      stringValue(payload.publicRevealKind) === "reveal" ||
      Boolean(cardDefinitionIdValue(payload.publicRevealDefinitionId)) ||
      Boolean(item.cardDefinitionId);
    const searchSource = isPublicReveal
      ? titleForDefinitionId(sourceDefinitionId)
      : undefined;
    item.category = isPublicReveal ? "card" : "hidden";
    item.importance = "important";
    item.visibility = isPublicReveal ? "public" : "redacted";
    item.title = isPublicReveal
      ? phrase(
          subject,
          searchesHeap
            ? `${searchSource ? `${searchSource} genutzt und ` : ""}${revealedTitle ?? "eine Karte"} aus der Ablage auf die Hand genommen`
            : `${searchSource ? `${searchSource} genutzt, ` : ""}${revealedTitle ?? "eine Karte"} aus dem Stack vorgezeigt und auf die Hand genommen`,
        )
      : phrase(
          subject,
          searchesHeap
            ? `${cardCountText(numberValue(payload.selectedCount) ?? 1)} aus der Ablage auf die Hand genommen`
            : `${cardCountText(numberValue(payload.selectedCount) ?? 1)} verdeckt aus dem Stack auf die Hand genommen`,
        );
    if (searchesHeap && revealedDefinitionId)
      item.cardDefinitionId = revealedDefinitionId;
    if (searchesHeap && revealedTitle) item.cardTitle = revealedTitle;
    if (searchesHeap) {
      item.cardText = undefined;
      item.cardDetailLines = [];
    }
    item.chips.push(
      ...(searchSource ? [searchSource] : []),
      searchesHeap ? "Ablage" : "Stack",
      ...(searchesHeap
        ? ["Hand", ...(revealedTitle ? [revealedTitle] : [])]
        : [
            isPublicReveal ? "Vorgezeigt" : "Verdeckt",
            "Hand",
            ...(payload.shufflePerformed === true || payload.shuffled === true
              ? ["Shuffle"]
              : []),
          ]),
    );
    return true;
  }
  if (hiddenZoneAction === "v1911_aujourdoui_top5") {
    const revealedTitles = titlesForDefinitionIds(
      stringValue(payload.publicRevealDefinitionIds),
    );
    const selectedCount =
      numberValue(payload.selectedCount) ?? revealedTitles.length;
    const source =
      titleForDefinitionId(sourceDefinitionId) ?? sourceTitle ?? "Aujourd'Oui";
    const shuffleSuffix =
      payload.shuffled === true ? " und danach den Stack gemischt" : "";
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId =
      cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
      item.cardDefinitionId;
    item.title =
      selectedCount > 0
        ? phrase(
            subject,
            `${source} genutzt, ${revealedTitles.length > 0 ? revealedTitles.join(", ") : cardCountText(selectedCount)} vorgezeigt, auf die Hand genommen${shuffleSuffix}`,
          )
        : phrase(
            subject,
            `${source} genutzt, keine Programme aus den obersten 5 genommen${shuffleSuffix}`,
          );
    item.chips.push(
      source,
      "Top 5",
      selectedCount === 1 ? "1 Programm" : `${selectedCount} Programme`,
      ...(selectedCount > 0 ? ["Vorgezeigt", "Hand"] : ["Keine Auswahl"]),
      ...(payload.shuffled === true ? ["Shuffle"] : []),
    );
    return true;
  }
  if (hiddenZoneAction === "v1911_short_circuit_search") {
    const programTitle =
      publicRevealTitleFromPayload(payload) ?? item.cardTitle ?? "ein Programm";
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "The Short Circuit";
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId =
      cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
      item.cardDefinitionId;
    item.title = phrase(
      subject,
      `${source} genutzt, ${programTitle} der Korp gezeigt und in die Hand genommen`,
    );
    item.description =
      payload.shuffled === true
        ? "Der Stack wurde danach gemischt."
        : undefined;
    item.chips.push(
      source,
      "Stack",
      "Vorgezeigt",
      "Hand",
      ...(payload.shuffled === true ? ["Shuffle"] : []),
    );
    return true;
  }
  if (
    hiddenZoneAction ===
    "p3_38_look_top_stack_show_to_corp_then_install_matching"
  ) {
    const source =
      titleForDefinitionId(
        cardDefinitionIdValue(payload.revealedStackInstallSourceDefinitionId) ??
          sourceDefinitionId,
      ) ??
      sourceTitle ??
      "Mystery Box";
    const backupId = cardDefinitionIdValue(
      payload.revealedStackInstallBackupSourceDefinitionId,
    );
    const revealCount = numberValue(payload.revealCount);
    const revealedText = mysteryBoxRevealedStackText(revealCount);
    const shuffled =
      payload.shufflePerformed === true || payload.shuffled === true;
    const selfTrashed = payload.selfTrashed === true;
    const installed =
      payload.installed === true ||
      (numberValue(payload.installedProgramCount) ?? 0) > 0 ||
      Boolean(cardDefinitionIdValue(payload.installedProgramDefinitionId));
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    if (installed) {
      const programTitle =
        titleForDefinitionId(
          cardDefinitionIdValue(payload.installedProgramDefinitionId),
        ) ??
        publicRevealTitleFromPayload(payload) ??
        item.cardTitle ??
        "ein Programm";
      item.cardDefinitionId =
        cardDefinitionIdValue(payload.installedProgramDefinitionId) ??
        cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
        item.cardDefinitionId;
      item.title = phrase(
        subject,
        `${programTitle} mit ${source} gewählt und im Rig installiert`,
      );
      item.description = `${revealedText} der Korp gezeigt; ${source} ${backupId !== undefined ? "wurde auf Backup-Hardware gespeichert" : selfTrashed ? "wurde getrasht" : "bleibt installiert"}${shuffled ? "; der Stack wurde danach gemischt" : ""}.`;
      item.chips.push(
        source,
        mysteryBoxTopChip(revealCount),
        "Korp-Reveal",
        "Installiert",
        backupId !== undefined
          ? "Backup"
          : selfTrashed
            ? "Source-Trash"
            : "Bleibt installiert",
        ...(shuffled ? ["Shuffle"] : []),
      );
      return true;
    }
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.title =
      payload.programFound === false
        ? phrase(
            subject,
            `${source} bestätigt; kein installierbares Programm wurde gefunden`,
          )
        : phrase(
            subject,
            `${source} bestätigt; Runner-Programmauswahl geöffnet`,
          );
    item.description =
      payload.programFound === false
        ? `${revealedText} der Korp gezeigt; ${source} bleibt installiert${shuffled ? "; der Stack wurde danach gemischt" : ""}.`
        : `${revealedText} der Korp gezeigt; anschließend wählt der Runner ein installierbares Programm.`;
    item.chips.push(
      source,
      mysteryBoxTopChip(revealCount),
      "Korp-Reveal",
      payload.programFound === false ? "Keine Installation" : "Programmauswahl",
      selfTrashed ? "Source-Trash" : "Bleibt installiert",
      ...(shuffled ? ["Shuffle"] : []),
    );
    return true;
  }
  if (hiddenZoneAction === "self_modifying_code_install_program") {
    const programTitle =
      publicRevealTitleFromPayload(payload) ?? item.cardTitle ?? "ein Programm";
    const installed =
      payload.installed === true || searchDestination === "runner_rig";
    const deferredForMemory = payload.installDeferredForMemory === true;
    const blockedReason = installBlockedReasonLabel(
      stringValue(payload.installBlockedReason),
    );
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId =
      cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
      item.cardDefinitionId;
    item.title = deferredForMemory
      ? phrase(
          subject,
          `${programTitle} aus dem Stack vorgezeigt; MU muss freigemacht werden`,
        )
      : installed
        ? phrase(
            subject,
            `${programTitle} aus dem Stack vorgezeigt und im Rig installiert`,
          )
        : phrase(
            subject,
            `${programTitle} aus dem Stack vorgezeigt, aber nicht installiert`,
          );
    item.description =
      !installed && !deferredForMemory && blockedReason
        ? `Grund: ${blockedReason}.`
        : undefined;
    item.chips.push(
      "Self-Modifying Code",
      "Stack",
      "Vorgezeigt",
      deferredForMemory
        ? "MU freimachen"
        : installed
          ? "Installiert"
          : "Nicht installiert",
      ...(payload.shuffled === true ? ["Shuffle"] : []),
    );
    return true;
  }
  if (hiddenZoneAction === "self_modifying_code_free_mu") {
    const installedTitle =
      titleForDefinitionId(
        cardDefinitionIdValue(payload.installedProgramDefinitionId),
      ) ??
      publicRevealTitleFromPayload(payload) ??
      item.cardTitle ??
      "das gewählte Programm";
    const trashedTitles = titlesForDefinitionIds(
      stringValue(payload.trashedCardDefinitionIds),
    );
    const trashedCount =
      numberValue(payload.trashedCount) ?? trashedTitles.length;
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId =
      cardDefinitionIdValue(payload.installedProgramDefinitionId) ??
      cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
      item.cardDefinitionId;
    item.title = phrase(
      subject,
      `${installedTitle} nach MU-Auswahl im Rig installiert`,
    );
    item.description =
      trashedTitles.length > 0
        ? `Für MU getrasht: ${trashedTitles.join(", ")}.`
        : undefined;
    item.chips.push(
      "Self-Modifying Code",
      "MU freigemacht",
      "Installiert",
      ...(trashedCount > 0 ? [`${trashedCount} Trash`] : []),
    );
    return true;
  }
  if (hiddenZoneAction === "sneak_preview_install_program") {
    const installPendingMemoryTrash =
      payload.installPendingMemoryTrash === true;
    const sourceLabel =
      stringValue(payload.searchSource) === "runner_heap" ? "Ablage" : "Stack";
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.title = installPendingMemoryTrash
      ? phrase(
          subject,
          `${item.cardTitle ?? "ein Programm"} aus dem ${sourceLabel} gewählt; MU muss freigemacht werden`,
        )
      : phrase(
          subject,
          `${item.cardTitle ?? "ein Programm"} aus dem ${sourceLabel} kostenlos im Rig installiert; Rückkehr am Zugende`,
        );
    item.chips.push(
      sourceLabel,
      installPendingMemoryTrash ? "MU freimachen" : "Installiert",
      "Temporär",
    );
    return true;
  }
  if (hiddenZoneAction === "sneak_preview_choose_source") {
    const sourceLabel =
      stringValue(payload.searchSource) === "runner_heap" ? "Ablage" : "Stack";
    item.category = "hidden";
    item.visibility = "redacted";
    item.title = phrase(
      subject,
      `${sourceLabel} als Sneak-Preview-Quelle gewählt`,
    );
    item.chips.push("Sneak Preview", sourceLabel);
    return true;
  }
  if (
    hiddenZoneAction === "corp_hq_agenda_reveal" ||
    hiddenZoneAction === "v1917_corporate_negotiating_center_hq_agenda_reveal"
  ) {
    const revealedTitles = publicRevealTitleList(payload.publicRevealTitles);
    const revealedCount =
      numberValue(payload.revealedCount) ?? revealedTitles.length;
    const gainedCredits = numberValue(payload.gainedCredits) ?? revealedCount;
    const source = sourceTitle ?? "Corporate Negotiating Center";
    item.category = "agenda";
    item.importance = revealedCount > 0 ? "important" : "normal";
    item.visibility = "public";
    item.title =
      revealedCount > 0
        ? phrase(
            subject,
            `${agendaRevealCountText(revealedCount)} aus HQ durch ${source} vorgezeigt und ${creditText(gainedCredits)} erhalten`,
          )
        : phrase(subject, `keine Agenda aus HQ durch ${source} vorgezeigt`);
    item.description =
      revealedTitles.length > 0
        ? `Gezeigt: ${revealedTitles.join(", ")}. Timing: Start-of-turn.`
        : "Timing: Start-of-turn.";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = item.cardTitle ?? source;
    item.chips.push(
      source,
      "HQ Reveal",
      `${revealedCount} ${revealedCount === 1 ? "Agenda" : "Agenden"}`,
    );
    if (gainedCredits > 0)
      item.chips.push(`+${gainedCredits} ${creditLabel(gainedCredits)}`);
    item.chips.push("Start-of-turn");
    return true;
  }
  if (hiddenZoneAction === "scored_agenda_hq_agenda_shuffle_credits") {
    const revealedTitles = publicRevealTitlesFromPayload(
      payload,
      context.cardPresentationsById,
    );
    const shownCount = numberValue(payload.shownCount) ?? revealedTitles.length;
    const shuffledIntoRndCount =
      numberValue(payload.shuffledIntoRndCount) ?? shownCount;
    const combinedAgendaPoints = numberValue(payload.combinedAgendaPoints) ?? 0;
    const gainedCredits = numberValue(payload.gainedCredits) ?? 0;
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "Corporate Downsizing";
    const agendaPointsText = `${combinedAgendaPoints} Agendapunkt${combinedAgendaPoints === 1 ? "" : "e"}`;
    item.category = "agenda";
    item.importance = shownCount > 0 ? "important" : "normal";
    item.visibility = "public";
    item.cardDefinitionId = sourceDefinitionId ?? item.cardDefinitionId;
    item.cardTitle = source;
    item.title =
      shownCount > 0
        ? phrase(
            subject,
            `${agendaRevealCountText(shownCount)} aus HQ mit ${source} vorgezeigt, ${cardCountText(shuffledIntoRndCount)} in F&E gemischt und ${creditText(gainedCredits)} erhalten`,
          )
        : phrase(
            subject,
            `mit ${source} keine Agenda aus HQ vorgezeigt, keine Karte in F&E gemischt und ${creditText(gainedCredits)} erhalten`,
          );
    item.description = [
      revealedTitles.length > 0
        ? `Gezeigt: ${joinChronicleParts(revealedTitles)}.`
        : undefined,
      `Kombinierte Agendapunkte: ${agendaPointsText}.`,
    ]
      .filter((part): part is string => Boolean(part))
      .join(" ");
    item.chips.push(
      source,
      "HQ Reveal",
      `${shownCount} ${shownCount === 1 ? "Agenda" : "Agenden"}`,
      agendaPointsText,
      `+${gainedCredits} ${creditLabel(gainedCredits)}`,
      `${shuffledIntoRndCount} nach F&E`,
    );
    return true;
  }
  if (
    hiddenZoneAction ===
    "schematics_search_engine_expose_installed_cards_finish"
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "Schematics Search Engine";
    item.category = "hidden";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = item.cardTitle ?? source;
    item.title = phrase(
      subject,
      `das Ansehen der durch ${source} aufgedeckten installierten Korp-Karten beendet`,
    );
    item.chips.push(source, "Expose", "Ansehen beendet");
    return true;
  }
  return false;
}
