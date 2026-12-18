import type { CounterDisplay, CounterType, VisibleCard } from "@netgrid/shared";
import type {
  CardCounterBadgeView,
  IdentityCounterChipView,
  ServerCounterChipView,
  AdvancementCounterDisplay,
  CardCreditCounterVisual,
} from "./board-types";
import type { AppLocale } from "../../i18n/locale";
import {
  actionPresentationText,
  actionPresentationNoun,
  normalizeActionPresentationLocale,
  type ActionPresentationMessageKey,
} from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "./servers";

const PURGEABLE_RUNNER_VIRUS_HELP =
  "Purgefähig: Die Korp kann alle Runner-Virus-Counter entfernen; danach muss sie ihre nächsten 3 Aktionen aussetzen.";

export function storedCreditSourceLabel(
  card: Pick<VisibleCard, "counterDisplays">,
): string | null {
  const display = counterDisplayById(card, "stored_credits");
  return display?.label ?? null;
}

export function storedCreditAmount(
  card: Pick<VisibleCard, "counterDisplays">,
): number {
  const display = counterDisplayById(card, "stored_credits");
  return display ? safeCounterDisplayAmount(display.amount) : 0;
}

export function armoredFridgeAblativeCounterBadge(
  card: Pick<VisibleCard, "counterDisplays">,
): CardCounterBadgeView | null {
  const display = counterDisplayById(card, "ablative");
  return display
    ? counterDisplayBadgeView(display, "ablative-counter-badge")
    : null;
}

export function counterDisplayById(
  card: Pick<VisibleCard, "counterDisplays">,
  id: string,
): NonNullable<VisibleCard["counterDisplays"]>[number] | null {
  return (
    card.counterDisplays?.find(
      (display) =>
        display.id === id && safeCounterDisplayAmount(display.amount) > 0,
    ) ?? null
  );
}

export function counterDisplayBadgeView(
  display: NonNullable<VisibleCard["counterDisplays"]>[number],
  testId: string,
  locale: AppLocale | string = "de",
): CardCounterBadgeView {
  const amount = safeCounterDisplayAmount(display.amount);
  const maintenancePool =
    display.creditPool?.uses?.length === 1 &&
    display.creditPool.uses[0] === "normal_maintenance";
  const bankServer = centralRunCreditBankServer(display);
  const label = bankServer
    ? localizedServerDisplayLabel(bankServer, normalizeActionPresentationLocale(locale))
    : maintenancePool
      ? actionPresentationText(locale, "counterNormalMaintenanceCredits")
    : display.counterType === "breaker_strength_penalty"
      ? actionPresentationText(locale, "counterStrengthPenalty")
      : display.counterType === "software"
        ? actionPresentationText(locale, "counterSoftwareMarker")
        : display.counterType === "murphy"
          ? actionPresentationText(locale, "counterMurphyMarker")
          : display.label;
  return {
    amount,
    label: `${amount} ${label}`,
    ariaLabel:
      bankServer || maintenancePool || display.counterType === "breaker_strength_penalty" || display.counterType === "software" || display.counterType === "murphy"
        ? `${amount} ${label}`
        : display.ariaLabel,
    shortLabel: `${amount} ${counterDisplayShortLabel(label)}`,
    testId,
    tooltip: counterDisplayTooltipText(display, locale),
  };
}

export function strengthCounterName(
  counter: unknown,
  locale: AppLocale | string,
  amount: number,
) {
  const keys = {
    puzzle: ["strengthCounterPuzzleOne", "strengthCounterPuzzle"],
    acid: ["strengthCounterAcidOne", "strengthCounterAcid"],
    leech: ["strengthCounterLeechOne", "strengthCounterLeech"],
  } as const;
  if (typeof counter !== "string" || !(counter in keys))
    throw Error("strength_counter_type_invalid");
  return actionPresentationText(
    locale,
    keys[counter as keyof typeof keys][amount === 1 ? 0 : 1],
  );
}

const cardCounterMessages: Partial<
  Record<
    CounterType | "trace_bit_counter_pool_asset",
    [label: ActionPresentationMessageKey, tooltip: ActionPresentationMessageKey]
  >
> = {
  term: ["badgeTerm", "tooltipTerm"],
  cam: ["badgeCam", "tooltipCam"],
  deus: ["badgeDeus", "tooltipDeus"],
  kludge: ["badgeKludge", "tooltipKludge"],
  drip: ["badgeDrip", "tooltipDrip"],
  quality: ["badgeQuality", "tooltipQuality"],
  ldl: ["badgeLdl", "tooltipLdl"],
  bug: ["badgeBug", "tooltipBug"],
  boon: ["badgeBoon", "tooltipBoon"],
  jar: ["badgeJar", "tooltipJar"],
  pdca: ["badgePdca", "tooltipPdca"],
  franchise: ["badgeFranchise", "tooltipFranchise"],
  rebuild: ["badgeRebuild", "tooltipRebuild"],
  trace_bit_counter_pool_asset: ["badgeTraceCredits", "tooltipTraceCredits"],
};

function counterMessages(display: CounterDisplay) {
  const key =
    display.id === "trace_bit_counter_pool_asset"
      ? display.id
      : display.counterType;
  return key && cardCounterMessages[key];
}

function centralRunCreditBankServer(display: CounterDisplay) {
  switch (display.id) {
    case "run-success-bank-hq": return "hq";
    case "run-success-bank-rd": return "rd";
    case "run-success-bank-archives": return "archives";
    default: return undefined;
  }
}

export function localizedCardCounterDisplay(
  display: CounterDisplay,
  locale: string,
): CounterDisplay {
  const bankServer = centralRunCreditBankServer(display);
  if (bankServer) return {
    ...display,
    label: localizedServerDisplayLabel(bankServer, normalizeActionPresentationLocale(locale)),
    ariaLabel: counterDisplayTooltipText(display, locale),
  };
  const messages = counterMessages(display);
  if (!messages) return display;
  return {
    ...display,
    label: actionPresentationText(locale, messages[0]),
    ariaLabel: counterDisplayTooltipText(display, locale),
  };
}

export function counterDisplayTooltipText(
  display: NonNullable<VisibleCard["counterDisplays"]>[number],
  locale: AppLocale | string = "de",
  effectiveSubroutineCount?: number,
): string {
  const amount = safeCounterDisplayAmount(display.amount);
  const bankServer = centralRunCreditBankServer(display);
  if (bankServer) return actionPresentationText(locale, "tooltipRunSuccessCreditBank", {
    amount, server: localizedServerDisplayLabel(bankServer, normalizeActionPresentationLocale(locale)),
  });
  const messages = counterMessages(display);
  if (messages) return actionPresentationText(locale, messages[1], { amount });
  const countLabel = `${amount} ${counterDisplayShortLabel(display.label)}`;
  if (display.creditPool?.reserved)
    return actionPresentationText(locale, "tooltipHostedCreditsReserved", {
      amount,
      credits: actionPresentationNoun(locale, "credit", amount),
    });
  if (
    display.creditPool?.uses?.length === 1 &&
    display.creditPool.uses[0] === "install_hardware"
  )
    return actionPresentationText(locale, "tooltipHardwareInstallCredits", {
      amount,
    });
  if (
    display.creditPool?.uses?.length === 1 &&
    display.creditPool.uses[0] === "install_decks"
  )
    return actionPresentationText(locale, "tooltipDeckInstallCredits", {
      amount,
    });
  if (
    display.creditPool?.uses?.length === 1 &&
    display.creditPool.uses[0] === "normal_maintenance"
  )
    return actionPresentationText(locale, "tooltipNormalMaintenanceCredits", {
      amount,
    });
  if (display.id === "ice_mark_modifier") {
    const effect = actionPresentationText(locale, "tooltipIceTransmutation", {
      amount,
      multiplier: amount + 1,
    });
    if (effectiveSubroutineCount === undefined) return effect;
    const total = actionPresentationText(locale, "tooltipSubroutineTotal", {
      total: effectiveSubroutineCount,
    });
    return `${effect} ${total}`;
  }
  if (display.counterType === "remap")
    return actionPresentationText(locale, "tooltipRemap", { amount });
  if (["puzzle", "acid", "leech"].includes(display.counterType ?? ""))
    return actionPresentationText(locale, "tooltipStrengthCounter", {
      amount,
      counter: strengthCounterName(display.counterType, locale, amount),
    });
  if (display.counterType === "strain")
    return actionPresentationText(locale, "tooltipIceStrain", { amount });
  if (display.counterType === "breaker_strength_penalty")
    return actionPresentationText(locale, "tooltipStrengthPenalty", { amount });
  if (display.id === "pattel")
    return actionPresentationText(locale, "tooltipPattel");
  if (
    display.counterType === "socket_archives" ||
    display.counterType === "socket_hq" ||
    display.counterType === "socket_rd"
  ) {
    const server = {
      socket_archives: "archives",
      socket_hq: "hq",
      socket_rd: "rd",
    } as const;
    return actionPresentationText(locale, "tooltipSocket", {
      amount,
      server: localizedServerDisplayLabel(
        server[display.counterType],
        normalizeActionPresentationLocale(locale),
      ),
      purgeAction: actionPresentationText(locale, "actionPurgeVirusCounters"),
    });
  }
  if (display.counterType === "thought")
    return actionPresentationText(locale, "tooltipThought", {
      amount,
      purgeAction: actionPresentationText(locale, "actionPurgeVirusCounters"),
    });
  if (normalizeActionPresentationLocale(locale) !== "de")
    return actionPresentationText(locale, "tooltipUnknownCounter", {
      countLabel,
    });
  switch (display.counterType) {
    case "cockroach":
      return amount >= 2
        ? `Cockroach: ${amount} Cockroach-Counter machen HQ-Discards zufällig. Diese Cockroach-Counter zählen als Virus-Counter, weil Cockroach ein Programm-Virus ist, und werden durch Virus-Purge entfernt.`
        : `Cockroach: Ab 2 Cockroach-Countern werden HQ-Discards zufällig. Diese Cockroach-Counter zählen als Virus-Counter, weil Cockroach ein Programm-Virus ist, und werden durch Virus-Purge entfernt.`;
    case "cascade":
      return amount >= 2
        ? `Cascade: Je 2 Cascade-Counter zwingen die Korp zu Beginn ihres Zugs, 1 offene Karte aus F&E ins Archiv zu legen. Aktuell sind das ${Math.floor(amount / 2)} ${Math.floor(amount / 2) === 1 ? "Karte" : "Karten"}. ${PURGEABLE_RUNNER_VIRUS_HELP}`
        : `Cascade: Ab 2 Cascade-Countern muss die Korp zu Beginn ihres Zugs 1 offene Karte aus F&E ins Archiv legen. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    case "doom":
      return `Armageddon: Bei jeder Korp-Installation wird pro Doom-Counter ein Würfel geworfen. Jede 6 trasht die installierte Karte und entfernt 1 Doom-Counter. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    case "crumble":
      return amount >= 2
        ? `Crumble: ${countLabel} erlauben dem Runner, Karten beim HQ-Zugriff kostenlos zu trashen, auch wenn sie normalerweise nicht trashbar sind. ${PURGEABLE_RUNNER_VIRUS_HELP}`
        : `Crumble: Ab 2 Crumble-Countern darf der Runner Karten beim HQ-Zugriff kostenlos trashen. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    case "garbage":
      return amount >= 2
        ? `Garbage In: ${countLabel} erlauben dem Runner, Karten beim F&E-Zugriff kostenlos zu trashen, auch wenn sie normalerweise nicht trashbar sind. Wenn das genutzt wird, verliert die Korp 2 Garbage-Counter. ${PURGEABLE_RUNNER_VIRUS_HELP}`
        : `Garbage In: Ab 2 Garbage-Countern darf der Runner Karten beim F&E-Zugriff kostenlos trashen. Wenn das genutzt wird, verliert die Korp 2 Garbage-Counter. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    case "highlighter": {
      const bonus = Math.max(0, amount - 1);
      return bonus > 0
        ? `Highlighter: ${countLabel} geben dem Runner ${bonus} zusätzliche ${bonus === 1 ? "F&E-Karte" : "F&E-Karten"} beim Zugriff auf F&E. ${PURGEABLE_RUNNER_VIRUS_HELP}`
        : `Highlighter: Jeder Highlighter-Counter nach dem ersten gibt dem Runner 1 zusätzlichen F&E-Zugriff. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    }
    case "scaldan":
      return `Scaldan: Zu Beginn jedes Korp-Zugs wird pro Scaldan-Counter gewürfelt. Bei 5 oder 6 erhält die Korp 1 Bad Publicity. Bei 7 Bad Publicity verliert die Korp. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    case "tax": {
      const loss = Math.floor(amount / 2);
      return loss > 0
        ? `Taxman: ${countLabel} lassen die Korp zu Beginn ihres Zugs ${loss} ${loss === 1 ? "Credit" : "Credits"} verlieren. ${PURGEABLE_RUNNER_VIRUS_HELP}`
        : `Taxman: Je 2 Tax-Counter verliert die Korp zu Beginn ihres Zugs 1 Credit. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    }
    case "vienna":
      return `Vienna 22: ${countLabel} geben dem Runner ${amount} zusätzliche ${amount === 1 ? "HQ-Karte" : "HQ-Karten"} beim Zugriff auf HQ. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    case "pipe":
      return `Viral Pipeline: Zu Beginn jedes Korp-Zugs muss die Korp pro Pipe-Counter 1 Aktion aussetzen. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
    case "spy":
      return "I Spy: Solange der Spy-Counter auf diesem Fort liegt, bleiben alle installierten Korp-Karten in oder auf diesem Fort für den Runner sichtbar. Die Korp kann 1 Aktion nehmen und 4 Credits zahlen, um 1 Spy-Counter zu entfernen.";
    case "trace_tag_counter":
      return `Data Raven: Zu Beginn jedes Runner-Zugs erhält der Runner pro Data-Raven-Counter 1 Tag. Der Runner kann 1 Aktion nehmen und 1 Credit zahlen, um 1 Data-Raven-Counter zu entfernen.`;
    case "partition":
      return "Jeder Partitionsmarker erhöht die Trashkosten dieser Karte um 1 Credit.";
    case "obsolescence":
      return "Gezielte Obsoleszenz: Je zwei Marker verringern die MU um 1. Für 1 Aktion und 4 Credits lässt sich ein Marker entfernen.";
    case "tangle":
      return "Verstrickung: Jeder Marker verursacht zu Beginn jedes Runs 3 Netzwerkschaden. Alle Marker verfallen am Zugende.";
    case "yank":
      return "Hirnriss: Jeder Marker verursacht zu Beginn jedes Runs 1 Hirnschaden. Alle Marker verfallen am Zugende.";
    case "link_reduction_counter":
      return `Doppelganger Antibody: Zu Beginn jedes Runner-Zugs verliert der Runner pro Doppelganger-Counter 1 Credit. Der Runner kann 1 Aktion nehmen und 4 Credits zahlen, um 1 Doppelganger-Counter zu entfernen.`;
    case "mark":
      if (display.id === "corporate_retreat_active")
        return "Corporate Retreat: Die Agenda-Fähigkeit ist noch aktiv. Die Korp kann für 1 Aktion 2 Credits nehmen. Sobald die Korp eine Karte installiert oder rezzt, erlischt die Fähigkeit und der Marker verschwindet.";
      if (display.id === "project_venice_actions_per_turn")
        return `Project Venice: ${amount} zusätzliche ${amount === 1 ? "Aktion" : "Aktionen"} pro Corp-Zug. Beim Scoren wurde der aktuelle Zug sofort angepasst; spätere Corp-Züge erhalten den Wert zu Zugbeginn.`;
      if (display.id === "project_zurich_credits_per_turn")
        return `Project Zurich: ${amount} ${amount === 1 ? "zusätzlicher Credit" : "zusätzliche Credits"} zu Beginn jedes Corp-Zugs. Der Wert stammt aus den Overadvance-Countern beim Scoren.`;
      return display.ariaLabel;
    case "bad_publicity":
      return `Bad Publicity: Jede Bad Publicity gibt dem Runner zu Beginn eines Runs 1 temporären Credit. Bei 7 Bad Publicity verliert die Korp.`;
    case "install_cost_modifier":
      return display.ariaLabel;
    default:
      if (display.id === "pox")
        return `Pox: Je 2 Pox-Counter in diesem Fort erhöhen die Korp-Installationskosten in oder auf diesem Fort um 1 Credit. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
      if (display.id === "skivviss")
        return `Skivviss: Jeder Skivviss-Counter lässt die Korp zu Beginn ihres Zugs 1 zusätzliche Karte ziehen. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
      if (display.counterType === "virus")
        return `Virus-Counter: Kartenabhängiger Virus-Counter. Die konkrete Wirkung steht auf der Karte oder im aktuellen Run-Kontext. ${PURGEABLE_RUNNER_VIRUS_HELP}`;
      return display.ariaLabel;
  }
}

export function counterDisplaysForRendering(
  card: Pick<VisibleCard, "counterDisplays">,
): NonNullable<VisibleCard["counterDisplays"]> {
  return (card.counterDisplays ?? []).filter(
    (display) =>
      display.displayKind !== "advancement" &&
      safeCounterDisplayAmount(display.amount) > 0,
  );
}

export function identityCounterChipsForDisplays(
  counterDisplays: VisibleCard["counterDisplays"],
  locale: AppLocale | string = "de",
): IdentityCounterChipView[] {
  return (counterDisplays ?? [])
    .filter(
      (display) =>
        display.displayKind !== "advancement" &&
        safeCounterDisplayAmount(display.amount) > 0,
    )
    .map((display) => {
      const tooltip = counterDisplayTooltipText(display, locale);
      return {
        key: display.id,
        amount: safeCounterDisplayAmount(display.amount),
        label: counterDisplayShortLabel(display.label),
        ariaLabel:
          display.counterType === "thought" ||
          normalizeActionPresentationLocale(locale) === "de"
            ? display.ariaLabel
            : tooltip,
        tooltip,
      };
    });
}

export function serverCounterChipsForDisplays(
  counterDisplays: VisibleCard["counterDisplays"],
  locale: AppLocale | string = "de",
): ServerCounterChipView[] {
  return (counterDisplays ?? [])
    .filter(
      (display) =>
        display.displayKind !== "advancement" &&
        safeCounterDisplayAmount(display.amount) > 0,
    )
    .map((display) => {
      const tooltip = counterDisplayTooltipText(display, locale);
      const isJar = display.counterType === "jar";
      return {
        key: display.id,
        amount: safeCounterDisplayAmount(display.amount),
        label: serverCounterChipLabel(
          isJar ? localizedCardCounterDisplay(display, locale) : display,
        ),
        ariaLabel:
          !isJar && normalizeActionPresentationLocale(locale) === "de"
            ? display.ariaLabel
            : tooltip,
        tooltip,
      };
    });
}

export function safeCounterDisplayAmount(amount: number): number {
  return Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
}

function counterDisplayShortLabel(label: string): string {
  return label.replace(/-Counter$/u, "").replace(/\s+Counter$/u, "");
}

function serverCounterChipLabel(
  display: NonNullable<VisibleCard["counterDisplays"]>[number],
): string {
  if (
    display.counterType === "socket_archives" ||
    display.counterType === "socket_hq" ||
    display.counterType === "socket_rd"
  ) {
    return "Socket";
  }
  return counterDisplayShortLabel(display.label)
    .replace(/\s+(Archiv(?:es?)?|HQ|R&D|F&E)$/u, "")
    .trim();
}

export function advancementCounterDisplay(
  card: Pick<VisibleCard, "known" | "advancementCounters">,
): AdvancementCounterDisplay | null {
  const amount = card.advancementCounters ?? 0;
  const safeAmount = Number.isFinite(amount)
    ? Math.max(0, Math.floor(amount))
    : 0;
  if (safeAmount <= 0) return null;
  const hiddenCard = card.known === false;
  const showCount = safeAmount >= 10;
  const visibleGemCount = showCount ? 1 : Math.min(safeAmount, 9);
  return {
    amount: safeAmount,
    ariaLabel: hiddenCard
      ? `${safeAmount} öffentliche Advancement-Counter`
      : `${safeAmount} ${safeAmount === 1 ? "Entwicklung" : "Entwicklungen"}`,
    visibleGemCount,
    overflowLabel: showCount ? String(safeAmount) : null,
  };
}

export function cardCreditCounterVisual(
  amount: number,
): CardCreditCounterVisual {
  const safeAmount = Math.max(0, Math.floor(amount));
  const showCount = safeAmount >= 10;
  const iconCount = showCount ? 1 : Math.min(9, safeAmount);
  const iconColumns = Math.max(1, Math.min(3, iconCount));
  return { safeAmount, showCount, iconCount, iconColumns };
}

export function counterDisplayUsesCreditBadge(
  display: NonNullable<VisibleCard["counterDisplays"]>[number],
): boolean {
  return (
    display.creditPool !== undefined ||
    (display.displayKind === "restricted_pool" && display.counterType === "bit")
  );
}

export function counterDisplayUsesRefreshingCreditBadge(
  display: NonNullable<VisibleCard["counterDisplays"]>[number],
): boolean {
  return (
    display.creditPool?.refresh !== undefined ||
    display.displayKind === "recurring_credit"
  );
}
