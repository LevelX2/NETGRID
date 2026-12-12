import { installedCardPlayCostLabel } from "./installed-card-play-cost-presentation";
import {
  normalAdvanceActionPresentation,
  normalAdvancePresentationActions,
} from "./normal-advance-actions";
import {
  optionBidAmount,
  optionPresentation,
  optionServer,
  visibleServerCards,
  type SelectionId,
} from "../lib/presented-player-view";
import type { AccessPresentationId } from "./access-reveal-ui";
import {
  readInstalledBreakerCounterSource,
  programInstallMemoryForSelection,
  RULES_FORMAT_PRESENTATION,
  isCardDefinitionId,
  isRemoteServerId,
  maintenanceWindowGermanCardTerms,
  type CardDefinitionId,
  type CounterDisplay,
  type CounterType,
  type MatchEventId,
  type PublicGameEvent,
  type Side,
  type VisibleCard,
  type VisibleServerCostModifierStatus,
  type VisibleServerStatus,
} from "@netgrid/shared";
import type {
  LegalAction,
  PlayerView,
  VisibleChoiceOption,
} from "../lib/presented-player-view";
import { actionHasAbility } from "./action-payload";
import {
  publicCardTitle,
  publicCardPresentation,
  requirePublicCardTitle,
  type PublicCardPresentationsById,
} from "./public-card-presentation";
import {
  actionPresentationNoun,
  actionPresentationText,
  normalizeActionPresentationLocale,
  type ActionPresentationMessageKey,
} from "../i18n/action-presentation";
import { localizedCardCapabilityActionLabel } from "../i18n/card-capability-action-translations";
import { virusHandActionPresentation } from "../i18n/virus-hand-action-presentation";
import { upgradeExchangeActionPresentation } from "../i18n/upgrade-exchange-action-presentation";
import type { AppLocale } from "../i18n/locale";
import { maintenancePaymentLabel } from "../i18n/maintenance-payment-presentation";
import { printedSubroutineModeNumber } from "../features/actions/printed-subroutine-mode-presentation";
export {
  DEFAULT_CUE_POSITION,
  clampCuePosition,
  cuePositionClassName,
  cuePositionStyle,
  normalizeCuePositionPreference,
  parseCuePositionPreference,
  serializeCuePositionPreference,
  type CuePositionPreference,
  type CuePositionPreset,
} from "../features/actions/cue-position";

export const ACTION_CUE_POSITION_STORAGE_KEY = "netgrid.actionCuePosition.v1";

export type ActionContext = {
  kind: "card" | "server";
  id: string;
  label: string;
};

export type InactiveCardZone = "heap" | "archives";

export function inactiveCardZoneBadgeLabel(zone: InactiveCardZone): string {
  return zone === "heap" ? "Ablage" : "Archiv";
}

export function inactiveCardZoneAriaSuffix(zone: InactiveCardZone): string {
  return zone === "heap" ? ", in der Ablage abgelegt" : ", im Archiv abgelegt";
}

export function inactiveCardZoneClassName(zone: InactiveCardZone): string {
  return zone === "heap" ? "inactiveZoneHeap" : "inactiveZoneArchives";
}

const BASE_ACTION_TYPES = new Set<LegalAction["type"]>([
  "mandatory_draw",
  "gain_credit",
  "draw_card",
  "start_run",
  "remove_tag",
  "purge_virus_counters",
  "purge_runner_virus_counters",
  "forgo_action",
  "end_turn",
]);
const DECISION_ACTION_TYPES = new Set<LegalAction["type"]>([
  "resolve_choice",
  "access_card",
  "trash_accessed_card",
  "decline_trash",
  "steal_agenda",
  "jack_out",
  "continue_run",
  "rez_ice",
  "rez_card",
  "decline_rez",
  "enter_maintenance",
  "decline_maintenance",
  "pump_breaker",
  "break_subroutine",
  "move_to_set_aside",
  "move_to_removed_from_game",
  "return_from_set_aside",
  "change_card_control",
  "stop_restricted_action_sequence",
]);

const ACTION_GROUP_LABELS: Record<LegalAction["type"], string> = {
  set_hosted_credit_reservation: "Credits",
  mandatory_draw: "Karten ziehen",
  gain_credit: "Credits",
  draw_card: "Karten ziehen",
  activated_card_ability: "Kartenfähigkeit",
  install_card: "Installieren",
  play_event: "Spielen",
  play_operation: "Spielen",
  advance_card: "Ausbauen",
  score_agenda: "Agenda/Server",
  start_run: "Run",
  jack_out: "Run",
  rez_ice: "Begegnung",
  rez_card: "Begegnung",
  decline_rez: "Begegnung",
  enter_maintenance: "Überlastung",
  decline_maintenance: "Überlastung",
  repair_card: "Wartung",
  pump_breaker: "Begegnung",
  break_subroutine: "Begegnung",
  continue_run: "Run",
  access_card: "Zugriff",
  steal_agenda: "Zugriff",
  trash_accessed_card: "Zugriff",
  trash_resource: "Tags/Ressourcen",
  decline_trash: "Zugriff",
  remove_tag: "Tags/Ressourcen",
  purge_virus_counters: "Virus-Counter",
  purge_runner_virus_counters: "Virus-Counter",
  forgo_action: "Zug",
  move_to_set_aside: "Spezialzonen",
  move_to_removed_from_game: "Spezialzonen",
  return_from_set_aside: "Spezialzonen",
  change_card_control: "Kontrolle",
  stop_restricted_action_sequence: "Installationssequenz",
  resolve_choice: "Entscheidung",
  trigger_ability: "Weitere Aktionen",
  end_turn: "Zug",
};

export const RUN_TIMELINE_STEPS = [
  { id: "target", label: "Ziel" },
  { id: "approach_ice", label: "Annäherung" },
  { id: "encounter_ice", label: "Begegnung" },
  { id: "break", label: "Brechen" },
  { id: "movement", label: "Bewegung" },
  { id: "access", label: "Zugriff" },
  { id: "complete", label: "Abschluss" },
] as const;

export type RunTimelineStepId = (typeof RUN_TIMELINE_STEPS)[number]["id"];

export type RunPhaseOpportunityKind =
  | "target"
  | "complete"
  | "choice"
  | "ice_rez"
  | "card_rez"
  | "breaker"
  | "ability"
  | "access"
  | "continue"
  | "jack_out"
  | "pass";

const RUN_PHASE_OPPORTUNITY_ORDER: readonly RunPhaseOpportunityKind[] = [
  "target",
  "complete",
  "choice",
  "ice_rez",
  "card_rez",
  "breaker",
  "ability",
  "access",
  "continue",
  "jack_out",
  "pass",
];

// Learning cues only. Availability always comes from the current LegalActions.
const RUN_STEP_OPPORTUNITIES: Record<
  RunTimelineStepId,
  readonly RunPhaseOpportunityKind[]
> = {
  target: ["target"],
  approach_ice: ["ice_rez", "card_rez", "ability", "pass"],
  encounter_ice: ["choice", "ability", "continue"],
  break: ["breaker", "ability", "continue"],
  movement: ["card_rez", "ability", "continue", "jack_out", "pass"],
  access: ["access", "choice", "ability"],
  complete: ["complete"],
};

export function runStepOpportunities(
  step: RunTimelineStepId,
  currentStep: RunTimelineStepId | null,
  actions: readonly Pick<LegalAction, "type">[],
): { kind: RunPhaseOpportunityKind; active: boolean }[] {
  const available =
    step === currentStep ? runPhaseOpportunityKinds(actions) : [];
  const kinds = new Set([...RUN_STEP_OPPORTUNITIES[step], ...available]);
  return RUN_PHASE_OPPORTUNITY_ORDER.filter((kind) => kinds.has(kind)).map(
    (kind) => ({ kind, active: available.includes(kind) }),
  );
}

export function runPhaseOpportunityKinds(
  actions: readonly Pick<LegalAction, "type">[],
): RunPhaseOpportunityKind[] {
  const available = new Set<RunPhaseOpportunityKind>();
  for (const action of actions) {
    switch (action.type) {
      case "start_run":
        available.add("target");
        break;
      case "resolve_choice":
        available.add("choice");
        break;
      case "rez_ice":
        available.add("ice_rez");
        break;
      case "rez_card":
        available.add("card_rez");
        break;
      case "pump_breaker":
      case "break_subroutine":
        available.add("breaker");
        break;
      case "activated_card_ability":
      case "trigger_ability":
        available.add("ability");
        break;
      case "access_card":
      case "steal_agenda":
      case "trash_accessed_card":
      case "decline_trash":
        available.add("access");
        break;
      case "continue_run":
        available.add("continue");
        break;
      case "jack_out":
        available.add("jack_out");
        break;
      case "decline_rez":
        available.add("pass");
        break;
    }
  }
  return RUN_PHASE_OPPORTUNITY_ORDER.filter((kind) => available.has(kind));
}

export type ActionSlotVisual = {
  index: number;
  state: "available" | "spent";
  bonus: boolean;
};

export type ActionSlotDisplay = {
  label: string;
  available: number;
  spent: number;
  capacity: number;
  baseCapacity: number;
  slots: ActionSlotVisual[];
};

export type AiPacingTriggerMode = "fast" | "paced" | "manual";

export type CostChipView = {
  kind: "action" | "credit" | "maintenance";
  amount: number;
  label: string;
};

export type ActionButtonTone = "default" | "danger" | "warning";

export type InteractionAmbienceKind =
  | "access"
  | "movement"
  | "damage"
  | "trace"
  | "pump"
  | "trash"
  | "agenda";

const INTERACTION_AMBIENCE_PRIORITY: InteractionAmbienceKind[] = [
  "trash",
  "trace",
  "pump",
  "damage",
  "access",
  "movement",
  "agenda",
];

export function interactionAmbienceClassName(
  ambience: InteractionAmbienceKind | null | undefined,
): string {
  return ambience ? `ambience-${ambience}` : "";
}

export function actionInteractionAmbience(
  action: LegalAction,
): InteractionAmbienceKind | null {
  const signalText = actionInteractionSignalText(action);
  if (
    action.type === "trash_accessed_card" ||
    action.type === "trash_resource" ||
    signalTextHasTrash(signalText)
  )
    return "trash";
  if (signalTextHasTrace(signalText)) return "trace";
  if (
    action.type === "pump_breaker" ||
    action.type === "break_subroutine" ||
    signalTextHasPump(signalText)
  )
    return "pump";
  if (
    action.type === "access_card" ||
    action.type === "steal_agenda" ||
    action.type === "decline_trash" ||
    action.timingPoint.startsWith("access.") ||
    signalTextHasAccess(signalText)
  )
    return "access";
  if (signalTextHasAgendaAbility(signalText)) return "agenda";
  return null;
}

export function actionCueInteractionAmbience(input: {
  actionType: string;
  title: string;
  cardType?: string | null;
  visibility: string;
}): InteractionAmbienceKind | null {
  if (input.visibility === "redacted") return null;
  const signalText = normalizeInteractionSignalText(
    `${input.actionType} ${input.title}`,
  );
  if (
    input.actionType === "trash_accessed_card" ||
    input.actionType === "trash_resource" ||
    signalTextHasTrash(signalText)
  )
    return "trash";
  if (signalTextHasTrace(signalText)) return "trace";
  if (
    input.actionType === "pump_breaker" ||
    input.actionType === "break_subroutine" ||
    signalTextHasPump(signalText)
  )
    return "pump";
  if (
    input.actionType === "access_card" ||
    input.actionType === "steal_agenda" ||
    input.actionType === "decline_trash" ||
    signalTextHasAccess(signalText)
  )
    return "access";
  if (signalTextHasMovement(signalText)) return "movement";
  if (input.cardType === "agenda" || signalTextHasAgendaAbility(signalText))
    return "agenda";
  return null;
}

export function actionsInteractionAmbience(
  actions: LegalAction[],
): InteractionAmbienceKind | null {
  return highestPriorityInteractionAmbience(
    actions.map((action) => actionInteractionAmbience(action)),
  );
}

export function choiceInteractionAmbience(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  action?: LegalAction,
): InteractionAmbienceKind | null {
  const signalText = choiceInteractionSignalText(choice);
  const choiceAmbience = signalTextHasTrash(signalText)
    ? "trash"
    : signalTextHasTrace(signalText)
      ? "trace"
      : signalTextHasPump(signalText)
        ? "pump"
        : signalTextHasAccess(signalText)
          ? "access"
          : signalTextHasAgendaAbility(signalText)
            ? "agenda"
            : null;
  return highestPriorityInteractionAmbience([
    choiceAmbience,
    action ? actionInteractionAmbience(action) : null,
  ]);
}

export function runWindowInteractionAmbience(
  view: PlayerView,
  actions: LegalAction[],
  currentStep: RunTimelineStepId | null,
): InteractionAmbienceKind | null {
  const choiceAction =
    view.pendingChoice &&
    actions.find((action) => action.type === "resolve_choice");
  const choiceAmbience = view.pendingChoice
    ? choiceInteractionAmbience(view.pendingChoice, choiceAction)
    : null;
  const actionAmbience = actionsInteractionAmbience(actions);
  const phaseAmbience =
    currentStep === "movement"
      ? "movement"
      : currentStep === "access"
        ? "access"
        : null;
  return highestPriorityInteractionAmbience([
    choiceAmbience,
    actionAmbience,
    phaseAmbience,
  ]);
}

function highestPriorityInteractionAmbience(
  candidates: Array<InteractionAmbienceKind | null | undefined>,
): InteractionAmbienceKind | null {
  for (const ambience of INTERACTION_AMBIENCE_PRIORITY) {
    if (candidates.includes(ambience)) return ambience;
  }
  return null;
}

function actionInteractionSignalText(action: LegalAction): string {
  const payload = action.payload ?? {};
  const payloadSignals = Object.entries(payload)
    .map(([key, value]) => {
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      )
        return `${key}:${value}`;
      return key;
    })
    .join(" ");
  return normalizeInteractionSignalText(
    `${action.type} ${action.source} ${action.timingPoint} ${payloadSignals}`,
  );
}

function choiceInteractionSignalText(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): string {
  return normalizeInteractionSignalText(
    [
      choice.kind,
      choice.source,
      choice.presentationKey ?? "",
      ...choice.options.flatMap((option) => [
        option.id,
        typeof option.value === "string" ? option.value : "",
      ]),
    ].join(" "),
  );
}

function normalizeInteractionSignalText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function signalTextHasTrash(value: string): boolean {
  return /\btrash|trashen|getrasht|delete|destroy|zerstoer/.test(value);
}

function signalTextHasTrace(value: string): boolean {
  return /\btrace\b|trace_|_trace|link bidding|link_bid|linkgebot|verfolg/.test(
    value,
  );
}

function signalTextHasPump(value: string): boolean {
  return /\bpump|pumpen|breaker|eisbrecher|\bstarke\b|\bstrength\b/.test(value);
}

function signalTextHasAccess(value: string): boolean {
  return /\baccess\b|access_|_access|zugriff|steal|agenda stehlen/.test(value);
}

function signalTextHasMovement(value: string): boolean {
  return /\bice passiert\b|\beis passiert\b|\bpassed ice\b|\bpass ice\b|\bweiterlaufen\b/.test(
    value,
  );
}

function signalTextHasAgendaAbility(value: string): boolean {
  return /agendaability|agenda_ability|scored_agenda|scored-agenda|gescort.*agenda/.test(
    value,
  );
}

export type CardCreditCounterVisual = {
  safeAmount: number;
  showCount: boolean;
  iconCount: number;
  iconColumns: number;
};

export type CardCounterBadgeView = {
  amount: number;
  label: string;
  ariaLabel: string;
  shortLabel: string;
  testId: string;
  tooltip: string;
};

export type IdentityCounterChipView = {
  key: string;
  amount: number;
  label: string;
  ariaLabel: string;
  tooltip: string;
};

export type ServerCounterChipView = {
  key: string;
  amount: number;
  label: string;
  ariaLabel: string;
  tooltip: string;
};

export type ServerStatusChipView = {
  key: string;
  label: string;
  ariaLabel: string;
  tooltip: string;
  tone:
    | "blocking"
    | "cost_increase"
    | "cost_reduction"
    | "payment_restriction"
    | "rez_support";
};

export type RunnerProgramInstallTrashChoiceInfo = {
  title: string;
  question: string;
  effectHint: string;
  submitLabel: string;
  canSubmit: boolean;
  requiredMemoryToFree: number;
  selectedMemoryFreed: number;
};

export type FieldCardChoiceInfo = {
  title: string;
  prompt: string;
  counterLabel: string;
  canSubmit: boolean;
  canClear: boolean;
  submitLabel: string;
  clearLabel: string;
};

export type IceModifierBadgeView = {
  key: string;
  sourceDefinitionId?: NonNullable<VisibleCard["definitionId"]>;
  shortLabel: string;
  ariaLabel: string;
  tooltip: string;
  testId: string;
  icon?: "subroutine" | "none";
  tone?: "subtype";
};

export type AdvancementCounterDisplay = {
  amount: number;
  ariaLabel: string;
  visibleGemCount: number;
  overflowLabel: string | null;
};

const TESSERACT_FORT_CONSTRUCTION_ID = 582;
const PURGEABLE_RUNNER_VIRUS_HELP =
  "Purgefähig: Die Korp kann alle Runner-Virus-Counter entfernen; danach muss sie ihre nächsten 3 Aktionen aussetzen.";

export function iceModifierBadgesForServer(
  server: PlayerView["servers"][number],
  locale: AppLocale | string = "de",
): IceModifierBadgeView[] {
  if (!serverHasRezzedTesseractFortConstruction(server)) return [];
  return [
    {
      key: "tesseract-additional-subroutine",
      sourceDefinitionId: TESSERACT_FORT_CONSTRUCTION_ID,
      shortLabel: "+Sub",
      ariaLabel: actionPresentationText(locale, "tooltipTesseractAria"),
      tooltip: actionPresentationText(locale, "tooltipTesseract"),
      testId: "tesseract-ice-subroutine-badge",
    },
  ];
}

function serverHasRezzedTesseractFortConstruction(
  server: PlayerView["servers"][number],
): boolean {
  return (
    server.id === "archives"
      ? (server.archivesInstalledRoot ?? [])
      : server.root
  ).some(
    (card) =>
      card.known &&
      card.rezzed === true &&
      card.definitionId === TESSERACT_FORT_CONSTRUCTION_ID,
  );
}

export function variableIceSubtypeBadgeForCard(
  card: Pick<
    VisibleCard,
    | "instanceId"
    | "known"
    | "title"
    | "type"
    | "subtypes"
    | "rezzed"
    | "alternateIceSubtypeActive"
  > & { printedSubtypes?: readonly string[] },
  locale: AppLocale | string = "de",
): IceModifierBadgeView | null {
  if (
    !card.known ||
    card.type !== "ice" ||
    card.rezzed !== true ||
    card.alternateIceSubtypeActive !== true ||
    !card.printedSubtypes ||
    !card.subtypes
  ) {
    return null;
  }
  const printedSubtypes = stableSubtypeList(card.printedSubtypes);
  const currentSubtypes = stableSubtypeList(card.subtypes);
  if (
    printedSubtypes.length === 0 ||
    currentSubtypes.length === 0 ||
    printedSubtypes.join(",") === currentSubtypes.join(",")
  ) {
    return null;
  }
  const currentLabel = currentSubtypes.map(formatSubtypeLabel).join(" / ");
  const printedLabel = printedSubtypes.map(formatSubtypeLabel).join(" / ");
  return {
    key: `variable-subtype-${card.instanceId}-${currentSubtypes.join("-")}`,
    shortLabel: currentLabel,
    ariaLabel: actionPresentationText(locale, "tooltipVariableSubtypeAria", {
      card: card.title ?? "ICE",
      current: currentLabel,
    }),
    tooltip: actionPresentationText(locale, "tooltipVariableSubtype", {
      card:
        card.title ??
        (normalizeActionPresentationLocale(locale) === "fr"
          ? "Cette glace"
          : normalizeActionPresentationLocale(locale) === "en"
            ? "This ICE"
            : "Dieses ICE"),
      current: currentLabel,
      printed: printedLabel,
    }),
    testId: "variable-ice-subtype-badge",
    icon: "none",
    tone: "subtype",
  };
}

function stableSubtypeList(subtypes: readonly string[]): string[] {
  return [
    ...new Set(subtypes.map((subtype) => normalizeSubtypeLabel(subtype))),
  ].sort();
}

function normalizeSubtypeLabel(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function formatSubtypeLabel(subtype: string): string {
  switch (normalizeSubtypeLabel(subtype)) {
    case "code_gate":
      return "Code Gate";
    case "wall":
      return "Wall";
    case "sentry":
      return "Sentry";
    default:
      return subtype
        .replace(/[_-]+/g, " ")
        .split(" ")
        .filter(Boolean)
        .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
        .join(" ");
  }
}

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
  const label = maintenancePool
    ? actionPresentationText(locale, "counterNormalMaintenanceCredits")
    : display.counterType === "breaker_strength_penalty"
      ? actionPresentationText(locale, "counterStrengthPenalty")
      : display.label;
  return {
    amount,
    label: `${amount} ${label}`,
    ariaLabel:
      maintenancePool || display.counterType === "breaker_strength_penalty"
        ? `${amount} ${label}`
        : display.ariaLabel,
    shortLabel: `${amount} ${counterDisplayShortLabel(label)}`,
    testId,
    tooltip: counterDisplayTooltipText(display, locale),
  };
}

function strengthCounterName(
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
    CounterType,
    [label: ActionPresentationMessageKey, tooltip: ActionPresentationMessageKey]
  >
> = {
  term: ["badgeTerm", "tooltipTerm"],
  kludge: ["badgeKludge", "tooltipKludge"],
  drip: ["badgeDrip", "tooltipDrip"],
  boon: ["badgeBoon", "tooltipBoon"],
  pdca: ["badgePdca", "tooltipPdca"],
  rebuild: ["badgeRebuild", "tooltipRebuild"],
};

export function localizedCardCounterDisplay(
  display: CounterDisplay,
  locale: string,
): CounterDisplay {
  const messages =
    display.counterType && cardCounterMessages[display.counterType];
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
  const messages =
    display.counterType && cardCounterMessages[display.counterType];
  if (messages) return actionPresentationText(locale, messages[1], { amount });
  const countLabel = `${amount} ${counterDisplayShortLabel(display.label)}`;
  if (display.creditPool?.reserved)
    return actionPresentationText(locale, "tooltipHostedCreditsReserved", {
      amount,
      credits: actionPresentationNoun(locale, "credit", amount),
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

export function isConcealedRunnerResourceCard(
  card: Pick<
    VisibleCard,
    "concealed" | "hiddenRunnerResource" | "type" | "subtypes"
  >,
): boolean {
  if (card.concealed !== true) return false;
  if (card.hiddenRunnerResource === true) return true;
  return (
    card.type === "resource" &&
    (card.subtypes ?? []).includes("hidden_runner_resource")
  );
}

export function selectedSubtypeDetailLabel(
  card: Pick<VisibleCard, "selectedSubtypeLabel">,
): string | null {
  if (!card.selectedSubtypeLabel) return null;
  return `Gewählter Typ: ${card.selectedSubtypeLabel}`;
}

export function selectedTargetDetailLabel(
  card: Pick<
    VisibleCard,
    | "selectedTargetLabel"
    | "selectedTargetServerLabel"
    | "selectedTargetIcePosition"
  >,
): string | null {
  const target = selectedTargetDisplayLabel(card);
  return target ? `Ziel-ICE: ${target}` : null;
}

export function selectedTargetDisplayLabel(
  card: Pick<
    VisibleCard,
    | "selectedTargetLabel"
    | "selectedTargetServerLabel"
    | "selectedTargetIcePosition"
  >,
): string | null {
  const values = [
    card.selectedTargetServerLabel,
    card.selectedTargetIcePosition !== undefined
      ? `ICE ${card.selectedTargetIcePosition}`
      : undefined,
    card.selectedTargetLabel,
  ].filter((value): value is string => Boolean(value));
  return values.length > 0 ? values.join(" – ") : null;
}

export function hostedOnDetailLabel(
  card: Pick<VisibleCard, "hostedOnLabel">,
): string | null {
  if (!card.hostedOnLabel) return null;
  return `Gehostet auf: ${card.hostedOnLabel}`;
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
      return {
        key: display.id,
        amount: safeCounterDisplayAmount(display.amount),
        label: serverCounterChipLabel(display),
        ariaLabel:
          normalizeActionPresentationLocale(locale) === "de"
            ? display.ariaLabel
            : tooltip,
        tooltip,
      };
    });
}

type CostModifierGroup = [
  VisibleServerCostModifierStatus,
  ...VisibleServerCostModifierStatus[],
];
type ServerStatusPresentation =
  | VisibleServerStatus
  | Pick<
      VisibleServerCostModifierStatus,
      "kind" | "operation" | "amount" | "sourceTitle"
    >;

function combinedServerCostModifier(
  modifiers: CostModifierGroup,
): ServerStatusPresentation {
  let amount = 0;
  const sourceCounts = new Map<string, number>();
  for (const modifier of modifiers) {
    amount += modifier.amount;
    const title = modifier.sourceTitle;
    sourceCounts.set(title, (sourceCounts.get(title) ?? 0) + 1);
  }
  const sources = Array.from(sourceCounts, ([title, count]) =>
    count === 1 ? title : `${count}× ${title}`,
  );
  return {
    kind: "cost_modifier",
    operation: modifiers[0].operation,
    amount,
    sourceTitle: sources.join(" + "),
  };
}

export function serverStatusChips(
  statuses: VisibleServerStatus[] | undefined,
  locale: AppLocale | string = "de",
): ServerStatusChipView[] {
  const groups = new Map<
    string,
    | Exclude<VisibleServerStatus, VisibleServerCostModifierStatus>
    | CostModifierGroup
  >();
  for (const status of statuses ?? []) {
    if (status.kind !== "cost_modifier") {
      groups.set(status.id, status);
      continue;
    }
    const key = `server_status:${status.targetServerId}:${status.costKind}:${status.operation}`;
    const group = groups.get(key);
    if (Array.isArray(group)) group.push(status);
    else groups.set(key, [status]);
  }
  return Array.from(groups, ([key, group]) => {
    const status = Array.isArray(group)
      ? combinedServerCostModifier(group)
      : group;
    const tooltip = serverStatusTooltip(status, locale);
    return {
      key,
      label: serverStatusLabel(status, locale),
      ariaLabel: tooltip,
      tooltip,
      tone: serverStatusTone(status),
    };
  });
}

export function serverStatusTooltip(
  status: ServerStatusPresentation,
  locale: AppLocale | string = "de",
): string {
  switch (status.kind) {
    case "run_prohibited":
      switch (status.reason) {
        case "access_prohibition_until_turn_end":
          return actionPresentationText(
            locale,
            "statusRunProhibitedUntilTurnEnd",
            { source: status.sourceTitle },
          );
        case "required_corp_activity_during_latest_corp_turn_missing":
          return actionPresentationText(locale, "statusRunProhibited", {
            source: status.sourceTitle,
          });
      }
    case "cost_modifier":
      return actionPresentationText(
        locale,
        status.operation === "increase"
          ? "statusCostIncrease"
          : "statusCostReduction",
        {
          source: status.sourceTitle,
          amount: status.amount,
          credits: actionPresentationNoun(locale, "credit", status.amount),
        },
      );
    case "run_payment_restriction":
      return actionPresentationText(locale, "statusPaymentRestriction", {
        source: status.sourceTitle,
      });
    case "during_run_ice_rez_support":
      return actionPresentationText(locale, "statusRezSupport", {
        source: status.sourceTitle,
      });
  }
  return assertNeverServerStatus(status);
}

function serverStatusLabel(
  status: ServerStatusPresentation,
  locale: AppLocale | string = "de",
): string {
  switch (status.kind) {
    case "run_prohibited":
      return actionPresentationText(locale, "statusLabelRunProhibited");
    case "cost_modifier":
      return `ICE-Install ${status.operation === "increase" ? "+" : "−"}${status.amount}`;
    case "run_payment_restriction":
      return actionPresentationText(locale, "statusLabelStealthBlocked");
    case "during_run_ice_rez_support":
      return "ICE-Rez ½";
  }
  return assertNeverServerStatus(status);
}

function serverStatusTone(
  status: ServerStatusPresentation,
): ServerStatusChipView["tone"] {
  switch (status.kind) {
    case "run_prohibited":
      return "blocking";
    case "cost_modifier":
      return status.operation === "increase"
        ? "cost_increase"
        : "cost_reduction";
    case "run_payment_restriction":
      return "payment_restriction";
    case "during_run_ice_rez_support":
      return "rez_support";
  }
  return assertNeverServerStatus(status);
}

function assertNeverServerStatus(status: never): never {
  throw new Error(`Unsupported server status: ${JSON.stringify(status)}`);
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

export function splitLegalActions(actions: LegalAction[]): {
  primaryActions: LegalAction[];
  contextualActions: LegalAction[];
} {
  const primaryActions: LegalAction[] = [];
  const contextualActions: LegalAction[] = [];
  const conversions: LegalAction[] = [];
  for (const action of normalAdvancePresentationActions(actions)) {
    if (isContextualLegalAction(action)) {
      if (!hasSelectableActionContext(action)) {
        warnContextlessLegalAction(action);
        primaryActions.push(action);
      } else {
        contextualActions.push(action);
        // Keep the Rig shortcut and offer the same conversion alongside the basic actions.
        if (
          action.side === "runner" &&
          action.timingPoint === "runner_action.main" &&
          action.type === "activated_card_ability" &&
          action.payload?.cardImplementationAbilityKey ===
            "convert_socket_set_to_pipe_counter"
        )
          conversions.push(action);
      }
    } else {
      primaryActions.push(action);
    }
  }
  if (conversions.length) {
    const end = primaryActions.findIndex((action) => action.type === "end_turn");
    primaryActions.splice(
      end < 0 ? primaryActions.length : end,
      0,
      ...conversions,
    );
  }
  return { primaryActions, contextualActions };
}

export function shouldShowEmptyLegalActionMessage(input: {
  primaryActionCount: number;
  hasSelectedContext: boolean;
  cardContextActive: boolean;
  hasHiddenContextActions: boolean;
}): boolean {
  return (
    input.primaryActionCount === 0 &&
    !input.hasSelectedContext &&
    !input.cardContextActive &&
    !input.hasHiddenContextActions
  );
}

function hasSelectableActionContext(action: LegalAction): boolean {
  return (
    cardRefsForAction(action).length > 0 ||
    serverRefsForAction(action).length > 0
  );
}

function warnContextlessLegalAction(action: LegalAction): void {
  if (process.env.NODE_ENV === "production") return;
  console.warn(
    "NETGRID legal action was classified as contextual without a selectable context; keeping it visible as a primary action.",
    {
      actionId: action.actionId,
      type: action.type,
      source: action.source,
      timingPoint: action.timingPoint,
      label: action.label,
    },
  );
}

export function automaticEndTurnAction(
  view: PlayerView,
  actions: LegalAction[],
  side: Side,
  options: {
    accessRevealVisible?: boolean;
    exposeReviewVisible?: boolean;
    damageImpactVisible?: boolean;
    confirmationVisible?: boolean;
    actionCueVisible?: boolean;
  } = {},
): LegalAction | undefined {
  if (
    view.run ||
    options.accessRevealVisible ||
    options.exposeReviewVisible ||
    options.damageImpactVisible ||
    options.confirmationVisible ||
    options.actionCueVisible
  )
    return undefined;
  if (view.winner || view.pendingChoice || view.activeSide !== side)
    return undefined;
  const ownActions = actions.filter((action) => action.side === side);
  const endTurn = ownActions.find((action) => action.type === "end_turn");
  if (!endTurn) return undefined;
  return ownActions.every((action) => action.type === "end_turn")
    ? endTurn
    : undefined;
}

export function automaticCorpMandatoryDrawAction(
  view: PlayerView,
  actions: LegalAction[],
  side: Side,
): LegalAction | undefined {
  if (
    side !== "corp" ||
    view.winner ||
    view.pendingChoice ||
    view.activeSide !== "corp"
  )
    return undefined;
  const ownActions = actions.filter((action) => action.side === side);
  const mandatoryDraw = ownActions.find(
    (action) => action.type === "mandatory_draw",
  );
  if (!mandatoryDraw) return undefined;
  return ownActions.every((action) => action.type === "mandatory_draw")
    ? mandatoryDraw
    : undefined;
}

export function isCorpEncounterPassAction(action: LegalAction): boolean {
  return (
    action.side === "corp" &&
    action.type === "continue_run" &&
    action.source === "game_rule" &&
    action.timingPoint === "run.encounter_ice"
  );
}

export function isAutomaticCorpRunPassAction(action: LegalAction): boolean {
  return (
    action.side === "corp" &&
    action.type === "decline_rez" &&
    action.source === "game_rule" &&
    action.timingPoint.startsWith("run.") &&
    action.costs.length === 0 &&
    action.targetRequirements.length === 0 &&
    (action.choiceRequirements?.length ?? 0) === 0
  );
}

export function automaticCorpRunPassAction(
  view: PlayerView,
  actions: LegalAction[],
  side: Side,
): LegalAction | undefined {
  if (side !== "corp" || !view.run || view.winner || view.pendingChoice)
    return undefined;
  const passActions = actions.filter(isAutomaticCorpRunPassAction);
  return passActions.length === 1 ? passActions[0] : undefined;
}

export function isContextualLegalAction(action: LegalAction): boolean {
  if (action.payload?.runnerCostPenaltySupportContinuation === true)
    return false;
  if (action.type === "start_run" && action.payload?.bonusRunNoClick === true)
    return false;
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationAbilityTiming ===
      "runner_cost_penalty_support"
  )
    return false;
  if (action.type === "start_run" && serverRefsForAction(action).length > 0)
    return true;
  if (
    (action.type === "rez_ice" || action.type === "rez_card") &&
    cardRefsForAction(action).length > 0 &&
    !action.timingPoint.startsWith("run.")
  )
    return true;
  if (
    action.type === "activated_card_ability" &&
    cardRefsForAction(action).length > 0
  )
    return true;
  if (isRunnerStatusCounterRemovalAction(action)) return false;
  if (
    action.type === "gain_credit" &&
    cardRefsForAction(action).length > 0 &&
    action.source !== "basic_action" &&
    action.source !== "game_rule"
  )
    return true;
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    cardRefsForAction(action).length > 0
  )
    return true;
  if (isApproachIceExposeAction(action)) return false;
  if (isRemoveSpyCounterAction(action)) return false;
  if (isSuccessfulRunExtraRunDeclineAction(action)) return false;
  if (action.type === "trigger_ability" && cardRefsForAction(action).length > 0)
    return true;
  if (isPriorityAction(action)) return false;
  return cardRefsForAction(action).length > 0 || objectBoundAction(action);
}

export function actionMatchesContext(
  action: LegalAction,
  context: ActionContext,
): boolean {
  if (context.kind === "card")
    return cardRefsForAction(action).includes(context.id);
  return serverRefsForAction(action).includes(context.id);
}

export function opponentRunnerRigCardActions(
  card: VisibleCard,
  contextualActions: LegalAction[],
): LegalAction[] {
  const matchingActions = contextualActions.filter((action) =>
    actionMatchesContext(action, {
      kind: "card",
      id: card.instanceId,
      label: card.title ?? "Karte",
    }),
  );
  if (card.known) return matchingActions;
  return matchingActions.filter(
    (action) =>
      action.type === "trash_resource" &&
      action.payload?.hiddenRunnerResource === true &&
      action.payload?.hiddenResourceSlotId === card.instanceId &&
      action.payload?.cardId === card.instanceId,
  );
}

export function actionContextStillVisible(
  context: ActionContext,
  view: PlayerView,
): boolean {
  if (context.kind === "server")
    return view.servers.some((server) => server.id === context.id);
  return visibleActionCards(view).some(
    (card) =>
      card.instanceId === context.id &&
      (card.known || isConcealedRunnerResourceCard(card)),
  );
}

export function actionGroupLabel(
  type: LegalAction["type"],
  locale: AppLocale = "de",
): string {
  if (locale === "de") return ACTION_GROUP_LABELS[type] ?? "Weitere Aktionen";
  if (type === "mandatory_draw" || type === "draw_card")
    return actionPresentationText(locale, "groupCards");
  if (type === "gain_credit" || type === "set_hosted_credit_reservation")
    return actionPresentationText(locale, "groupCredits");
  if (type === "activated_card_ability")
    return actionPresentationText(locale, "groupCardAbility");
  if (
    type === "enter_maintenance" ||
    type === "decline_maintenance" ||
    type === "repair_card"
  )
    return actionPresentationText(locale, "groupMaintenance");
  if (type === "install_card")
    return actionPresentationText(locale, "groupInstall");
  if (type === "play_event" || type === "play_operation")
    return actionPresentationText(locale, "groupPlay");
  if (type === "advance_card")
    return actionPresentationText(locale, "groupAdvance");
  if (type === "score_agenda")
    return actionPresentationText(locale, "groupAgendaServer");
  if (type === "start_run" || type === "continue_run" || type === "jack_out")
    return actionPresentationText(locale, "groupRun");
  if (
    type === "rez_ice" ||
    type === "rez_card" ||
    type === "decline_rez" ||
    type === "pump_breaker" ||
    type === "break_subroutine"
  )
    return actionPresentationText(locale, "groupEncounter");
  if (
    type === "access_card" ||
    type === "steal_agenda" ||
    type === "trash_accessed_card" ||
    type === "decline_trash"
  )
    return actionPresentationText(locale, "groupAccess");
  if (type === "trash_resource" || type === "remove_tag")
    return actionPresentationText(locale, "groupTagsResources");
  if (type === "purge_virus_counters" || type === "purge_runner_virus_counters")
    return actionPresentationText(locale, "groupVirusCounters");
  if (type === "forgo_action" || type === "end_turn")
    return actionPresentationText(locale, "groupTurn");
  if (
    type === "move_to_set_aside" ||
    type === "move_to_removed_from_game" ||
    type === "return_from_set_aside"
  )
    return actionPresentationText(locale, "groupSpecialZones");
  if (type === "change_card_control")
    return actionPresentationText(locale, "groupControl");
  if (type === "stop_restricted_action_sequence")
    return actionPresentationText(locale, "groupInstallSequence");
  if (type === "resolve_choice")
    return actionPresentationText(locale, "groupDecision");
  return actionPresentationText(locale, "groupOther");
}

export function cardActionModePresentation(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
) {
  return (
    upgradeExchangeActionPresentation(
      action,
      cardPresentationsById,
      locale,
      (server) => localizedServerDisplayLabel(server, locale),
    ) ??
    normalAdvanceActionPresentation(action, cardPresentationsById, locale) ??
    virusHandActionPresentation(
      action,
      cardPresentationsById,
      locale,
      (server) => localizedServerDisplayLabel(server, locale),
    )
  );
}

function iceReservePreparationActionLabel(
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | undefined {
  if (action.payload?.corpIceReserveAction !== "prepare") return;
  const id = action.payload.targetDefinitionId;
  const title = publicCardTitle(
    typeof id === "number" ? id : undefined,
    cardPresentationsById,
    locale,
  );
  if (!title) throw Error("ice_reserve_prepare_target_missing");
  return actionPresentationText(locale, "actionPrepareIceReserve", {
    card: title,
  });
}

export function actionButtonLabel(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
  actionCard?: VisibleCard,
): string {
  if (action.payload?.runnerAbility === "boost_icebreaker_for_run")
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
    );
  const reserve = iceReservePreparationActionLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (reserve) return reserve;
  if (isCorpEncounterPassAction(action))
    return actionPresentationText(locale, "actionCorpEncounterPass");
  if (
    action.type === "install_card" &&
    action.payload?.placement === "ice" &&
    typeof action.payload.iceInstallIndex === "number"
  ) {
    const label = serverInstallActionLabel(action, locale);
    if (!label) throw Error("ice_install_position_target_missing");
    return label;
  }
  const mode = cardActionModePresentation(
    action,
    cardPresentationsById,
    locale,
  );
  if (mode) return mode.label;
  const postPassLabel = postPassActionButtonLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (postPassLabel) return postPassLabel;
  if (
    action.type === "enter_maintenance" ||
    action.type === "decline_maintenance" ||
    action.type === "repair_card" ||
    action.type === "set_hosted_credit_reservation"
  )
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
    );
  const capabilityLabel = localizedCardCapabilityActionLabel(action, locale);
  if (capabilityLabel)
    return capabilityActionRunTargetLabel(action, capabilityLabel, locale);
  if (action.type === "play_event" && action.payload?.runnerEventRun === true)
    return capabilityActionRunTargetLabel(
      action,
      localizedActionButtonLabel(
        action,
        locale,
        cardPresentationsById,
        actionCard,
      ),
      locale,
    );
  if (locale !== "de")
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
    );
  switch (action.type) {
    case "mandatory_draw":
      return "Pflichtkarte ziehen";
    case "gain_credit":
      return action.source === "basic_action"
        ? "Credit nehmen"
        : normalizeVisibleTerms(action.label);
    case "draw_card":
      return "Karte ziehen";
    case "install_card":
      return (
        (action.payload?.rootReplacement
          ? serverInstallActionLabel(action, locale)
          : null) ?? normalizeVisibleTerms(action.label)
      );
    case "activated_card_ability":
      return normalizeVisibleTerms(action.label || "Kartenfähigkeit nutzen");
    case "jack_out":
      return "Run abbrechen (Jack-out)";
    case "decline_rez":
      return normalizeVisibleTerms(action.label || "Nicht rezzen");
    case "continue_run":
      return normalizeVisibleTerms(action.label || "Run fortsetzen");
    case "access_card":
      return "Zugriff auf Karte";
    case "decline_trash":
      return "Zugriff abschließen";
    case "steal_agenda":
      return stealAgendaActionButtonLabel(action);
    case "advance_card":
      return "Installation ausbauen";
    case "end_turn":
      return "Zug beenden";
    case "stop_restricted_action_sequence":
      return normalizeVisibleTerms(
        action.label || "Installationssequenz beenden",
      );
    case "resolve_choice":
      return normalizeVisibleTerms(action.label || "Entscheidung bestätigen");
    case "pump_breaker":
      return pumpBreakerActionLabel(action);
    case "break_subroutine":
      return breakSubroutineActionLabel(action);
    case "trigger_ability":
      return triggerAbilityActionLabel(action, false, cardPresentationsById);
    default:
      return normalizeVisibleTerms(action.label);
  }
}

function capabilityActionRunTargetLabel(
  action: LegalAction,
  label: string,
  locale: AppLocale,
): string {
  if (action.type !== "play_event" || action.payload?.runnerEventRun !== true)
    return label;
  const serverId = serverTargetIdForAction(action);
  if (!serverId) throw new Error("card_action_run_target_missing");
  return `${label} (${localizedServerDisplayLabel(serverId, locale)})`;
}

function postPassActionButtonLabel(
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const payload = action.payload;
  if (action.type !== "continue_run" || !payload) return null;
  if (payload.strengthCounterTransfer === true) {
    const target = localizedActionDefinitionTitle(
      payload.targetDefinitionId,
      cardPresentationsById,
    );
    if (!target) throw Error("strength_counter_transfer_label_target_missing");
    const keys = {
      target: "actionStrengthCounterTarget",
      accept: "actionStrengthCounterAccept",
      pay: "actionStrengthCounterPay",
      forgo: "actionStrengthCounterForgo",
    } as const;
    const decision = payload.decision;
    if (typeof decision !== "string" || !(decision in keys))
      throw Error("strength_counter_transfer_label_decision_invalid");
    return actionPresentationText(locale, keys[decision as keyof typeof keys], {
      target,
      amount: postPassActionAmount(payload.strengthCounterAmount),
      price: postPassActionAmount(payload.paymentAmount),
      counter: strengthCounterName(
        payload.strengthCounterType,
        locale,
        postPassActionAmount(payload.strengthCounterAmount),
      ),
    });
  }
  const returnsIce =
    payload.corpPostPassIceAbility === "return_passed_ice_to_hq";
  const paysPassTax =
    payload.fortRunWindowAbility ===
    "runner_pay_or_end_run_after_passing_ice_on_this_fort";
  const cancelsStrength =
    payload.postPassFutureStrengthAbility ===
    "cancel_future_ice_strength_bonus";
  if (!returnsIce && !paysPassTax && !cancelsStrength) return null;
  if (paysPassTax) {
    if (payload.decision === "end_run") {
      return actionPresentationText(locale, "actionPostPassEndRun");
    }
    if (payload.decision !== "pay") {
      throw new Error("run_post_pass_label_invalid: invalid pass-tax decision");
    }
    const count = postPassActionAmount(payload.paymentAmount);
    return actionPresentationText(locale, "actionPostPassPayTax", {
      count,
      credits: actionPresentationNoun(locale, "credit", count),
    });
  }
  const card = localizedActionDefinitionTitle(
    payload.sourceDefinitionId,
    cardPresentationsById,
  );
  if (!card) {
    throw new Error("run_post_pass_label_invalid: missing public source title");
  }
  if (cancelsStrength) {
    const amount = postPassActionAmount(payload.strengthBonusAmount);
    if (payload.decision === "continue") {
      return actionPresentationText(locale, "actionPostPassAllowStrength", {
        card,
        amount,
      });
    }
    if (payload.decision !== "pay") {
      throw new Error("run_post_pass_label_invalid: invalid strength decision");
    }
    const count = postPassActionAmount(payload.paymentAmount);
    return actionPresentationText(locale, "actionPostPassPreventStrength", {
      card,
      amount,
      count,
      credits: actionPresentationNoun(locale, "credit", count),
    });
  }
  if (payload.decision === "decline") {
    return actionPresentationText(locale, "actionPostPassKeepIce", { card });
  }
  if (
    payload.decision === "return_to_hq" &&
    payload.gainCredits === undefined
  ) {
    return actionPresentationText(locale, "actionPostPassReturnIce", { card });
  }
  if (payload.decision !== "pay" && payload.decision !== "return_to_hq") {
    throw new Error("run_post_pass_label_invalid: invalid ICE-return decision");
  }
  const count = postPassActionAmount(
    payload.decision === "pay" ? payload.paymentAmount : payload.gainCredits,
  );
  if (payload.decision === "return_to_hq" && count === 0) {
    return actionPresentationText(locale, "actionPostPassReturnIce", { card });
  }
  return actionPresentationText(
    locale,
    payload.decision === "pay"
      ? "actionPostPassPayCredits"
      : "actionPostPassReturnIceGain",
    { card, count, credits: actionPresentationNoun(locale, "credit", count) },
  );
}

function postPassActionAmount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("run_post_pass_label_invalid: invalid amount");
  }
  return value;
}

function localizedActionButtonLabel(
  action: LegalAction,
  locale: AppLocale,
  cardPresentationsById?: PublicCardPresentationsById,
  actionCard?: VisibleCard,
  cardContext = false,
): string {
  if (
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "boost_icebreaker_for_run"
  ) {
    const target = localizedActionDefinitionTitle(
      action.payload.targetCardDefinitionId,
      cardPresentationsById,
    );
    const mode = action.payload.strengthBoostMode;
    const encounter =
      action.payload.strengthBoostDuration === "current_encounter";
    const amount = Number(
      mode === "die"
        ? action.payload.strengthBoostDieAmount
        : action.payload.strengthBoostAmount,
    );
    const threshold = Number(action.payload.strengthBoostDieThreshold);
    if (
      !target ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      !["safe", "die"].includes(String(mode)) ||
      !["current_encounter", "current_run"].includes(
        String(action.payload.strengthBoostDuration),
      ) ||
      (mode === "die" &&
        (!Number.isSafeInteger(threshold) || threshold < 1 || threshold > 6))
    )
      throw Error("strength_support_action_presentation_invalid");
    return actionPresentationText(
      locale,
      mode === "die"
        ? encounter
          ? "actionRollCardStrengthForEncounter"
          : "actionRollCardStrengthForRun"
        : encounter
          ? "actionBoostCardStrengthForEncounter"
          : "actionBoostCardStrengthForRun",
      { target, amount, threshold },
    );
  }
  const title =
    (action.type === "repair_card" &&
    actionCard?.known &&
    actionCard.instanceId === action.source
      ? (publicCardTitle(
          actionCard.definitionId,
          cardPresentationsById,
          locale,
        ) ?? actionCard.title)
      : null) ??
    visibleRezCardTitle(action, actionCard, cardPresentationsById) ??
    localizedActionCardTitle(action, cardPresentationsById);
  const named = (
    key:
      | "actionUseNamedCardAbility"
      | "actionInstallCard"
      | "actionPlayCard"
      | "actionAdvanceNamedCard"
      | "actionScoreCard"
      | "actionRezCard"
      | "actionOverloadCard"
      | "actionMaintainCard"
      | "actionReserveNamedHostedCredits"
      | "actionReleaseNamedHostedCredits"
      | "actionTrashCard"
      | "actionStealCard",
    fallbackKey:
      | "actionUseCardAbility"
      | "actionInstall"
      | "actionPlay"
      | "actionAdvance"
      | "actionScore"
      | "actionRez"
      | "actionEnterMaintenance"
      | "actionRepairCard"
      | "actionReserveHostedCredits"
      | "actionReleaseHostedCredits"
      | "actionTrash"
      | "actionSteal"
      | "actionStealAgenda",
  ): string =>
    title && !cardContext
      ? actionPresentationText(locale, key, { card: title })
      : actionPresentationText(locale, fallbackKey);
  switch (action.type) {
    case "set_hosted_credit_reservation":
      return action.payload?.reserveHostedCredits === true
        ? named("actionReserveNamedHostedCredits", "actionReserveHostedCredits")
        : named(
            "actionReleaseNamedHostedCredits",
            "actionReleaseHostedCredits",
          );
    case "mandatory_draw":
      return actionPresentationText(locale, "actionMandatoryDraw");
    case "gain_credit": {
      if (action.source === "basic_action")
        return actionPresentationText(locale, "actionGainCredit");
      const amount = localizedActionCreditAmount(action);
      return amount !== null
        ? actionPresentationText(locale, "actionTakeCredits", {
            count: amount,
            credits: actionPresentationNoun(locale, "credit", amount),
          })
        : named("actionUseNamedCardAbility", "actionUseCardAbility");
    }
    case "draw_card":
      return actionPresentationText(locale, "actionDrawCard");
    case "activated_card_ability":
    case "trigger_ability":
      return named("actionUseNamedCardAbility", "actionUseCardAbility");
    case "install_card":
      return (
        serverInstallActionLabel(action, locale) ??
        named("actionInstallCard", "actionInstall")
      );
    case "play_event":
    case "play_operation":
      return named("actionPlayCard", "actionPlay");
    case "advance_card":
      return named("actionAdvanceNamedCard", "actionAdvance");
    case "score_agenda":
      return named("actionScoreCard", "actionScore");
    case "start_run": {
      const serverId = serverTargetIdForAction(action);
      return serverId
        ? actionPresentationText(locale, "actionRunOn", {
            server: localizedServerDisplayLabel(serverId, locale),
          })
        : actionPresentationText(locale, "groupRun");
    }
    case "jack_out":
      return actionPresentationText(locale, "actionJackOut");
    case "rez_ice":
    case "rez_card":
      return named("actionRezCard", "actionRez");
    case "decline_rez":
      return actionPresentationText(locale, "actionDeclineRez");
    case "enter_maintenance":
      return named("actionOverloadCard", "actionEnterMaintenance");
    case "decline_maintenance":
      return actionPresentationText(locale, "actionDeclineMaintenance");
    case "repair_card": {
      const payment = maintenancePaymentLabel(
        action,
        cardPresentationsById,
        locale,
      );
      const base = named("actionMaintainCard", "actionRepairCard");
      return payment ? `${base} (${payment})` : base;
    }
    case "continue_run":
      return actionPresentationText(locale, "actionContinueRun");
    case "access_card":
      return actionPresentationText(locale, "actionAccessCard");
    case "decline_trash":
      return actionPresentationText(locale, "actionFinishAccess");
    case "steal_agenda":
      return named("actionStealCard", "actionStealAgenda");
    case "trash_accessed_card":
    case "trash_resource":
      return named("actionTrashCard", "actionTrash");
    case "pump_breaker":
      return actionPresentationText(locale, "actionStrengthIncrease", {
        amount: signedPumpStrengthAmount(action),
      });
    case "break_subroutine": {
      const indexes = selectedSubroutineIndexes(action);
      if (indexes.length > 1)
        return actionPresentationText(
          locale,
          "actionBreakNumberedSubroutines",
          {
            numbers: indexes.map((index) => index + 1).join(", "),
          },
        );
      const count = Number(action.payload?.breakSubroutineCount ?? 1);
      const subroutineIndex = indexes[0];
      return subroutineIndex !== undefined &&
        Number.isInteger(subroutineIndex) &&
        subroutineIndex >= 0
        ? actionPresentationText(locale, "actionBreakSubroutine", {
            number: subroutineIndex + 1,
          })
        : count > 1
          ? actionPresentationText(locale, "actionBreakSubroutines", { count })
          : actionPresentationText(locale, "actionBreakSubroutine", {
              number: 1,
            });
    }
    case "remove_tag":
      return actionPresentationText(locale, "actionRemoveTag");
    case "purge_virus_counters":
    case "purge_runner_virus_counters":
      return actionPresentationText(locale, "actionPurgeVirusCounters");
    case "forgo_action":
      return actionPresentationText(locale, "actionForgoAction");
    case "end_turn":
      return actionPresentationText(locale, "actionEndTurn");
    case "move_to_set_aside":
      return actionPresentationText(locale, "actionMoveToSetAside");
    case "move_to_removed_from_game":
      return actionPresentationText(locale, "actionMoveToRemoved");
    case "return_from_set_aside":
      return actionPresentationText(locale, "actionReturnFromSetAside");
    case "change_card_control":
      return actionPresentationText(locale, "actionChangeControl");
    case "stop_restricted_action_sequence":
      return actionPresentationText(locale, "actionStopInstallSequence");
    case "resolve_choice":
      return actionPresentationText(locale, "actionConfirmDecision");
    default:
      return actionPresentationText(locale, "actionGeneric");
  }
}

function localizedActionDefinitionTitle(
  definitionId: unknown,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  return isCardDefinitionId(definitionId)
    ? (publicCardTitle(definitionId, cardPresentationsById) ?? null)
    : null;
}

function localizedActionCardTitle(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  for (const key of [
    "cardTitle",
    "sourceCardTitle",
    "targetCardTitle",
    "agendaTitle",
  ] as const) {
    const value = action.payload?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  for (const key of [
    "cardDefinitionId",
    "sourceCardDefinitionId",
    "targetCardDefinitionId",
    "agendaDefinitionId",
  ] as const) {
    const definitionId = action.payload?.[key];
    if (!isCardDefinitionId(definitionId)) continue;
    const title = publicCardTitle(definitionId, cardPresentationsById);
    if (title) return title;
  }
  return null;
}

function localizedActionCreditAmount(action: LegalAction): number | null {
  for (const value of [
    action.payload?.gainCreditsAmount,
    action.payload?.gainedCredits,
    action.payload?.takeCreditsAmount,
  ]) {
    const amount = Number(value);
    if (Number.isFinite(amount) && amount > 0) return amount;
  }
  return null;
}

function rezCardForAction(
  view: PlayerView,
  action: LegalAction,
): VisibleCard | undefined {
  if (action.type !== "rez_card" && action.type !== "rez_ice") return undefined;
  return visibleActionCards(view).find(
    (card) => card.instanceId === action.payload?.cardId,
  );
}

function visibleRezCardTitle(
  action: LegalAction,
  card?: VisibleCard,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  if (
    (action.type !== "rez_card" && action.type !== "rez_ice") ||
    !card?.known ||
    card.instanceId !== action.payload?.cardId
  )
    return null;
  return (
    publicCardTitle(card.definitionId, cardPresentationsById) ??
    card.title ??
    null
  );
}

function postPassCounterActionLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.payload?.runnerUtilityAbility !==
    "add_counters_to_fully_broken_passed_ice"
  )
    return null;
  const amount = action.payload.addedCounterAmount;
  const target = installedIceActionTargetDetail(
    view,
    action,
    presentations,
    locale,
    "",
  );
  if (
    !target ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("card_action_post_pass_counter_binding_missing");
  return `${actionPresentationText(locale, "actionAddIceStrain", { amount })} (${target})`;
}

function iceCounterRepairActionLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const kind = action.payload?.cardImplementationEffectKind;
  if (
    kind !== "remove_all_counters_from_own_same_fort_ice" &&
    kind !== "remove_all_counters_from_own_ice"
  )
    return null;
  const ids = [
    action.payload?.targetCardId,
    action.payload?.iceCounterSecondTargetId,
  ].filter((id) => id !== undefined);
  const targets = ids.map((id) =>
    installedIceActionTargetDetail(
      view,
      { ...action, payload: { ...action.payload, targetCardId: id } },
      presentations,
      locale,
      "",
    ),
  );
  if (targets.length < 1 || targets.some((target) => !target))
    throw new Error("card_action_ice_counter_targets_missing");
  return `${actionPresentationText(locale, "actionRepairIce")} (${targets.join("; ")})`;
}

function installedIcebreakerActionLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (action.type !== "pump_breaker" && action.type !== "break_subroutine")
    return null;
  const iceId = action.payload?.iceId;
  if (typeof iceId !== "string")
    throw new Error("card_action_breaker_target_missing");
  const target = installedIceActionTargetDetail(
    view,
    { ...action, payload: { ...action.payload, targetCardId: iceId } },
    presentations,
    locale,
    "",
  );
  // Temporary encounters have their own run location, not an installed ICE slot.
  if (!target) return null;
  const indexes = selectedSubroutineIndexes(action);
  if (
    action.type === "break_subroutine" &&
    (indexes.length === 0 || new Set(indexes).size !== indexes.length)
  )
    throw new Error("card_action_break_targets_missing");
  const label =
    action.type === "pump_breaker"
      ? actionPresentationText(locale, "actionStrengthIncrease", {
          amount: signedPumpStrengthAmount(action),
        })
      : indexes.length === 1
        ? actionPresentationText(locale, "actionBreakSubroutine", {
            number: indexes[0]! + 1,
          })
        : actionPresentationText(locale, "actionBreakNumberedSubroutines", {
            numbers: indexes.map((index) => index + 1).join(", "),
          });
  const overload = action.costs.some(
    (cost) => cost.maintenanceSourceCardId === action.source,
  );
  const prefix = overload
    ? actionPresentationText(locale, "actionEnterMaintenance") + ": "
    : action.costs.some((cost) => cost.trashInstalledCardId === action.source)
      ? actionPresentationText(locale, "actionTrashSource") + ": "
      : "";
  return `${prefix}${label} (${target})`;
}

function installedCardSacrificeActionLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const id = action.payload?.sacrificeCardId;
  if (id === undefined) return null;
  const amount = action.payload?.scoreConversionAdvancementAmount;
  if (
    typeof id !== "string" ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !action.costs.some((c) => c.trashInstalledCardId === id)
  )
    throw Error("card_action_installed_sacrifice_binding_invalid");
  let target = installedIceActionTargetDetail(
    view,
    action,
    presentations,
    locale,
    "",
  );
  if (!target) {
    const fort = view.servers.find((s) =>
      s.root.some((c) => c.instanceId === id),
    );
    const index = fort?.root.findIndex((c) => c.instanceId === id);
    if (!fort || index === undefined || index < 0 || !fort.root[index]!.known)
      throw Error("card_action_installed_sacrifice_target_missing");
    const card = fort.root[index]!;
    const title =
      id === action.source
        ? actionPresentationText(locale, "actionThisCard")
        : (publicCardTitle(card.definitionId, presentations, locale) ??
          card.title);
    if (!title) throw Error("card_action_installed_sacrifice_title_missing");
    target = `${localizedServerDisplayLabel(fort.id, locale)} · ${index + 1} · ${title}`;
  }
  return actionPresentationText(locale, "actionTrashForAdvancement", {
    target,
    amount,
  });
}

export type InstallMenuLabel = "mode" | "heading" | "payment" | "full";

export function boardCardActionLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
  installLabel: InstallMenuLabel = "full",
): string {
  if (hasInstallPayment(action))
    return installPaymentLabels(view, action, cardPresentationsById, locale)[
      installLabel
    ];
  const reserve = iceReservePreparationActionLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (reserve) return reserve;
  const playCost = installedCardPlayCostLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (playCost) return capabilityActionRunTargetLabel(action, playCost, locale);
  const sacrifice = installedCardSacrificeActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (sacrifice) return sacrifice;
  const postPassCounters = postPassCounterActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (postPassCounters) return postPassCounters;
  const breaker = installedIcebreakerActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (breaker) return breaker;
  const repair = iceCounterRepairActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (repair) return repair;
  if (
    action.type === "play_operation" &&
    action.payload?.cardImplementationEffectKind === "repair_maintained_cards"
  ) {
    const ids = [
      action.payload.targetCardId,
      action.payload.maintenanceRepairSecondTargetId,
    ].filter((id) => id !== undefined);
    if (ids.length < 1 || ids.some((id) => typeof id !== "string"))
      throw new Error("card_action_maintenance_targets_missing");
    const targets = ids.map((id) => {
      const targetAction = {
        ...action,
        payload: { ...action.payload, targetCardId: id },
      };
      const ice = installedIceActionTargetDetail(
        view,
        targetAction,
        cardPresentationsById,
        locale,
        "",
      );
      if (ice) return ice;
      const fort = view.servers.find((s) =>
        s.root.some((c) => c.instanceId === id),
      );
      const index = fort?.root.findIndex((c) => c.instanceId === id);
      if (!fort || index === undefined || index < 0)
        throw new Error("card_action_maintenance_target_missing");
      const card = fort.root[index]!;
      if (!card.known)
        throw new Error("card_action_maintenance_target_not_owned");
      const title =
        publicCardTitle(card.definitionId, cardPresentationsById, locale) ??
        card.title;
      if (!title)
        throw new Error("card_action_maintenance_target_title_missing");
      return `${localizedServerDisplayLabel(fort.id, locale)} · ${index + 1} · ${title}`;
    });
    return `${actionPresentationText(locale, "actionRepairCard")} (${targets.join("; ")})`;
  }
  const mode = cardActionModePresentation(
    action,
    cardPresentationsById,
    locale,
  );
  if (mode) return mode.label;
  const archivesTarget = archivesRootInstallActionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (archivesTarget)
    return `${actionButtonLabel(action, cardPresentationsById, locale)} (${archivesTarget})`;
  const operationRezLabel = operationIceRezActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (operationRezLabel) return operationRezLabel;
  if (action.type === "rez_card" || action.type === "rez_ice")
    return viewRezActionLabel(view, action, cardPresentationsById, locale);
  if (
    isRunnerProgramInstallContextAction(action) &&
    action.payload?.hostOnCardId
  )
    return runnerProgramInstallContextLabel(
      action,
      locale,
      installHostLabel(view, action, cardPresentationsById, locale),
    );
  const label = contextualCardActionLabel(
    action,
    cardPresentationsById,
    locale,
    rezCardForAction(view, action),
  );
  const target =
    sparePartMemoryTargetDetail(view, action, cardPresentationsById, locale) ??
    traceSuccessResourceTargetDetail(
      view,
      action,
      cardPresentationsById,
      locale,
    ) ??
    programSwapActionTargetDetail(
      view,
      action,
      cardPresentationsById,
      locale,
    ) ??
    installedIceActionTargetDetail(
      view,
      action,
      cardPresentationsById,
      locale,
      label,
    );
  return target ? `${label} (${target})` : label;
}

function traceSuccessResourceTargetDetail(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.type !== "play_operation" ||
    action.payload?.traceSuccessTargetCardId === undefined
  )
    return null;
  const ref = action.payload.traceSuccessTargetCardId;
  if (typeof ref !== "string")
    throw Error("card_action_trace_target_ref_invalid");
  const rig = runnerRigForView(view);
  const card = rig.find((candidate) => candidate.instanceId === ref);
  if (!card) throw Error("card_action_trace_target_missing");
  if (!card.known) {
    if (
      action.payload.hiddenRunnerResource !== true ||
      action.payload.hiddenResourceSlotId !== ref
    )
      throw Error("card_action_trace_hidden_slot_missing");
    const hidden = rig.filter(isConcealedRunnerResourceCard);
    const position = hidden.findIndex(
      (candidate) => candidate.instanceId === ref,
    );
    if (position < 0)
      throw Error("card_action_trace_hidden_slot_position_missing");
    return actionPresentationText(locale, "actionHiddenResourceTarget", {
      number: position + 1,
    });
  }
  const title =
    publicCardTitle(card.definitionId, cardPresentationsById, locale) ??
    card.title;
  if (!title) throw Error("card_action_trace_target_title_missing");
  const marker = runnerRigCardInstanceMarker(rig, ref);
  return marker ? `${title} ${marker}` : title;
}

function archivesRootInstallActionTargetDetail(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.payload?.cardImplementationEffectKind !==
    "install_corp_root_from_faceup_archives"
  )
    return null;
  const index = view.own.heapOrArchives.findIndex(
    (card) => card.instanceId === action.payload?.targetCardId,
  );
  const target = view.own.heapOrArchives[index];
  const serverId = action.payload.serverId;
  if (
    !target?.known ||
    !target.faceup ||
    !target.title ||
    (target.type !== "asset" && target.type !== "upgrade") ||
    typeof serverId !== "string"
  )
    throw new Error("card_action_archives_install_target_missing");
  if (
    serverId !== "new_remote" &&
    !view.servers.some((server) => server.id === serverId)
  )
    throw new Error("card_action_archives_install_server_missing");
  const title =
    publicCardTitle(target.definitionId, presentations, locale) ?? target.title;
  const repeated =
    view.own.heapOrArchives.filter(
      (card) => card.known && card.definitionId === target.definitionId,
    ).length > 1;
  const location = repeated
    ? ` · ${localizedServerDisplayLabel("archives", locale)} ${index + 1}`
    : "";
  return `${title}${location} → ${localizedServerDisplayLabel(serverId, locale)}`;
}

function sparePartMemoryTargetDetail(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const trade =
    action.payload?.cardImplementationEffectKind ===
    "prepare_next_turn_reserve_trade";
  if (
    !trade &&
    action.payload?.cardImplementationEffectKind !==
      "reserve_heap_card_for_memory"
  )
    return null;
  const cards =
    trade && action.payload?.reserveTradeFromZone === "grip"
      ? view.own.gripOrHq
      : view.own.heapOrArchives;
  const target = cards.find(
    (c) => c.instanceId === action.payload?.targetCardId,
  );
  if (!target?.known)
    throw Error("spare_part_memory_presentation_target_missing");
  const title =
    publicCardTitle(target.definitionId, presentations, locale) ?? target.title;
  if (!title) throw Error("spare_part_memory_presentation_title_missing");
  const copies = cards.filter((c) => c.definitionId === target.definitionId);
  const targetLabel =
    copies.length > 1 ? `${title} · ${cards.indexOf(target) + 1}` : title;
  if (trade && action.payload?.secondTargetCardId !== undefined) {
    const material = view.own.gripOrHq.find(
      (c) => c.instanceId === action.payload?.secondTargetCardId,
    );
    if (!material?.known)
      throw Error("reserve_trade_material_presentation_missing");
    const name =
      publicCardTitle(material.definitionId, presentations, locale) ??
      material.title;
    if (!name) throw Error("reserve_trade_material_title_missing");
    const duplicates =
      view.own.gripOrHq.filter((c) => c.definitionId === material.definitionId)
        .length > 1;
    return `${targetLabel} · ${actionPresentationText(locale, "actionTrashReserveMaterial", { card: duplicates ? `${name} · ${view.own.gripOrHq.indexOf(material) + 1}` : name })}`;
  }
  return targetLabel;
}

function programSwapActionTargetDetail(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.payload?.cardImplementationEffectKind !==
    "return_installed_program_then_install_grip_program"
  )
    return null;
  const cards = visibleActionCards(view);
  const targetTitle = (id: unknown): string => {
    const card =
      typeof id === "string"
        ? cards.find((entry) => entry.instanceId === id)
        : undefined;
    if (!card?.known)
      throw new Error("card_action_program_swap_target_missing");
    const title =
      publicCardTitle(card.definitionId, cardPresentationsById, locale) ??
      card.title;
    if (!title)
      throw new Error("card_action_program_swap_target_title_missing");
    return title;
  };
  const targets = `${targetTitle(action.payload.targetCardId)} → ${targetTitle(action.payload.secondTargetCardId)}`;
  const routes: string[] = [];
  if (typeof action.payload.hostOnCardId === "string")
    routes.push(
      actionPresentationText(locale, "actionInstallIn", {
        target: targetTitle(action.payload.hostOnCardId),
      }),
    );
  if (action.payload.runnerProgramTrashBeforeInstall === true)
    routes.push(
      actionPresentationText(locale, "actionInstallWithProgramTrash"),
    );
  return [targets, ...routes].join(" · ");
}

function isOperationIceRezAction(action: LegalAction): boolean {
  return (
    action.type === "play_operation" &&
    action.payload?.cardImplementationEffectKind ===
      "rez_installed_ice_with_credit_reduction"
  );
}

function operationIceRezActionLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (!isOperationIceRezAction(action)) return null;
  const label = viewRezActionLabel(view, action, cardPresentationsById, locale);
  const target = installedIceActionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
    label,
  );
  if (!target) throw new Error("card_action_operation_rez_target_missing");
  return `${label}: ${target}`;
}

function installedIceTargetPresentation(
  serverId: string,
  iceIndex: number,
  title: string | null | undefined,
  locale: AppLocale,
): string {
  return [
    `${localizedServerDisplayLabel(serverId, locale)} ICE ${iceIndex + 1}`,
    title,
  ]
    .filter(Boolean)
    .join(" · ");
}

function installedIceActionTargetDetail(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  label: string,
): string | null {
  const installTarget =
    action.type === "install_card" &&
    action.payload?.selectedCardId !== undefined;
  let targetCardId =
    action.type === "break_subroutine"
      ? action.payload?.iceId
      : action.payload?.targetCardId;
  if (installTarget) {
    const serverId = action.payload?.selectedTargetServerId;
    const position = action.payload?.selectedTargetIcePosition;
    const server = view.servers.find((s) => s.id === serverId);
    if (
      !server ||
      typeof position !== "number" ||
      !Number.isInteger(position) ||
      position < 1 ||
      !server.ice[position - 1]
    )
      throw Error("card_action_install_ice_position_missing");
    targetCardId = server.ice[position - 1]!.instanceId;
  }
  if (
    targetCardId === undefined &&
    action.payload?.targetIceIndex !== undefined
  ) {
    const server = view.servers.find(
      (s) => s.id === action.payload?.targetServerId,
    );
    const index = action.payload.targetIceIndex;
    if (
      !server ||
      typeof index !== "number" ||
      !Number.isSafeInteger(index) ||
      index < 0 ||
      !server.ice[index]
    )
      throw Error("card_action_bound_ice_position_missing");
    targetCardId = server.ice[index]!.instanceId;
  }
  if (typeof targetCardId !== "string") return null;
  for (const server of view.servers) {
    const iceIndex = server.ice.findIndex(
      (ice) => ice.instanceId === targetCardId,
    );
    if (iceIndex < 0) continue;
    const ice = server.ice[iceIndex]!;
    const title = ice.known
      ? (publicCardTitle(ice.definitionId, cardPresentationsById, locale) ??
        ice.title)
      : undefined;
    if (ice.known && !title)
      throw new Error("card_action_ice_target_title_missing");
    const hasRezVariant =
      action.payload?.variableRezKind !== undefined ||
      action.payload?.iceRezDerezDonorIceId !== undefined ||
      action.payload?.iceRezDerezSourceCardId !== undefined ||
      action.payload?.discountedRezSourceCardId !== undefined;
    const target =
      title && hasRezVariant && !isOperationIceRezAction(action)
        ? viewRezActionLabel(view, action, cardPresentationsById, locale, title)
        : title && !label.includes(title)
          ? title
          : null;
    const subroutineIndex = action.payload?.subroutineIndex;
    const subroutine =
      typeof subroutineIndex === "number" &&
      Number.isInteger(subroutineIndex) &&
      subroutineIndex >= 0
        ? actionPresentationText(locale, "targetSubroutine", {
            number: subroutineIndex + 1,
          })
        : null;
    return [
      installedIceTargetPresentation(server.id, iceIndex, target, locale),
      subroutine,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return null;
}

export function contextualCardActionLabel(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
  actionCard?: VisibleCard,
): string {
  const reserve = iceReservePreparationActionLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (reserve) return reserve;
  if (action.payload?.runnerAbility === "boost_icebreaker_for_run")
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
      true,
    );
  if (action.payload?.strengthCounterTransfer === true) {
    const label = postPassActionButtonLabel(
      action,
      cardPresentationsById,
      locale,
    );
    if (!label) throw Error("strength_counter_transfer_context_label_missing");
    return label;
  }
  const mode = cardActionModePresentation(
    action,
    cardPresentationsById,
    locale,
  );
  if (mode) return mode.label;
  if (action.type === "play_event" && action.payload?.runnerEventRun === true) {
    const serverId = serverTargetIdForAction(action);
    if (!serverId) throw new Error("card_action_run_target_missing");
    return actionPresentationText(locale, "actionRunOn", {
      server: localizedServerDisplayLabel(serverId, locale),
    });
  }
  if (isRunnerProgramInstallContextAction(action))
    return runnerProgramInstallContextLabel(action, locale);
  if (action.type === "rez_card" || action.type === "rez_ice")
    return rezActionLabel(action, locale);
  if (
    action.type === "enter_maintenance" ||
    action.type === "decline_maintenance" ||
    action.type === "repair_card" ||
    action.type === "set_hosted_credit_reservation"
  )
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
      true,
    );
  const capabilityLabel = localizedCardCapabilityActionLabel(action, locale);
  if (capabilityLabel)
    return capabilityActionRunTargetLabel(
      action,
      stripActionSourcePrefix(capabilityLabel, locale),
      locale,
    );
  if (action.type === "play_event" && action.payload?.runnerEventRun === true) {
    const serverId = serverTargetIdForAction(action);
    if (!serverId) throw new Error("card_action_run_target_missing");
    return actionPresentationText(locale, "actionRunOn", {
      server: localizedServerDisplayLabel(serverId, locale),
    });
  }
  if (locale !== "de")
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
      true,
    );
  switch (action.type) {
    case "gain_credit":
      return (
        scoredAgendaAbilityContextLabel(action) ??
        installedCardAbilityContextLabel(action) ??
        cardContextFallbackLabel(action)
      );
    case "activated_card_ability":
      return cardContextFallbackLabel(action);
    case "install_card":
      return installContextLabel(action);
    case "play_event":
      return playEventContextLabel(action);
    case "start_run":
      return cardContextFallbackLabel(action);
    case "play_operation":
      return "Spielen";
    case "advance_card":
      return "Ausbauen";
    case "score_agenda":
      return scoreAgendaContextLabel(action);
    case "pump_breaker":
      return stripTrailingActionSourceParenthetical(
        pumpBreakerActionLabel(action),
      );
    case "break_subroutine":
      return stripTrailingActionSourceParenthetical(
        breakSubroutineActionLabel(action),
      );
    case "trash_accessed_card":
    case "trash_resource":
      return "Trashen";
    case "steal_agenda":
      return stealCostPaymentLabel(action.payload) ?? "Stehlen";
    case "trigger_ability":
      return triggerAbilityActionLabel(action, true, cardPresentationsById);
    default:
      return cardContextFallbackLabel(action);
  }
}

export function orderedCardContextActions(
  actions: LegalAction[],
): LegalAction[] {
  return normalAdvancePresentationActions(actions)
    .map((action, index) => ({ action, index }))
    .sort((left, right) => {
      const leftPriority = cardContextActionOrderPriority(left.action);
      const rightPriority = cardContextActionOrderPriority(right.action);
      return leftPriority - rightPriority || left.index - right.index;
    })
    .map(({ action }) => action);
}

function cardContextActionOrderPriority(action: LegalAction): number {
  if (action.type === "score_agenda") return 2;
  if (isNewRemoteInstallAction(action)) return 1;
  return 0;
}

function triggerAbilityActionLabel(
  action: LegalAction,
  compact = false,
  cardPresentationsById?: PublicCardPresentationsById,
): string {
  if (actionHasAbility(action, "self_modifying_code_install_program")) {
    return compact
      ? "Programm suchen"
      : "Trashen: Programm aus Stack installieren";
  }
  if (isApproachIceExposeAction(action)) {
    return approachIceExposeActionLabel(action);
  }
  return (
    resourceAbilityContextLabel(action, cardPresentationsById) ??
    (compact
      ? cardContextFallbackLabel(action)
      : normalizeVisibleTerms(action.label))
  );
}

function approachIceExposeActionLabel(action: LegalAction): string {
  const normalizedLabel = normalizeVisibleTerms(action.label);
  const sourceTitle = /^([^:]+):/.exec(normalizedLabel)?.[1]?.trim();
  const prefix = sourceTitle ? `${sourceTitle}: ` : "";
  if (action.payload?.approachIceExposeViewDecision === "finish")
    return `${prefix}Ansehen beenden`;
  return action.payload?.approachIceExposeDecision === "decline"
    ? `${prefix}Ansehen überspringen`
    : `${prefix}ICE ansehen`;
}

function installedCardAbilityContextLabel(action: LegalAction): string | null {
  if (typeof action.payload?.v1917AssetAbility === "string") {
    switch (action.payload.v1917AssetAbility) {
      case "gain_credits": {
        const amount = Number(
          action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 0,
        );
        return amount > 0
          ? `${amount} ${amount === 1 ? "Credit" : "Credits"}`
          : stripActionSourcePrefix(action.label);
      }
      case "trace_3_tag": {
        const limit = Number(action.payload.traceLimit ?? 3);
        return Number.isFinite(limit) && limit > 0
          ? `Trace ${limit} starten`
          : stripActionSourcePrefix(action.label);
      }
      case "reveal_rd_top":
        return "Oberste F&E-Karte aufdecken";
      case "rescheduler_hq_shuffle_draw":
        return "HQ in F&E mischen und ziehen";
      case "meat_damage_1":
        return "1 Meat Damage";
      case "spinn_load_pool": {
        const amount = Number(action.payload.addCounterAmount ?? 6);
        return Number.isFinite(amount) && amount > 0
          ? `${amount} Bits laden`
          : "Bits laden";
      }
      case "trash_installed_runner_card":
      case "remove_virus_counter":
        return stripActionSourcePrefix(action.label);
      default:
        return stripActionSourcePrefix(action.label);
    }
  }
  if (
    action.payload?.v1920AssetAbility ===
    "south_african_mining_corp_gain_6_trash"
  ) {
    const amount = Number(
      action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 6,
    );
    return amount > 0
      ? `${amount} ${amount === 1 ? "Credit" : "Credits"} nehmen`
      : "Credits nehmen";
  }
  return null;
}

function scoredAgendaAbilityContextLabel(action: LegalAction): string | null {
  if (
    action.payload?.agendaAbility !== "corporate_coup" &&
    action.payload?.agendaAbility !== "political_coup"
  )
    return null;
  const amount = Number(
    action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 3,
  );
  return amount > 0
    ? `${amount} ${amount === 1 ? "Credit" : "Credits"} nehmen`
    : "Credits nehmen";
}

function stripActionSourcePrefix(
  label: string,
  locale: AppLocale = "de",
): string {
  if (
    label.startsWith(
      actionPresentationText(locale, "actionEnterMaintenance") + ":",
    )
  )
    return label;
  const stripped = /^[^:]+:\s*(.+)$/.exec(label.trim())?.[1] ?? label;
  return locale === "de" ? normalizeVisibleTerms(stripped) : stripped;
}

function cardContextFallbackLabel(action: LegalAction): string {
  return stripActionSourcePrefix(action.label || actionButtonLabel(action));
}

function stripTrailingActionSourceParenthetical(label: string): string {
  return normalizeVisibleTerms(label.replace(/\s+\([^)]*\)\s*$/u, "").trim());
}

function resourceAbilityContextLabel(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  if (action.payload?.runnerAbility === "remove_data_raven_counter")
    return "Raven-Counter entfernen";
  if (actionHasAbility(action, "set_aside_from_grip")) {
    const targetTitle = shellTradersTargetTitle(action, cardPresentationsById);
    return targetTitle
      ? `${targetTitle} zur Seite legen`
      : "Karte zur Seite legen";
  }
  if (actionHasAbility(action, "remove_shell_counter")) {
    const targetTitle = shellTradersTargetTitle(action, cardPresentationsById);
    const remainingCounters = action.payload?.remainingCountersBefore;
    const targetLabel =
      targetTitle &&
      typeof remainingCounters === "number" &&
      Number.isInteger(remainingCounters) &&
      remainingCounters >= 0
        ? `${targetTitle} (${remainingCounters})`
        : targetTitle;
    return targetLabel
      ? `Shell-Counter von ${targetLabel} entfernen`
      : "Shell-Counter entfernen";
  }
  switch (action.payload?.resourceAbility) {
    case "broker_load_credits":
      return "3 Credits laden";
    case "broker_take_credits": {
      const amount = Number(
        action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 0,
      );
      return amount > 0
        ? `${amount} ${amount === 1 ? "Credit" : "Credits"} nehmen`
        : "Credits nehmen";
    }
    case "short_term_contract_take_credits": {
      const amount = Number(
        action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 2,
      );
      return amount > 0
        ? `${amount} ${amount === 1 ? "Credit" : "Credits"} nehmen`
        : "Credits nehmen";
    }
    case "junkyard_bbs_return_top_heap": {
      const targetTitle = targetTitleFromDefinition(
        action,
        cardPresentationsById,
      );
      return targetTitle
        ? `${targetTitle} aus der Ablage auf die Hand nehmen`
        : "Oberste Karte aus der Ablage auf die Hand nehmen";
    }
    default:
      return null;
  }
}

function targetTitleFromDefinition(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  const explicitTitle = action.payload?.targetCardTitle;
  if (typeof explicitTitle === "string") return explicitTitle;
  const targetDefinitionId = isCardDefinitionId(
    action.payload?.targetCardDefinitionId,
  )
    ? action.payload.targetCardDefinitionId
    : undefined;
  return targetDefinitionId
    ? (publicCardTitle(targetDefinitionId, cardPresentationsById) ?? null)
    : null;
}

function shellTradersTargetTitle(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  const titleFromDefinition = targetTitleFromDefinition(
    action,
    cardPresentationsById,
  );
  if (titleFromDefinition) return titleFromDefinition;
  if (actionHasAbility(action, "set_aside_from_grip")) {
    const labelTarget =
      /^The Shell Traders:\s*(.+?)\s+(?:vorbereiten|beiseitelegen|zur Seite legen)$/i
        .exec(action.label.trim())?.[1]
        ?.trim();
    if (labelTarget) return normalizeVisibleTerms(labelTarget);
  }
  return null;
}

function signedPumpStrengthAmount(action: LegalAction): string {
  const amount = pumpBreakerStrengthAmount(action);
  return `${amount >= 0 ? "+" : "−"}${Math.abs(amount)}`;
}

function pumpBreakerActionLabel(action: LegalAction): string {
  const breakerName =
    breakerNameFromActionLabel(action.label, "pumpen") ??
    breakerNameFromActionLabel(action.label, "stärke \\+\\d+");
  return breakerName
    ? `Stärke ${signedPumpStrengthAmount(action)} (${normalizeVisibleTerms(breakerName)})`
    : `Stärke ${signedPumpStrengthAmount(action)}`;
}

function pumpBreakerStrengthAmount(action: LegalAction): number {
  for (const value of [
    action.payload?.pumpStrengthAmount,
    action.payload?.pumpAmount,
  ]) {
    if (typeof value === "number" && Number.isInteger(value) && value !== 0) {
      return value;
    }
  }
  const labelAmount = /stärke\s*\+\s*(\d+)/i.exec(action.label)?.[1];
  return labelAmount !== undefined ? Number(labelAmount) : 1;
}

function breakSubroutineActionLabel(action: LegalAction): string {
  const base = breakSubroutineTargetLabel(action);
  const breakerName =
    breakerNameFromActionLabel(action.label, "subroutine \\d+ brechen") ??
    breakerNameFromActionLabel(action.label, "\\d+ subroutinen brechen") ??
    breakerNameFromActionLabel(action.label, "subroutine brechen");
  return breakerName ? `${base} (${normalizeVisibleTerms(breakerName)})` : base;
}

function breakSubroutineTargetLabel(action: LegalAction): string {
  const selectedIndexes = selectedSubroutineIndexes(action);
  if (selectedIndexes.length === 1) {
    return `Subroutine ${selectedIndexes[0]! + 1} brechen`;
  }
  if (selectedIndexes.length > 1) {
    return `Subroutinen ${formatSubroutineNumbers(selectedIndexes)} brechen`;
  }
  return "Subroutine brechen";
}

function selectedSubroutineIndexes(action: LegalAction): number[] {
  if (action.subroutineIndexes?.length) return action.subroutineIndexes.slice();
  const rawIndex = action.payload?.subroutineIndex;
  return typeof rawIndex === "number" &&
    Number.isFinite(rawIndex) &&
    rawIndex >= 0
    ? [Math.floor(rawIndex)]
    : [];
}

export function breakSubroutineActionTooltip(
  action: LegalAction,
  encounteredIce: VisibleCard | null,
): string | null {
  if (
    action.type !== "break_subroutine" ||
    !encounteredIce?.known ||
    encounteredIce.type !== "ice" ||
    action.payload?.iceId !== encounteredIce.instanceId
  ) {
    return null;
  }

  const indexes = selectedSubroutineIndexes(action);
  if (indexes.length === 0 || new Set(indexes).size !== indexes.length) {
    return null;
  }

  const effectiveSubroutines = encounteredIce.effectiveRunQuote?.subroutines;
  const visibleTexts = visibleIceSubroutineTexts(encounteredIce);
  if (
    !effectiveSubroutines ||
    visibleTexts.length !== effectiveSubroutines.length
  ) {
    return null;
  }

  const boundSubroutineId = action.payload?.subroutineId;
  if (
    typeof boundSubroutineId === "string" &&
    (indexes.length !== 1 ||
      effectiveSubroutines[indexes[0]!]?.id !== boundSubroutineId)
  ) {
    return null;
  }

  const selectedTexts = indexes.map((index) => visibleTexts[index]);
  if (selectedTexts.some((text) => !text)) return null;
  if (selectedTexts.length === 1) return selectedTexts[0] ?? null;
  return selectedTexts
    .map((text, index) => `Subroutine ${indexes[index]! + 1}: ${text}`)
    .join(" · ");
}

function visibleIceSubroutineTexts(ice: VisibleCard): string[] {
  const rulesText = ice.rulesText?.trim();
  const expectedCount = ice.effectiveRunQuote?.subroutines.length ?? 0;
  if (!rulesText || expectedCount === 0) return [];

  let candidates: string[];
  if (rulesText.includes("[Subroutine]")) {
    candidates = rulesText.split("[Subroutine]").slice(1);
  } else if (rulesText.trimStart().startsWith("*")) {
    candidates = rulesText.split(/\s*\*(?=\S)/).filter(Boolean);
  } else {
    candidates = rulesText.split(/\r?\n/);
  }

  const texts = candidates
    .map((text) => text.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return texts.length === expectedCount ? texts : [];
}

function formatSubroutineNumbers(indexes: number[]): string {
  const numbers = indexes.map((index) => String(index + 1));
  if (numbers.length === 2) return `${numbers[0]} und ${numbers[1]}`;
  return `${numbers.slice(0, -1).join(", ")} und ${numbers.at(-1)}`;
}

function breakerNameFromActionLabel(
  label: string | undefined,
  actionSuffixPattern: string,
): string | null {
  if (!label) return null;
  const trimmed = label.trim();
  const prefixed = new RegExp(`^(.+?):\\s*${actionSuffixPattern}$`, "i").exec(
    trimmed,
  );
  if (prefixed?.[1]) return prefixed[1].trim();
  const trailing = new RegExp(`^(.+)\\s+${actionSuffixPattern}$`, "i").exec(
    trimmed,
  );
  if (trailing?.[1]) return trailing[1].trim();
  return null;
}

function serverInstallActionLabel(
  action: LegalAction,
  locale: AppLocale,
): string | null {
  const serverId =
    typeof action.payload?.serverId === "string"
      ? action.payload.serverId
      : null;
  const selectedServerId =
    typeof action.payload?.selectedServerId === "string"
      ? action.payload.selectedServerId
      : null;
  if (!serverId)
    return selectedServerId
      ? actionPresentationText(locale, "actionSelectInstallServer", {
          server: localizedServerDisplayLabel(selectedServerId, locale),
        })
      : null;
  if (isNewRemoteInstallAction(action))
    return actionPresentationText(locale, "actionCreateRemote");
  const server = localizedServerDisplayLabel(serverId, locale);
  if (
    action.payload?.placement === "ice" &&
    typeof action.payload.iceInstallIndex === "number"
  )
    return actionPresentationText(
      locale,
      "actionInstallProtectServerPosition",
      {
        server,
        position: action.payload.iceInstallIndex + 1,
      },
    );
  const replacement = action.payload?.rootReplacement;
  const card = action.payload?.replacedRootCardTitle;
  const position = action.payload?.replacedRootCardPosition;
  if (
    replacement === "asset_to_asset" &&
    typeof card === "string" &&
    typeof position === "number"
  )
    return actionPresentationText(locale, "actionInstallReplaceNamedAsset", {
      server,
      card,
      position,
    });
  const key =
    action.payload?.placement === "ice"
      ? "actionInstallProtectServer"
      : action.payload?.placement === "root"
        ? replacement === "asset_to_agenda" || replacement === "asset_to_asset"
          ? "actionInstallReplaceAsset"
          : "actionInstallInServer"
        : "actionInstallOnServer";
  return actionPresentationText(locale, key, { server });
}

function installContextLabel(
  action: LegalAction,
  knownHostTitle?: string,
): string {
  const runnerInstallPaymentLabel =
    typeof action.payload?.runnerInstallPaymentLabel === "string"
      ? action.payload.runnerInstallPaymentLabel
      : null;
  const hostOnCardId =
    typeof action.payload?.hostOnCardId === "string"
      ? action.payload.hostOnCardId
      : null;
  if (action.payload?.runnerProgramTrashBeforeInstall === true)
    return runnerInstallPaymentLabel
      ? `Mit Programmtrash und ${runnerInstallPaymentLabel.replace(/^Mit\s+/u, "").replace(/^Ohne\s+/u, "ohne ")} installieren`
      : "Mit Programmtrash installieren";
  if (hostOnCardId) {
    const hostTitle =
      knownHostTitle ?? hostedProgramInstallTargetTitle(action.label);
    if (hostTitle)
      return runnerInstallPaymentLabel
        ? `${runnerInstallPaymentLabel} in ${hostTitle} installieren`
        : `In ${hostTitle} installieren`;
    return runnerInstallPaymentLabel
      ? `${runnerInstallPaymentLabel} gehostet installieren`
      : "Gehostet installieren";
  }
  const serverLabel = serverInstallActionLabel(action, "de");
  if (serverLabel) return serverLabel;
  return runnerInstallPaymentLabel
    ? `${runnerInstallPaymentLabel} installieren`
    : "Installieren";
}

function isRunnerProgramInstallContextAction(action: LegalAction): boolean {
  return (
    action.side === "runner" &&
    action.type === "install_card" &&
    typeof action.payload?.serverId !== "string" &&
    typeof action.payload?.selectedServerId !== "string"
  );
}

export function hasInstallPayment(action: LegalAction): boolean {
  return (
    isRunnerProgramInstallContextAction(action) &&
    (action.payload?.runnerInstallPaymentSourceIds !== undefined ||
      action.payload?.runnerInstallPaymentSourceAmounts !== undefined)
  );
}

function installHostLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | undefined {
  const hostId = action.payload?.hostOnCardId;
  if (hostId === undefined) return undefined;
  return rigHostLabel(view, hostId, presentations, locale);
}

function rigHostLabel(
  view: PlayerView,
  hostId: unknown,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string {
  const rig = view.own.rig ?? [];
  const host = rig.find((c) => c.instanceId === hostId);
  if (!host?.known) throw Error("card_action_program_install_host_missing");
  const title = publicCardTitle(host.definitionId, presentations, locale);
  if (!title) throw Error("card_action_program_install_host_missing");
  return [title, runnerRigCardInstanceMarker(rig, host.instanceId)]
    .filter(Boolean)
    .join(" ");
}

function installPaymentLabels(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): Record<InstallMenuLabel, string> {
  const ids = action.payload?.runnerInstallPaymentSourceIds;
  const amounts = action.payload?.runnerInstallPaymentSourceAmounts;
  if (typeof ids !== "string" || typeof amounts !== "string")
    throw Error("runner_install_payment_presentation_missing");
  const sources = ids.split(",");
  const values = amounts.split(",");
  if (
    sources.length !== values.length ||
    new Set(sources).size !== sources.length
  )
    throw Error("runner_install_payment_presentation_invalid");
  const rig = view.own.rig ?? [];
  const payments = sources.map((id, index) => {
    const raw = values[index]!;
    const amount = Number(raw);
    if (!/^\d+$/u.test(raw) || !Number.isSafeInteger(amount))
      throw Error("runner_install_payment_presentation_invalid");
    const card = rig.find((c) => c.instanceId === id);
    if (!card?.known) throw Error("runner_install_payment_source_missing");
    const title = publicCardTitle(card.definitionId, presentations, locale);
    if (!title) throw Error("runner_install_payment_source_title_missing");
    const marker = runnerRigCardInstanceMarker(rig, id);
    const bits = actionPresentationText(
      locale,
      amount === 1 ? "installOneBit" : "installBits",
      { amount },
    );
    return { title, marker, amount, bits };
  });
  const hostTitle = installHostLabel(view, action, presentations, locale);
  const base = runnerProgramInstallModeLabel(action, locale, hostTitle);
  const ice = installedIceActionTargetDetail(
    view,
    action,
    presentations,
    locale,
    base,
  );
  const mode = [
    base,
    typeof action.payload?.selectedSubtype === "string" &&
      formatSubtypeLabel(action.payload.selectedSubtype),
    ice,
  ]
    .filter(Boolean)
    .join(" · ");
  const titles = new Set(payments.map((p) => p.title));
  const active = payments
    .filter((p) => p.amount > 0)
    .sort((a, b) =>
      (a.marker ?? "").localeCompare(b.marker ?? "", locale, { numeric: true }),
    );
  const describe = (short: boolean) => {
    if (!active.length)
      return actionPresentationText(locale, "installNoCardCredits");
    return active
      .map(({ title, marker, bits }) => {
        const source = [short && titles.size === 1 ? null : title, marker]
          .filter(Boolean)
          .join(" ");
        return source ? `${source}: ${bits}` : bits;
      })
      .join(" + ");
  };
  return {
    mode,
    heading: titles.size === 1 ? `${mode} · ${payments[0]!.title}` : mode,
    payment: describe(true),
    full: `${mode} · ${describe(false)}`,
  };
}

function runnerProgramInstallContextLabel(
  action: LegalAction,
  locale: AppLocale,
  knownHostTitle?: string,
): string {
  if (knownHostTitle && action.payload?.runnerProgramTrashBeforeInstall)
    return runnerProgramInstallModeLabel(action, locale, knownHostTitle);
  const runnerInstallPaymentLabel =
    typeof action.payload?.runnerInstallPaymentLabel === "string"
      ? action.payload.runnerInstallPaymentLabel
      : null;
  if (locale === "de" && runnerInstallPaymentLabel)
    return installContextLabel(action, knownHostTitle);
  return runnerProgramInstallModeLabel(action, locale, knownHostTitle);
}

function runnerProgramInstallModeLabel(
  action: LegalAction,
  locale: AppLocale,
  knownHostTitle?: string,
): string {
  if (knownHostTitle && action.payload?.runnerProgramTrashBeforeInstall)
    return actionPresentationText(locale, "choiceReplaceOnHost", {
      target: knownHostTitle,
    });
  if (action.payload?.runnerProgramTrashBeforeInstall === true)
    return actionPresentationText(locale, "actionInstallWithProgramTrash");
  if (typeof action.payload?.hostOnCardId === "string") {
    const hostTitle =
      knownHostTitle ?? hostedProgramInstallTargetTitle(action.label);
    return hostTitle
      ? actionPresentationText(locale, "actionInstallIn", {
          target: hostTitle,
        })
      : actionPresentationText(locale, "actionInstallHosted");
  }
  return actionPresentationText(locale, "actionInstallNormal");
}

function hostedProgramInstallTargetTitle(label: string): string | null {
  const match = normalizeVisibleTerms(label).match(
    /^.*\sin\s+(.+?)\s+hosten(?:\s+\([^)]*\))?$/u,
  );
  return match?.[1]?.trim() || null;
}

function isNewRemoteInstallAction(
  action: Pick<LegalAction, "type" | "payload">,
): boolean {
  return (
    action.type === "install_card" && action.payload?.serverId === "new_remote"
  );
}

function playEventContextLabel(action: LegalAction): string {
  const serverId =
    typeof action.payload?.serverId === "string"
      ? action.payload.serverId
      : null;
  if (!serverId)
    return action.payload?.xValue !== undefined
      ? cardContextFallbackLabel(action)
      : "Spielen";
  const serverLabel = serverDisplayLabel(serverId);
  const fullLabel = actionButtonLabel(action);
  if (
    action.payload?.runnerEventRun === true ||
    /\bRun\b/i.test(fullLabel) ||
    /\bDeep Dive\b/i.test(fullLabel)
  )
    return `Run auf ${serverLabel}`;
  return `Spielen auf ${serverLabel}`;
}

function scoreAgendaContextLabel(action: LegalAction): string {
  const selectedServerLabel =
    typeof action.payload?.selectedServerLabel === "string"
      ? action.payload.selectedServerLabel
      : typeof action.payload?.selectedServerId === "string"
        ? serverDisplayLabel(action.payload.selectedServerId)
        : null;
  return selectedServerLabel
    ? `Scoren: ${selectedServerLabel} wählen`
    : "Scoren";
}

export function baseActionSlotCapacity(side: Side): number {
  return side === "runner" ? 4 : 3;
}

export function actionSlotDisplay(
  side: Side,
  currentClicks: number,
  displayCapacity: number | undefined,
  active: boolean,
): ActionSlotDisplay {
  const available = Math.max(0, Math.floor(currentClicks));
  const baseCapacity = baseActionSlotCapacity(side);
  const shouldShowSlots = active || available > 0;
  const capacity = shouldShowSlots
    ? Math.max(
        baseCapacity,
        Math.floor(displayCapacity ?? baseCapacity),
        available,
      )
    : 0;
  const spent = Math.max(0, capacity - available);
  const slots = Array.from(
    { length: capacity },
    (_, index): ActionSlotVisual => {
      return {
        index,
        state: index < spent ? "spent" : "available",
        bonus: index >= baseCapacity,
      };
    },
  );
  return {
    label: `${available} ${available === 1 ? "Aktion" : "Aktionen"}`,
    available,
    spent,
    capacity,
    baseCapacity,
    slots,
  };
}

export function actionSlotCapacityForTurn(
  side: Side,
  currentClicks: number,
  events: PublicGameEvent[],
): number {
  const available = Math.max(0, Math.floor(currentClicks));
  return Math.max(
    baseActionSlotCapacity(side),
    available + spentActionClicksThisTurn(side, events),
  );
}

function spentActionClicksThisTurn(
  side: Side,
  events: PublicGameEvent[],
): number {
  const eventsThisTurn: PublicGameEvent[] = [];
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (!event) continue;
    const payload = event.publicPayload ?? {};
    if (payload.actor !== side) continue;
    if ((payload.actionType ?? event?.type) === "end_turn") break;
    eventsThisTurn.push(event);
  }

  let spent = 0;
  for (let index = eventsThisTurn.length - 1; index >= 0; index -= 1) {
    const event = eventsThisTurn[index];
    const payload = event?.publicPayload ?? {};
    const clicks = positiveInteger(payload.actionCostClicks);
    if (clicks === 0) continue;

    const ordinalStart = positiveInteger(payload.turnActionOrdinalStart);
    if (ordinalStart === 0) {
      spent += clicks;
      continue;
    }

    const ordinalEnd = Math.max(
      ordinalStart + clicks - 1,
      positiveInteger(payload.turnActionOrdinalEnd),
    );
    spent = Math.max(spent, ordinalEnd);
  }
  return spent;
}

function positiveInteger(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : 0;
}

export function stealCostPaymentLabel(
  payload: LegalAction["payload"] | undefined,
): string | null {
  const additionalCost =
    positiveInteger(payload?.stealAdditionalCost) ||
    positiveInteger(payload?.stealCost);
  if (additionalCost <= 0) return null;
  const sourceLabel = stealCostSourceLabel(payload?.stealCostSourceTitles);
  return `${additionalCost} ${additionalCost === 1 ? "Credit" : "Credits"} wegen ${sourceLabel} bezahlen`;
}

function stealAgendaActionButtonLabel(action: LegalAction): string {
  const paymentLabel = stealCostPaymentLabel(action.payload);
  if (!paymentLabel) return normalizeVisibleTerms(action.label);
  const agendaTitle = accessedAgendaTitleFromStealActionLabel(action.label);
  return `${paymentLabel} und ${agendaTitle ? `${agendaTitle} stehlen` : "Agenda stehlen"}`;
}

function accessedAgendaTitleFromStealActionLabel(label: string): string | null {
  const title = normalizeVisibleTerms(label)
    .match(/^(.+?)\s+stehlen$/i)?.[1]
    ?.trim();
  if (!title || /^(agenda|eine agenda)$/i.test(title)) return null;
  return title;
}

export function actionCostChips(
  action: Pick<LegalAction, "costs"> &
    Partial<Pick<LegalAction, "type" | "payload">>,
  locale: AppLocale | string = "de",
): CostChipView[] {
  if (isSelfModifyingCodeAction(action)) return [];
  const totals = action.costs.reduce<{ clicks: number; credits: number }>(
    (acc, cost) => {
      acc.clicks += cost.clicks ?? 0;
      acc.credits += cost.credits ?? 0;
      return acc;
    },
    { clicks: 0, credits: 0 },
  );
  const chips: CostChipView[] = [];
  if (totals.clicks > 0) {
    chips.push({
      kind: "action",
      amount: totals.clicks,
      label: `${totals.clicks} ${actionPresentationNoun(locale, "action", totals.clicks)}`,
    });
  }
  if (totals.credits > 0) {
    chips.push({
      kind: "credit",
      amount: totals.credits,
      label: `${totals.credits} ${actionPresentationNoun(locale, "credit", totals.credits)}`,
    });
  }
  const maintenanceSources = new Set(
    action.costs.flatMap((cost) =>
      cost.maintenanceSourceCardId !== undefined
        ? [cost.maintenanceSourceCardId]
        : [],
    ),
  );
  if (maintenanceSources.size > 0) {
    chips.push({
      kind: "maintenance",
      amount: maintenanceSources.size,
      label: actionPresentationText(
        locale,
        maintenanceSources.size === 1
          ? "costSourceMaintenance"
          : "costSourcesMaintenance",
        { count: maintenanceSources.size },
      ),
    });
  }
  return chips;
}

export function choiceOptionCostChips(
  option: Pick<VisibleChoiceOption, "metadata">,
  locale: AppLocale | string = "de",
): CostChipView[] {
  const creditCost = option.metadata?.creditCost;
  if (
    typeof creditCost !== "number" ||
    !Number.isInteger(creditCost) ||
    creditCost < 0
  )
    return [];
  return [
    {
      kind: "credit",
      amount: creditCost,
      label: `${creditCost} ${actionPresentationNoun(locale, "credit", creditCost)}`,
    },
  ];
}

export function actionConsumesClick(
  action: Pick<LegalAction, "costs">,
): boolean {
  return action.costs.some((cost) => positiveInteger(cost.clicks) > 0);
}

export function aiPacingDelayMs(
  mode: AiPacingTriggerMode,
  hasPendingCue: boolean,
  autoDismissMs: number,
): number | null {
  if (mode === "manual") return null;
  if (!hasPendingCue) return mode === "fast" ? 120 : 650;
  if (autoDismissMs <= 0) return mode === "fast" ? 750 : 900;
  const minimum = mode === "fast" ? 320 : 650;
  return Math.max(autoDismissMs, minimum);
}

export function humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance(
  view: PlayerView | undefined,
  actions: readonly LegalAction[],
  currentRunAutoPassActive: boolean,
): boolean {
  if (
    !view?.run ||
    view.side !== "corp" ||
    view.winner ||
    view.pendingChoice ||
    currentRunAutoPassActive
  )
    return false;
  const attackedServer = view.servers.find(
    (server) => server.id === view.run?.attackedServerId,
  );
  if (!attackedServer) return false;
  const attackedServerCardIds = new Set(
    [...attackedServer.ice, ...attackedServer.root].map(
      (card) => card.instanceId,
    ),
  );
  return actions.some((action) => {
    if (action.side !== "corp" || !action.timingPoint.startsWith("run."))
      return false;
    const sourceCardIds = new Set<string>();
    if (action.abilityRef?.sourceCardInstanceId)
      sourceCardIds.add(action.abilityRef.sourceCardInstanceId);
    if (action.source !== "basic_action" && action.source !== "game_rule")
      sourceCardIds.add(action.source);
    addStringRef(sourceCardIds, action.payload?.cardId);
    return Array.from(sourceCardIds).some((cardId) =>
      attackedServerCardIds.has(cardId),
    );
  });
}

export function aiPacingFallbackDelayMs(
  mode: AiPacingTriggerMode,
  hasPendingAiCue: boolean,
): number | null {
  if (hasPendingAiCue) return null;
  if (mode === "manual") return 0;
  return 4000;
}

export function aiAdvanceRequestMode(
  pacingMode: AiPacingTriggerMode,
  observableAiVsAi: boolean,
): "single_step" | "until_human" {
  if (observableAiVsAi) return "single_step";
  return pacingMode === "fast" ? "until_human" : "single_step";
}

export function serverBoardRows<T extends { id: string }>(
  servers: T[],
  viewerSide: Side,
): Array<{ kind: "remotes" | "centrals"; servers: T[] }> {
  const centralOrder = new Map([
    ["hq", 0],
    ["rd", 1],
    ["archives", 2],
  ]);
  const central = servers
    .filter((server) => centralOrder.has(server.id))
    .sort(
      (left, right) => centralOrder.get(left.id)! - centralOrder.get(right.id)!,
    );
  const remotes = servers
    .filter((server) => isRemoteServerId(server.id))
    .sort(
      (left, right) => Number(left.id.slice(1)) - Number(right.id.slice(1)),
    );
  const other = servers.filter(
    (server) => !centralOrder.has(server.id) && !isRemoteServerId(server.id),
  );
  const centralRow = { kind: "centrals" as const, servers: central };
  const remoteRow = {
    kind: "remotes" as const,
    servers: [...remotes, ...other],
  };
  return viewerSide === "corp"
    ? [remoteRow, centralRow]
    : [centralRow, remoteRow];
}

export function normalizeVisibleTerms(value: string): string {
  const cardPrefix = /^(?!(?:R&D|Archives?):)[^:\n]+: /u.exec(value)?.[0] ?? "";
  const zoneLabel = value
    .slice(cardPrefix.length)
    .replace(/\bR&D\b/g, "F&E")
    .replace(/\bArchives?\b/g, "Archiv");
  return (cardPrefix + zoneLabel)
    .replace(/\bKarte accessen\b/gi, "Zugriff auf Karte")
    .replace(/\bWeiter accessen\b/gi, "Weiter zugreifen")
    .replace(/\bAccess abschließen\b/g, "Zugriff abschließen")
    .replace(/\bApproach\b/g, "Annäherung")
    .replace(/\bEncounter\b/g, "Begegnung")
    .replace(/\bBreach\b/g, "Zugriffsphase")
    .replace(/\bBreak\b/g, "Brechen");
}

export function serverDisplayLabel(serverIdOrLabel: string): string {
  if (serverIdOrLabel === "hq" || serverIdOrLabel === "HQ") return "HQ";
  if (/^(rd|r&d|f&e)$/i.test(serverIdOrLabel))
    return actionPresentationText("de", "serverRd");
  if (/^archiv(?:es?)?$/i.test(serverIdOrLabel))
    return actionPresentationText("de", "serverArchives");
  if (serverIdOrLabel === "new_remote") return "neuem Remote";
  const remote = /^r(\d+)$/.exec(serverIdOrLabel);
  if (remote?.[1]) return `Remote ${remote[1]}`;
  return normalizeVisibleTerms(serverIdOrLabel);
}

export function localizedServerDisplayLabel(
  serverIdOrLabel: string,
  locale: AppLocale,
): string {
  if (locale === "de") return serverDisplayLabel(serverIdOrLabel);
  if (serverIdOrLabel === "hq" || serverIdOrLabel === "HQ") return "HQ";
  const central = /^(rd|r&d|f&e|archiv(?:es?)?)(-root)?$/i.exec(
    serverIdOrLabel,
  );
  if (central) {
    const key = /^archiv/i.test(central[1]!) ? "serverArchives" : "serverRd";
    const label = actionPresentationText(locale, key);
    return central[2] ? `${label}-Root` : label;
  }
  if (serverIdOrLabel === "new_remote")
    return actionPresentationText(locale, "serverNewRemote");
  const remote = /^r(\d+)$/.exec(serverIdOrLabel);
  if (remote?.[1])
    return actionPresentationText(locale, "serverRemote", {
      number: remote[1],
    });
  return serverIdOrLabel;
}

export function serverTargetIdForAction(action: LegalAction): string | null {
  const payload = action.payload;
  const targetServerId = payload?.targetServerId;
  if (typeof targetServerId === "string") return targetServerId;
  const selectedServerId = payload?.selectedServerId;
  if (typeof selectedServerId === "string") return selectedServerId;
  const serverId = payload?.serverId;
  return typeof serverId === "string" ? serverId : null;
}

export function serverTargetIdForChoiceOption(
  option: VisibleChoiceOption,
  serverIds: readonly string[],
): string | null {
  const isKnownServer = (value: string): boolean =>
    value === "new_remote" || serverIds.includes(value);
  if (typeof option.value === "string" && isKnownServer(option.value))
    return option.value;
  const serverId = optionServer(option);
  return serverId && isKnownServer(serverId) ? serverId : null;
}

export function accessRevealStatusLabel(
  card: Pick<VisibleCard, "type" | "trashCost">,
  actions: LegalAction[],
  actorSide: Side,
  viewerSide: Side,
  serverLabel: string,
): string {
  const fromArchives = serverDisplayLabel(serverLabel) === "Archiv";
  const withServer = (status: string) =>
    `${accessServerStatusPrefix(serverLabel)}: ${status}`;
  if (actorSide !== viewerSide)
    return withServer(observedAccessStatusLabel(card, actorSide, fromArchives));
  const stealCostStatus = accessRevealStealCostStatus(actions);
  if (stealCostStatus) return withServer(stealCostStatus);
  if (actions.some((action) => action.type === "steal_agenda"))
    return withServer("Diese Agenda kann jetzt gestohlen werden.");
  if (fromArchives && (card.type === "asset" || card.type === "upgrade")) {
    return withServer(
      "Du hast diese Karte im Archiv gesehen. Du kannst weiter zugreifen oder den Zugriff abschließen.",
    );
  }
  const freeTrashSource = accessFreeTrashSourceLabel(actions);
  if (freeTrashSource)
    return withServer(
      `${freeTrashSource}: Du kannst diese Karte kostenlos trashen, auch wenn sie normalerweise keine Trashkosten hat.`,
    );
  if (actions.some((action) => action.type === "trash_accessed_card"))
    return withServer(
      "Du kannst diese Karte jetzt trashen oder den Zugriff abschließen.",
    );
  if (actions.some((action) => action.type === "access_card"))
    return withServer(
      "Der Zugriff auf diese Karte ist abgeschlossen. Du kannst direkt zur nächsten Karte weitergehen.",
    );
  if (actions.length === 0) {
    if (serverDisplayLabel(serverLabel) === "F&E")
      return withServer("Angezeigte Karte aus F&E.");
    return withServer("Angezeigte Karte. Du kannst das Fenster schließen.");
  }
  if (card.type === "asset" || card.type === "upgrade")
    return withServer(
      "Du hast aktuell nicht genug Credits, um die Trashkosten zu bezahlen. Du kannst den Zugriff abschließen.",
    );
  if (actions.some((action) => action.type === "decline_trash"))
    return withServer(
      "Diese Karte hat keine Trashkosten. Du kannst den Zugriff abschließen.",
    );
  return withServer(
    "Diese Karte hat keine Trashkosten. Der Zugriff ist abgeschlossen.",
  );
}

function accessServerStatusPrefix(serverLabel: string): string {
  const label = serverDisplayLabel(serverLabel);
  return `${label}-Zugriff`;
}

function accessFreeTrashSourceLabel(actions: LegalAction[]): string | null {
  const freeTrashAction = actions.find(
    (action) =>
      action.type === "trash_accessed_card" &&
      action.payload?.freeAccessTrash === true,
  );
  const counterType =
    freeTrashAction?.payload?.proteusRunnerVirusFreeTrashCounterType;
  if (counterType === "garbage") return "Garbage In";
  if (counterType === "crumble") return "Crumble";
  if (freeTrashAction) return "Gratis trashen";
  return null;
}

function accessRevealStealCostStatus(actions: LegalAction[]): string | null {
  const stealAction = actions.find((action) => action.type === "steal_agenda");
  const blockedAction = actions.find(
    (action) =>
      action.type === "decline_trash" &&
      action.payload?.stealBlockedByCost === true,
  );
  const sourceAction = stealAction ?? blockedAction;
  if (!sourceAction) return null;
  const additionalCost =
    positiveInteger(sourceAction.payload?.stealAdditionalCost) ||
    positiveInteger(sourceAction.payload?.stealCost);
  if (additionalCost <= 0) return null;
  const sourceLabel = stealCostSourceLabel(
    sourceAction.payload?.stealCostSourceTitles,
  );
  const costSummary = `${sourceLabel}: ${additionalCost} ${additionalCost === 1 ? "Credit" : "Credits"} zusätzliche Stehlkosten.`;
  if (blockedAction && !stealAction)
    return `${costSummary} Du hast nicht genug Credits, um diese Agenda zu stehlen.`;
  return `${costSummary} Diese Agenda kann jetzt gestohlen werden.`;
}

function stealCostSourceLabel(value: unknown): string {
  if (typeof value !== "string") return "Stehlkosten";
  const titles = value
    .split(",")
    .map((title) => normalizeVisibleTerms(title.trim()))
    .filter(Boolean);
  if (titles.length === 0) return "Stehlkosten";
  if (titles.length === 1) return titles[0]!;
  return titles.slice(0, -1).join(", ") + " und " + titles.at(-1);
}

export function retainedAccessRevealEvent(
  events: PublicGameEvent[],
  dismissedEventId: AccessPresentationId | null,
): PublicGameEvent | null {
  const newerEvents: PublicGameEvent[] = [];
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (!event || event.eventId === dismissedEventId) return null;
    if (event.publicPayload.actionType !== "access_card") {
      newerEvents.push(event);
      continue;
    }
    if (!isCardDefinitionId(event.publicPayload.cardDefinitionId)) return null;
    if (typeof event.publicPayload.title !== "string") return null;
    return newerEvents.every((newerEvent) =>
      accessRevealCanBeRetainedPast(newerEvent, event),
    )
      ? event
      : null;
  }
  return null;
}

export function latestRetainableAccessRevealEvent(
  events: PublicGameEvent[],
): PublicGameEvent | null {
  return retainedAccessRevealEvent(events, null);
}

export function retainedExposeReviewEvent(
  events: PublicGameEvent[],
  dismissedEventId: MatchEventId | null,
): PublicGameEvent | null {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (!event || event.eventId === dismissedEventId) return null;
    if (event.publicPayload.approachIceExposeViewDecision === "finish")
      return null;
    if (event.publicPayload.hiddenZoneAction === "approach_ice_expose_finish")
      return null;
    if (event.publicPayload.hiddenZoneAction === "expose_installed_card_review")
      return null;
    if (event.publicPayload.hiddenZoneAction === "expose_installed_card_finish")
      return null;
    if (
      event.publicPayload.hiddenZoneAction ===
      "schematics_search_engine_expose_installed_cards_review"
    )
      return null;
    if (
      event.publicPayload.hiddenZoneAction ===
      "schematics_search_engine_expose_installed_cards_finish"
    )
      return null;
    if (event.publicPayload.publicRevealKind !== "expose") continue;
    if (event.publicPayload.hiddenZoneAction === "approach_ice_expose")
      return null;
    if (event.publicPayload.approachIceExposeDecision) return null;
    if (!eventHasPublicRevealDefinition(event)) return null;
    return event;
  }
  return null;
}

export function exposedCardInstanceIdsForEvent(
  event: PublicGameEvent,
): string[] {
  const hiddenZoneAction = event.publicPayload.hiddenZoneAction;
  if (
    hiddenZoneAction !== "multi_expose_installed_corp_cards" &&
    hiddenZoneAction !== "expose_installed_cards_single_fort" &&
    hiddenZoneAction !==
      "schematics_search_engine_expose_installed_cards_review" &&
    hiddenZoneAction !== "schematics_search_engine_expose_installed_cards"
  )
    return [];
  if (
    event.publicPayload.publicRevealKind !== "expose" ||
    typeof event.publicPayload.exposedCardInstanceIds !== "string"
  )
    return [];
  return [
    ...new Set(
      event.publicPayload.exposedCardInstanceIds
        .split(",")
        .map((cardId) => cardId.trim())
        .filter((cardId) => cardId.length > 0),
    ),
  ];
}

export function approachIceExposeViewingIceId(
  actions: LegalAction[],
): string | null {
  const action = actions.find(
    (candidate) =>
      isApproachIceExposeAction(candidate) &&
      candidate.payload?.approachIceExposeViewDecision === "finish" &&
      typeof candidate.payload.iceId === "string",
  );
  return typeof action?.payload?.iceId === "string"
    ? action.payload.iceId
    : null;
}

export function isSingleInstalledCorpExposeChoice(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
): boolean {
  return Boolean(
    choice &&
    choice.kind === "select_cards" &&
    choice.source.startsWith("p3_36.expose_installed_card:") &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1,
  );
}

export function isInstalledCorpExposeReviewChoice(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
): boolean {
  return Boolean(
    choice &&
    choice.kind === "select_option" &&
    choice.source.startsWith("p3_36.expose_installed_card_review:"),
  );
}

export function installedCorpExposeReviewCardId(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
): string | null {
  if (!isInstalledCorpExposeReviewChoice(choice)) return null;
  return choice?.source.split(":")[1] ?? null;
}

function accessRevealCanBeRetainedPast(
  newerEvent: PublicGameEvent,
  accessEvent: PublicGameEvent,
): boolean {
  if (newerEvent.stateVersionAfter === accessEvent.stateVersionAfter)
    return true;
  const actionType = String(newerEvent.publicPayload.actionType ?? "");
  if (
    actionType === "resolve_choice" &&
    (isCardDefinitionId(newerEvent.publicPayload.ambushDefinitionId) ||
      isCardDefinitionId(
        newerEvent.publicPayload.accessEffectSourceDefinitionId,
      ))
  )
    return true;
  return [
    "continue_run",
    "decline_trash",
    "steal_agenda",
    "trash_accessed_card",
    "end_turn",
  ].includes(actionType);
}

function eventHasPublicRevealDefinition(event: PublicGameEvent): boolean {
  if (isCardDefinitionId(event.publicPayload.publicRevealDefinitionId))
    return true;
  return (
    typeof event.publicPayload.publicRevealDefinitionIds === "string" &&
    event.publicPayload.publicRevealDefinitionIds
      .split(",")
      .some((item) => item.trim().length > 0)
  );
}

function observedAccessStatusLabel(
  card: Pick<VisibleCard, "type" | "trashCost">,
  actorSide: Side,
  fromArchives: boolean,
): string {
  const subject = actorSide === "corp" ? "Die Korp" : "Der Runner";
  if (card.type === "agenda")
    return `${subject} kann diese Agenda jetzt stehlen.`;
  if (fromArchives && (card.type === "asset" || card.type === "upgrade"))
    return `${subject} hat diese Karte im Archiv gesehen.`;
  if (
    (card.type === "asset" || card.type === "upgrade") &&
    typeof card.trashCost === "number"
  )
    return `${subject} entscheidet jetzt, ob diese Karte getrasht oder liegen gelassen wird.`;
  return `${subject} hat diese Karte gesehen; der Zugriff ist abgeschlossen.`;
}

export function currentRunTimelineStep(
  view: PlayerView,
  actions: LegalAction[],
): RunTimelineStepId | null {
  if (!view.run) return null;
  if (
    view.run.accessedCard ||
    actions.some((action) =>
      [
        "access_card",
        "trash_accessed_card",
        "decline_trash",
        "steal_agenda",
      ].includes(action.type),
    )
  )
    return "access";
  if (view.run.phase === "access") return "access";
  if (view.run.phase === "movement") return "movement";
  if (
    view.run.phase === "encounter_ice" &&
    actions.some(
      (action) =>
        action.type === "pump_breaker" || action.type === "break_subroutine",
    )
  )
    return "break";
  if (view.run.phase === "encounter_ice") return "encounter_ice";
  if (view.run.phase === "approach_ice") return "approach_ice";
  return "target";
}

export function runTargetServerIds(view: PlayerView): string[] {
  if (!view.run) return [];
  return view.servers.some((server) => server.id === view.run?.attackedServerId)
    ? [view.run.attackedServerId]
    : [];
}

export function hasLegalAction(
  actions: LegalAction[],
  type: LegalAction["type"],
): boolean {
  return actions.some((action) => action.type === type);
}

export function isHandDiscardChoice(
  choice: PlayerView["pendingChoice"] | null | undefined,
): boolean {
  return (
    choice?.kind === "select_cards" &&
    (choice.source === "discard_phase" ||
      choice.presentationKey === "corp_hand_archive_discard")
  );
}

export function shouldUseCardChoicePanel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  if (choice.kind !== "select_cards" || isHandDiscardChoice(choice))
    return false;
  if (cardChoiceIsReadonlyPrivateLook(choice)) return true;
  if (choice.source.startsWith("v1922.corp_archives_to_hq")) return true;
  if (isHiddenZoneReadableCardChoiceSource(choice.source)) return true;
  if (
    choice.cardSearchPresentation ||
    choice.stackSearchResolution ||
    choice.source.includes("search_stack")
  )
    return true;
  if (choice.options.some((option) => option.card)) return true;
  const minSelections = Math.max(0, Math.floor(choice.minSelections));
  const maxSelections = Math.max(
    minSelections,
    Math.floor(choice.maxSelections),
  );
  return minSelections !== 1 || maxSelections !== 1;
}

export function isDataFortReclamationHqChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return (
    choice.kind === "select_cards" &&
    choice.source.startsWith(
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez:",
    )
  );
}

export function isDataFortReclamationRezChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return (
    choice.kind === "select_cards" &&
    choice.source.startsWith(
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez:",
    )
  );
}

export function cardChoiceUsesReadableCards(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return (
    choice.kind === "select_cards" &&
    Boolean(
      cardChoiceIsReadonlyPrivateLook(choice) ||
      choice.cardSearchPresentation ||
      choice.stackSearchResolution ||
      choice.source.includes("search_stack") ||
      isHiddenZoneReadableCardChoiceSource(choice.source) ||
      choice.options.some((option) => option.card),
    )
  );
}

export function cardChoiceIsReadonlyPrivateLook(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  if (
    choice.kind !== "select_cards" ||
    !(
      choice.source.startsWith("p3_33.private_look:") ||
      choice.source.startsWith("p3_38.mystery_box_corp_review:") ||
      choice.source.startsWith(
        "card_implementation.agenda_purge_runner_review:",
      )
    )
  )
    return false;
  const doneOptions = choice.options.filter(
    (option) =>
      optionPresentation(option) === "done" && option.selectable !== false,
  );
  const cardOptions = choice.options.filter(
    (option) => optionPresentation(option) !== "done",
  );
  return (
    doneOptions.length === 1 &&
    cardOptions.length > 0 &&
    cardOptions.every(
      (option) => option.selectable === false && Boolean(option.card),
    )
  );
}

export function cardChoiceReadonlyConfirmationOptionId(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): SelectionId | null {
  if (!cardChoiceIsReadonlyPrivateLook(choice)) return null;
  return (
    choice.options.find(
      (option) =>
        optionPresentation(option) === "done" && option.selectable !== false,
    )?.id ?? null
  );
}

export function cardChoiceUsesOrderedSelection(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  if (choice.kind !== "select_cards") return false;
  if (choice.selectionOrdering) return choice.selectionOrdering === "ordered";
  const minSelections = Math.max(0, Math.floor(choice.minSelections));
  const maxSelections = Math.max(
    minSelections,
    Math.floor(choice.maxSelections),
  );
  return (
    choice.kind === "select_cards" &&
    ((isDataFortReclamationHqChoice(choice) &&
      minSelections === 0 &&
      maxSelections > 0) ||
      (minSelections === maxSelections &&
        maxSelections > 1 &&
        isHiddenZoneOrderedCardChoiceSource(choice.source)))
  );
}

export function newBloodReorderTargetLabel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  selectionIndex: number,
): string | null {
  if (
    choice.kind !== "select_cards" ||
    !choice.source.startsWith("p3_58.new_blood_reorder")
  )
    return null;
  if (!Number.isInteger(selectionIndex) || selectionIndex < 0) return null;
  const targetOption = choice.options[selectionIndex];
  if (!targetOption) return null;
  const publicLabel =
    typeof targetOption.publicLabel === "string"
      ? targetOption.publicLabel.trim()
      : "";
  if (publicLabel) return normalizeVisibleTerms(publicLabel);
  const label = targetOption.label.trim();
  const parenthetical = /\(([^()]+)\)\s*$/.exec(label)?.[1]?.trim();
  if (parenthetical) return normalizeVisibleTerms(parenthetical);
  return `Zielslot ${selectionIndex + 1}`;
}

export function newBloodReorderTargetSequenceHint(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): string | null {
  if (
    choice.kind !== "select_cards" ||
    !choice.source.startsWith("p3_58.new_blood_reorder")
  )
    return null;
  const labels = choice.options
    .map((_, index) => newBloodReorderTargetLabel(choice, index))
    .filter((label): label is string => Boolean(label));
  if (labels.length === 0) return null;
  return `Wähle die ICE in Zielslot-Reihenfolge: ${labels.join(" -> ")}.`;
}

function isHiddenZoneReadableCardChoiceSource(source: string): boolean {
  return (
    source.startsWith("v098.arrange_stack_top2") ||
    source.startsWith("v1911.arrange_stack_top2") ||
    source.startsWith("v1911.corp_rd_arrange_top2") ||
    source.startsWith("v1922.corp_rd_arrange_top5") ||
    source.startsWith("corp.start_of_run_redirect.herman_reorder") ||
    source.startsWith("v1922.runner_stack_top5_choose_one_arrange_rest") ||
    source.startsWith("p3_37.runner_stack_top5_choose_one_arrange_rest")
  );
}

function isHiddenZoneOrderedCardChoiceSource(source: string): boolean {
  return (
    isHiddenZoneReadableCardChoiceSource(source) ||
    source.startsWith("p3_58.fortress_respecification") ||
    source.startsWith("p3_58.new_blood_reorder")
  );
}

export function shouldUseFieldCardChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  view: PlayerView,
): boolean {
  if (choice.kind !== "select_cards") return false;
  if (isDataFortReclamationRezChoice(choice)) return false;
  if (isHandDiscardChoice(choice)) return false;
  if (choice.source.startsWith("v1922.corp_archives_to_hq")) return false;
  if (choice.source.startsWith("corp.start_of_run_redirect.herman_reorder"))
    return false;
  if (
    choice.cardSearchPresentation ||
    choice.stackSearchResolution ||
    choice.source.includes("search_stack")
  )
    return false;
  const selectableOptions = choice.options.filter(
    (option) => option.selectable !== false,
  );
  if (selectableOptions.length === 0) return false;
  const auxiliaryOptionIds = new Set(
    fieldCardChoiceAuxiliaryOptions(choice).map((option) => option.id),
  );
  const cardOptions = selectableOptions.filter(
    (option) => !auxiliaryOptionIds.has(option.id),
  );
  if (cardOptions.length === 0)
    return isHqBottomCardChoice(choice) && auxiliaryOptionIds.size > 0;
  const fieldCards =
    isHqBottomCardChoice(choice) && view.side === "corp"
      ? view.own.gripOrHq
      : visibleFieldCards(view);
  return cardOptions.every((option) =>
    fieldCards.some((card) => fieldCardChoiceOptionTargetsCard(option, card)),
  );
}

export function fieldCardChoiceAuxiliaryOptions(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): NonNullable<PlayerView["pendingChoice"]>["options"] {
  if (isHqBottomCardChoice(choice))
    return choice.options.filter(
      (option) =>
        option.selectable !== false &&
        option.metadata?.optionKind === "overload_without_targets",
    );
  if (!choice.source.startsWith("card_implementation.scored_agenda_free_rez:"))
    return [];
  return choice.options.filter(
    (option) =>
      option.selectable !== false && optionPresentation(option) === "skip",
  );
}

export function isHqBottomCardChoice(
  choice: PlayerView["pendingChoice"] | null | undefined,
): choice is NonNullable<PlayerView["pendingChoice"]> & {
  presentationKey: "corp_hand_archive_hq";
} {
  return (
    choice?.kind === "select_cards" &&
    choice.side === "corp" &&
    choice.presentationKey === "corp_hand_archive_hq"
  );
}

export function isImmediateHqBottomCardChoice(
  choice: PlayerView["pendingChoice"] | null | undefined,
): boolean {
  return (
    isHqBottomCardChoice(choice) &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1
  );
}

export function fieldCardChoiceOptionsForCard(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
  view: PlayerView,
  card: Pick<VisibleCard, "instanceId">,
): NonNullable<PlayerView["pendingChoice"]>["options"] {
  if (!choice || !shouldUseFieldCardChoice(choice, view)) return [];
  return choice.options.filter(
    (option) =>
      option.selectable !== false &&
      fieldCardChoiceOptionTargetsCard(option, card),
  );
}

export function fieldCardChoiceOptionForCard(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
  view: PlayerView,
  card: Pick<VisibleCard, "instanceId">,
): NonNullable<PlayerView["pendingChoice"]>["options"][number] | null {
  return fieldCardChoiceOptionsForCard(choice, view, card)[0] ?? null;
}

function fieldCardChoiceOptionTargetsCard(
  option: NonNullable<PlayerView["pendingChoice"]>["options"][number],
  card: Pick<VisibleCard, "instanceId">,
): boolean {
  return (
    option.value === card.instanceId ||
    option.card?.instanceId === card.instanceId ||
    option.id === `card_${card.instanceId}`
  );
}

export function fieldCardChoiceInfo(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  selectedOptionIds: SelectionId[],
  locale: AppLocale | string = "de",
  cardPresentationsById?: PublicCardPresentationsById,
  view?: PlayerView,
): FieldCardChoiceInfo {
  const minSelections = Math.max(0, Math.floor(choice.minSelections));
  const maxSelections = Math.max(
    minSelections,
    Math.floor(choice.maxSelections),
  );
  const auxiliaryOptionIds = new Set(
    fieldCardChoiceAuxiliaryOptions(choice).map((option) => option.id),
  );
  const selectedCount = selectedOptionIds.filter(
    (optionId) =>
      !auxiliaryOptionIds.has(optionId) &&
      choice.options.some(
        (option) => option.id === optionId && option.selectable !== false,
      ),
  ).length;
  const exactSelection = minSelections === maxSelections;
  const canSubmit =
    selectedCount >= minSelections && selectedCount <= maxSelections;
  if (choice.presentationKey === "unique_cleanup") {
    const card = choice.options[0]?.card;
    if (!view || !card?.known) throw Error("unique_choice_context_missing");
    const title = requirePublicCardTitle(
      card.definitionId,
      cardPresentationsById,
      normalizeActionPresentationLocale(locale),
    );
    return {
      title: `${title} · Unique`,
      prompt: actionPresentationText(locale, "choiceUniqueFormat", {
        format: RULES_FORMAT_PRESENTATION[view.rulesFormatId].name,
      }),
      counterLabel: `${selectedCount}/${maxSelections}`,
      canSubmit,
      canClear: selectedCount > 0,
      submitLabel: actionPresentationText(locale, "choiceUniqueConfirm"),
      clearLabel: actionPresentationText(locale, "choiceClearSelection"),
    };
  }
  const install = runnerProgramInstallTrashChoiceInfo(
    choice,
    view,
    selectedOptionIds,
    locale,
    cardPresentationsById,
  );
  if (install)
    return {
      title: install.title,
      prompt: install.effectHint,
      counterLabel: install.question,
      canSubmit: canSubmit && install.canSubmit,
      canClear: selectedCount > 0,
      submitLabel: install.submitLabel,
      clearLabel: actionPresentationText(locale, "choiceClearSelection"),
    };
  return {
    title: actionPresentationText(
      locale,
      choice.presentationKey === "turn_start_order"
        ? "choiceTurnStartOrderTitle"
        : maxSelections === 1
          ? "choiceSelectFieldCard"
          : "choiceSelectFieldCards",
    ),
    prompt: choicePromptPresentationLabel(
      choice,
      locale,
      cardPresentationsById,
    ),
    counterLabel: exactSelection
      ? `${selectedCount}/${maxSelections}`
      : `${selectedCount}/${minSelections}-${maxSelections}`,
    canSubmit,
    canClear: selectedCount > 0,
    submitLabel:
      choice.presentationKey === "turn_start_order"
        ? actionPresentationText(locale, "choiceTriggerNextEffect")
        : selectedCount === 0 && minSelections === 0
          ? actionPresentationText(locale, "choiceApplyWithoutSelection")
          : actionPresentationText(locale, "choiceApplySelection"),
    clearLabel: actionPresentationText(locale, "choiceClearSelection"),
  };
}

function visibleFieldCards(view: PlayerView): VisibleCard[] {
  return [
    ...(view.own.rig ?? []),
    ...(view.opponent.rig ?? []),
    ...view.servers.flatMap(visibleServerCards),
    ...(view.run?.approachedIce ? [view.run.approachedIce] : []),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
  ];
}

export function runnerProgramInstallTrashChoiceInfo(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  view: PlayerView | undefined,
  selectedOptionIds: SelectionId[],
  locale: string = "de",
  presentations?: PublicCardPresentationsById,
): RunnerProgramInstallTrashChoiceInfo | null {
  if (!choice.source.startsWith("runner_program_trash_before_install:"))
    return null;
  if (!choice.programInstallMemory)
    throw Error("program_install_memory_missing");
  const selected = selectedOptionIds.map((id) => {
    const card = choice.options.find((option) => option.id === id)?.value;
    if (typeof card !== "string") throw Error("program_install_option_missing");
    return card;
  });
  const { requiredMemoryToFree, selectedMemoryFreed, hostOnCardId } =
    programInstallMemoryForSelection(choice.programInstallMemory, selected);
  const program = requirePublicCardTitle(
    choice.sourceCardDefinitionId,
    presentations,
    normalizeActionPresentationLocale(locale),
  );
  const required = requiredMemoryToFree > 0 || !!hostOnCardId;
  const empty = selectedOptionIds.length === 0;
  const missing = Math.max(0, requiredMemoryToFree - selectedMemoryFreed);
  if (hostOnCardId && !view) throw Error("program_install_host_view_missing");
  const target =
    hostOnCardId && view
      ? rigHostLabel(
          view,
          hostOnCardId,
          presentations,
          normalizeActionPresentationLocale(locale),
        )
      : undefined;
  const choosingTarget =
    !target && !!choice.programInstallMemory.daemonTargets && !selectedMemoryFreed;
  const memoryHint = choosingTarget
    ? "choiceSelectMemoryTarget"
    : required
      ? "choiceRigMemory"
      : "choiceInstallInMemory";
  return {
    title: actionPresentationText(locale, "choiceInstallProgram", { program }),
    question: required
      ? actionPresentationText(
          locale,
          choosingTarget
            ? "choiceOneMemoryTarget"
            : missing
              ? "choiceNeedMemory"
              : "choiceMemoryProgress",
          {
            selected: selectedMemoryFreed,
            required: requiredMemoryToFree,
            missing,
          },
        )
      : actionPresentationText(
          locale,
          empty ? "choiceInstallWithoutTrash" : "choiceApplySelection",
        ),
    effectHint: target
      ? actionPresentationText(locale, "choiceHostMemory", { target })
      : actionPresentationText(locale, memoryHint),
    submitLabel: actionPresentationText(
      locale,
      empty
        ? required
          ? "choiceDoNotInstall"
          : "choiceInstallWithoutTrash"
        : required
          ? "choiceConfirmMemory"
          : "choiceApplySelection",
    ),
    canSubmit: empty || missing === 0,
    requiredMemoryToFree,
    selectedMemoryFreed,
  };
}

export function breachProgressLabel(
  view: PlayerView,
  locale: AppLocale | string = "de",
): string | null {
  const breach = view.run?.breach;
  if (!breach) return null;
  const current = breach.currentIndex + 1;
  const knownTotal = breach.completed
    ? current
    : breach.currentIndex + breach.remainingCount;
  return actionPresentationText(locale, "runAccessProgress", {
    current,
    total: Math.max(current, knownTotal),
  });
}

export function breachHighlighterAccessHint(view: PlayerView): string | null {
  const run = view.run;
  const breach = run?.breach;
  if (
    !run ||
    !breach ||
    run.attackedServerId !== "rd" ||
    breach.currentIndex <= 0
  )
    return null;
  const highlighterCounters = corpHighlighterCounterAmount(view);
  if (highlighterCounters <= 1) return null;
  const current = breach.currentIndex + 1;
  const knownTotal = Math.max(
    current,
    breach.completed ? current : breach.currentIndex + breach.remainingCount,
  );
  return `Zusätzlicher F&E-Zugriff ${current} von ${knownTotal}: Die Korp hat ${highlighterCounters} Highlighter-Counter.`;
}

function corpHighlighterCounterAmount(view: PlayerView): number {
  const corpIdentity =
    view.side === "corp" ? view.own.identity : view.opponent.identity;
  const display = corpIdentity.counterDisplays?.find(
    (counter) =>
      counter.counterType === "highlighter" ||
      counter.id === "runner_virus_corp_highlighter",
  );
  return Math.max(0, Math.floor(display?.amount ?? 0));
}

export function activeRunIceInstanceId(view: PlayerView): string | null {
  const run = view.run;
  if (!run) return null;
  if (run.approachedIce?.instanceId) return run.approachedIce.instanceId;
  if (run.encounteredIce?.instanceId) return run.encounteredIce.instanceId;
  if (run.position?.kind !== "ice") return null;
  const server = view.servers.find(
    (candidate) => candidate.id === run.position?.serverId,
  );
  return server?.ice[run.position.iceIndex]?.instanceId ?? null;
}

export function runCurrentIceLabel(view: PlayerView): string | null {
  const position = view.run?.position;
  if (position?.kind !== "ice") return null;
  return `ICE ${position.iceIndex + 1}`;
}

function runCurrentIceTargetLabel(
  view: PlayerView,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  const iceLabel = runCurrentIceLabel(view);
  const activeIce = view.run?.encounteredIce ?? view.run?.approachedIce;
  const title = activeIce?.known
    ? (publicCardTitle(activeIce.definitionId, cardPresentationsById) ??
      activeIce.title)
    : null;
  if (title && iceLabel) return `${title} (${iceLabel})`;
  return title ?? iceLabel;
}

export function runPositionStatusLabel(
  view: PlayerView,
  locale: AppLocale | string = "de",
): string | null {
  const run = view.run;
  if (!run?.position) return null;
  if (run.position.kind === "server") {
    if (run.phase === "access")
      return actionPresentationText(locale, "runCurrentAccess");
    return actionPresentationText(locale, "runBeforeAccess");
  }
  const server = view.servers.find(
    (candidate) => candidate.id === run.position?.serverId,
  );
  const total = Math.max(run.position.iceIndex + 1, server?.ice.length ?? 0);
  const approachNumber = Math.max(1, total - run.position.iceIndex);
  const iceLabel = `ICE ${run.position.iceIndex + 1} (${approachNumber} von ${total})`;
  if (run.phase === "encounter_ice")
    return actionPresentationText(locale, "runCurrentEncounter", {
      ice: iceLabel,
    });
  if (run.phase === "approach_ice")
    return actionPresentationText(locale, "runCurrentApproach", {
      ice: iceLabel,
    });
  return actionPresentationText(locale, "runCurrentBeforeIce", {
    ice: iceLabel,
  });
}

export function runWindowStatusLabel(
  view: PlayerView,
  locale: AppLocale | string = "de",
): string | null {
  const run = view.run;
  const position = run?.position;
  if (!run || !position) return null;
  if (position.kind === "server")
    return run.phase === "access"
      ? actionPresentationText(locale, "runServerAccess")
      : actionPresentationText(locale, "runPreAccess");
  const server = view.servers.find(
    (candidate) => candidate.id === position.serverId,
  );
  const total = Math.max(position.iceIndex + 1, server?.ice.length ?? 0);
  const approachNumber = Math.max(1, total - position.iceIndex);
  const connector =
    normalizeActionPresentationLocale(locale) === "fr"
      ? "sur"
      : normalizeActionPresentationLocale(locale) === "en"
        ? "of"
        : "von";
  return `ICE ${position.iceIndex + 1} (${approachNumber} ${connector} ${total})`;
}

function preEncounterProgramInstallLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.type !== "install_card" ||
    action.payload?.preEncounterInstallSourceId === undefined
  )
    return null;
  const source = view.own.rig?.find(
    (card) => card.instanceId === action.payload!.preEncounterInstallSourceId,
  );
  if (!source?.known)
    throw Error("card_action_pre_encounter_install_source_missing");
  const program = view.own.gripOrHq.find(
    (card) => card.instanceId === action.payload?.cardId,
  );
  if (!program?.known)
    throw Error("card_action_pre_encounter_install_program_missing");
  const sourceTitle = publicCardTitle(
    source.definitionId,
    presentations,
    locale,
  );
  const programTitle = publicCardTitle(
    program.definitionId,
    presentations,
    locale,
  );
  if (!sourceTitle || !programTitle)
    throw Error("card_action_pre_encounter_install_presentation_missing");
  let hostTitle: string | undefined;
  if (action.payload?.hostOnCardId !== undefined) {
    const host = view.own.rig?.find(
      (card) => card.instanceId === action.payload!.hostOnCardId,
    );
    if (!host?.known)
      throw Error("card_action_pre_encounter_install_host_missing");
    hostTitle = publicCardTitle(host.definitionId, presentations, locale);
    if (!hostTitle)
      throw Error(
        "card_action_pre_encounter_install_host_presentation_missing",
      );
  }
  const mode = runnerProgramInstallContextLabel(action, locale, hostTitle);
  return `${sourceTitle}: ${programTitle} · ${mode}`;
}

export function runAwareActionButtonLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string {
  const playCost = installedCardPlayCostLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (playCost) return capabilityActionRunTargetLabel(action, playCost, locale);
  const preEncounterInstall = preEncounterProgramInstallLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (preEncounterInstall) return preEncounterInstall;
  const traceTarget = traceSuccessResourceTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (traceTarget)
    return `${actionButtonLabel(action, cardPresentationsById, locale)} (${traceTarget})`;
  const sacrifice = installedCardSacrificeActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (sacrifice) return sacrifice;
  const postPassCounters = postPassCounterActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (postPassCounters) return postPassCounters;
  const breaker = installedIcebreakerActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (breaker) return breaker;
  const repair = iceCounterRepairActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (repair) return repair;
  const archivesTarget = archivesRootInstallActionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (archivesTarget)
    return `${actionButtonLabel(action, cardPresentationsById, locale)} (${archivesTarget})`;
  const postPassLabel = postPassActionButtonLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (postPassLabel) return postPassLabel;
  const operationRezLabel = operationIceRezActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (operationRezLabel) return operationRezLabel;
  const rezTitle =
    action.type === "rez_ice" || action.type === "rez_card"
      ? visibleRezCardTitle(
          action,
          rezCardForAction(view, action),
          cardPresentationsById,
        )
      : null;
  if (rezTitle)
    return viewRezActionLabel(
      view,
      action,
      cardPresentationsById,
      locale,
      rezTitle,
    );
  if (
    action.type === "decline_rez" &&
    action.payload?.runRootRezPass === true &&
    view.timingPoint === "run.movement_rez_window" &&
    view.run?.phase === "movement" &&
    view.run.position
  ) {
    return actionPresentationText(
      locale,
      view.run.position.kind === "ice"
        ? "actionContinueToApproach"
        : "actionContinueToAccess",
    );
  }
  const maintenanceCard =
    action.type === "repair_card"
      ? visibleActionCards(view).find(
          (card) => card.instanceId === action.source,
        )
      : undefined;
  if (action.type === "repair_card" && !maintenanceCard?.known)
    throw new Error("card_action_maintenance_source_missing");
  const base = actionButtonLabel(
    action,
    cardPresentationsById,
    locale,
    maintenanceCard,
  );
  const target = installedIceActionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
    base,
  );
  if (target) return `${base} (${target})`;
  if (action.type === "repair_card") return base;
  if (locale !== "de")
    return localizedRunAwareActionButtonLabel(
      view,
      action,
      locale,
      cardPresentationsById,
    );
  if (action.payload?.runnerCostPenaltySupportContinuation === true)
    return paymentSupportContinuationLabel(action);
  if (!view.run) return base;
  const iceLabel = runCurrentIceLabel(view);
  if (action.type === "jack_out") {
    return iceLabel
      ? `Jack-out: an ${iceLabel} abbrechen`
      : "Jack-out: vor Zugriff abbrechen";
  }
  if (action.type === "continue_run") {
    if (action.payload?.encounterContinue === true) {
      if (base === "ICE passieren" && iceLabel) return `${iceLabel} passieren`;
      return iceLabel ? `${base} an ${iceLabel}` : base;
    }
    if (view.run.phase === "movement")
      return iceLabel
        ? `Weiterlaufen: zu ${iceLabel}`
        : "Weiterlaufen: zum Zugriff";
    if (view.run.phase === "approach_ice" && iceLabel)
      return `Annäherung an ${iceLabel} fortsetzen`;
  }
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    iceLabel &&
    action.payload?.iceId === activeRunIceInstanceId(view)
  ) {
    return `${base} gegen ${runCurrentIceTargetLabel(view, cardPresentationsById) ?? iceLabel}`;
  }
  return base;
}

function rezActionLabel(
  action: LegalAction,
  locale: AppLocale,
  title?: string,
): string {
  const payload = action.payload;
  const variant = payload?.variableRezKind;
  const amount = payload?.variableRezValue;
  const values = title ? { card: title } : {};
  if (variant === "x_strength" || variant === "paid_end_the_run_subroutines") {
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw new Error(
        "rez_action_presentation_invalid: missing variant amount",
      );
    return actionPresentationText(
      locale,
      variant === "x_strength"
        ? title
          ? "choiceRezCardWithX"
          : "actionRezWithX"
        : title
          ? "choiceRezCardWithEtr"
          : "actionRezWithEtr",
      { ...values, amount },
    );
  } else if (variant === "alternate_subtype") {
    const subtypes = payload?.selectedSubtypesAfterRez;
    if (typeof subtypes !== "string" || !subtypes)
      throw new Error("rez_action_presentation_invalid: missing rez subtypes");
    return actionPresentationText(
      locale,
      title ? "choiceRezCardAsSubtype" : "actionRezAsSubtype",
      {
        ...values,
        subtypes: subtypes.replaceAll(",", "/"),
      },
    );
  } else if (variant !== undefined) {
    throw new Error("rez_action_presentation_invalid: unknown rez variant");
  }
  return title
    ? actionPresentationText(locale, "actionRezCard", values)
    : actionPresentationText(locale, "actionRez");
}

function viewRezActionLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  title?: string,
): string {
  const payload = action.payload;
  let label = rezActionLabel(action, locale, title);
  const visibleTitle = (instanceId: unknown): string => {
    const card = visibleActionCards(view).find(
      (candidate) => candidate.instanceId === instanceId && candidate.known,
    );
    const name = card
      ? (publicCardTitle(card.definitionId, cardPresentationsById) ??
        card.title)
      : undefined;
    if (!name)
      throw new Error(
        "rez_action_presentation_invalid: missing visible source",
      );
    return name;
  };
  const donorId = payload?.iceRezDerezDonorIceId;
  if (donorId !== undefined) {
    const server = view.servers.find((candidate) =>
      candidate.ice.some((ice) => ice.instanceId === donorId),
    );
    if (!server)
      throw new Error("rez_action_presentation_invalid: missing donor server");
    const donor = `${visibleTitle(donorId)} (${localizedServerDisplayLabel(server.id, locale)})`;
    label = `${actionPresentationText(locale, "choiceDerezCard", { card: donor })}, ${label}`;
  }
  const sourceId =
    payload?.iceRezDerezSourceCardId ?? payload?.discountedRezSourceCardId;
  return sourceId === undefined ? label : `${visibleTitle(sourceId)}: ${label}`;
}

function localizedRunAwareActionButtonLabel(
  view: PlayerView,
  action: LegalAction,
  locale: Exclude<AppLocale, "de">,
  cardPresentationsById?: PublicCardPresentationsById,
): string {
  const base = actionButtonLabel(
    action,
    cardPresentationsById,
    locale,
    rezCardForAction(view, action),
  );
  if (!view.run) return base;
  const iceLabel = runCurrentIceLabel(view);
  if (action.type === "jack_out")
    return iceLabel
      ? actionPresentationText(locale, "runJackOutAtIce", { ice: iceLabel })
      : actionPresentationText(locale, "runJackOutBeforeAccess");
  if (action.type === "continue_run") {
    if (action.payload?.encounterContinue === true) {
      if (action.payload?.encounterPassIce === true && iceLabel)
        return actionPresentationText(locale, "runPassIce", { ice: iceLabel });
      return iceLabel
        ? actionPresentationText(locale, "runContinueToIce", { ice: iceLabel })
        : actionPresentationText(locale, "actionContinueRun");
    }
    if (view.run.phase === "movement")
      return iceLabel
        ? actionPresentationText(locale, "runContinueToIce", { ice: iceLabel })
        : actionPresentationText(locale, "runContinueToAccess");
    if (view.run.phase === "approach_ice" && iceLabel)
      return actionPresentationText(locale, "runContinueApproach", {
        ice: iceLabel,
      });
  }
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    iceLabel &&
    action.payload?.iceId === activeRunIceInstanceId(view)
  )
    return actionPresentationText(locale, "runActionAgainstIce", {
      action: base,
      ice: runCurrentIceTargetLabel(view, cardPresentationsById) ?? iceLabel,
    });
  return base;
}

export function actionButtonTone(
  view: PlayerView,
  action: LegalAction,
): ActionButtonTone {
  if (isRunnerRunAbortAction(view, action)) return "danger";
  if (isRunnerPayToContinueOnlyAction(view, action)) return "warning";
  if (isRunnerSubroutineResolutionAction(view, action)) return "danger";
  if (isUnnecessaryBreakerPumpAction(view, action)) return "warning";
  return "default";
}

function isRunnerPayToContinueOnlyAction(
  view: PlayerView,
  action: LegalAction,
): boolean {
  const run = view.run;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    action.side !== "runner" ||
    action.type !== "continue_run" ||
    action.payload?.encounterContinue !== true ||
    action.payload?.encounterWillEndRun !== false
  )
    return false;
  const payment =
    Number(action.payload?.payOrEndRunSubroutinePayment ?? 0) +
    Number(action.payload?.payOrTrashProgramSubroutinePayment ?? 0);
  if (!Number.isFinite(payment) || payment <= 0) return false;
  const paidIndexes = new Set([
    ...(action.payOrEndRunSubroutineIndexes ?? []),
    ...(action.payOrTrashProgramSubroutineIndexes ?? []),
  ]);
  const unbrokenSubroutineCount = Number(
    action.payload?.unbrokenSubroutineCount ?? 0,
  );
  return (
    Number.isInteger(unbrokenSubroutineCount) &&
    unbrokenSubroutineCount > 0 &&
    paidIndexes.size === unbrokenSubroutineCount
  );
}

function isRunnerRunAbortAction(
  view: PlayerView,
  action: LegalAction,
): boolean {
  return (
    Boolean(view.run) && action.side === "runner" && action.type === "jack_out"
  );
}

function isRunnerSubroutineResolutionAction(
  view: PlayerView,
  action: LegalAction,
): boolean {
  const run = view.run;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    action.side !== "runner" ||
    action.type !== "continue_run" ||
    action.payload?.encounterContinue !== true
  )
    return false;
  return /^Subroutinen auslösen\b/i.test(actionButtonLabel(action));
}

function isUnnecessaryBreakerPumpAction(
  view: PlayerView,
  action: LegalAction,
): boolean {
  const run = view.run;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    action.side !== "runner" ||
    action.type !== "pump_breaker"
  )
    return false;
  const activeIceId = activeRunIceInstanceId(view);
  if (!activeIceId || action.payload?.iceId !== activeIceId) return false;
  const breakerId = breakerIdFromAction(action);
  if (!breakerId) return false;
  const breaker = runnerRigForView(view).find(
    (card) => card.instanceId === breakerId,
  );
  if (!breaker) return false;
  const breakerStrength = visibleCardStrength(breaker);
  const iceStrength = visibleCardStrength(run.encounteredIce);
  return (
    breakerStrength !== null &&
    iceStrength !== null &&
    breakerStrength >= iceStrength
  );
}

function visibleCardStrength(
  card: Pick<VisibleCard, "strength"> | null | undefined,
): number | null {
  return typeof card?.strength === "number" && Number.isFinite(card.strength)
    ? card.strength
    : null;
}

export function runWindowActions(
  view: PlayerView,
  actions: LegalAction[],
): LegalAction[] {
  if (!view.run) return [];
  return actions.filter((action) => {
    if (action.type === "resolve_choice" && view.pendingChoice) return true;
    if (isAccessWindowAction(action)) return true;
    if (action.type === "continue_run" || action.type === "jack_out")
      return true;
    if (!action.timingPoint.startsWith("run.")) return false;
    if (action.type === "pump_breaker" || action.type === "break_subroutine")
      return action.payload?.iceId === activeRunIceInstanceId(view);
    return true;
  });
}

export function splitRunWindowActionsByServer(
  view: PlayerView,
  actions: LegalAction[],
): {
  currentServerActions: LegalAction[];
  otherServerRezActions: LegalAction[];
} {
  const currentServerActions: LegalAction[] = [];
  const otherServerRezActions: LegalAction[] = [];
  for (const action of actions) {
    if (
      view.run &&
      (action.type === "rez_ice" || action.type === "rez_card") &&
      action.payload?.rootRez === true &&
      typeof action.payload.serverId === "string" &&
      action.payload.serverId !== view.run.attackedServerId
    ) {
      otherServerRezActions.push(action);
    } else {
      currentServerActions.push(action);
    }
  }
  return { currentServerActions, otherServerRezActions };
}

function isAccessWindowAction(action: LegalAction): boolean {
  return (
    action.type === "access_card" ||
    action.timingPoint.startsWith("access.") ||
    (action.type === "activated_card_ability" &&
      action.payload?.cardImplementationAbilityTiming === "access_start")
  );
}

export function runWindowActionButtonLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string {
  if (locale !== "de")
    return runAwareActionButtonLabel(
      view,
      action,
      cardPresentationsById,
      locale,
    );
  if (action.payload?.runnerCostPenaltySupportContinuation === true)
    return paymentSupportContinuationLabel(action);
  const activeIceId = activeRunIceInstanceId(view);
  if (isSelfModifyingCodeAction(action)) {
    return "SMC: Programm suchen";
  }
  if (action.type === "continue_run" && view.run?.phase === "encounter_ice") {
    const base = actionButtonLabel(action, cardPresentationsById);
    if (/^Subroutinen auslösen\b/i.test(base)) return base;
  }
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    activeIceId &&
    action.payload?.iceId === activeIceId
  ) {
    return compactRunWindowBreakerLabel(
      view,
      action,
      cardPresentationsById,
      locale,
    );
  }
  return runAwareActionButtonLabel(view, action, cardPresentationsById, locale);
}

function paymentSupportContinuationLabel(action: LegalAction): string {
  const originalLabel = action.label.replace(
    /^Ohne weiteren Bank-Support fortfahren:\s*/i,
    "",
  );
  return originalLabel
    ? `Zahlung abschließen: ${originalLabel}`
    : "Zahlung abschließen";
}

export function runBreakerActionHint(
  view: PlayerView,
  runActions: LegalAction[],
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string | null {
  if (view.run?.phase !== "encounter_ice") return null;
  if (view.side !== "runner") {
    const visibleBreakers = visibleMatchingRunnerBreakers(view);
    if (visibleBreakers.length > 0)
      return actionPresentationText(
        locale,
        visibleBreakers.length === 1
          ? "runMatchingBreakerHint"
          : "runMatchingBreakersHint",
        {
          cards: `${visibleBreakers
            .slice(0, 2)
            .map(
              (card) =>
                publicCardTitle(
                  card.definitionId,
                  cardPresentationsById,
                  locale,
                ) ?? card.title,
            )
            .join(", ")}${visibleBreakers.length > 2 ? " …" : ""}`,
        },
      );
    return null;
  }
  if (
    hasLegalAction(runActions, "pump_breaker") ||
    hasLegalAction(runActions, "break_subroutine")
  )
    return null;
  const hasOpenSubroutines = runActions.some(
    (action) =>
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true &&
      typeof action.payload.unbrokenSubroutineCount === "number" &&
      action.payload.unbrokenSubroutineCount > 0,
  );
  return hasOpenSubroutines
    ? actionPresentationText(locale, "runNoBreakerActionHint")
    : null;
}

function compactRunWindowBreakerLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string {
  const breakerTitle = sourceCardTitleForAction(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  const breakerId = breakerIdFromAction(action);
  const instanceMarker = breakerId
    ? runnerRigCardInstanceMarker(runnerRigForView(view), breakerId)
    : null;
  const breakerLabel = [breakerTitle, instanceMarker].filter(Boolean).join(" ");
  if (action.type === "pump_breaker") {
    return `${breakerLabel ? `${breakerLabel} ` : ""}+${pumpBreakerStrengthAmount(action)} Stärke`;
  }
  const subroutineLabel = breakSubroutineTargetLabel(action);
  return `${breakerLabel ? `${breakerLabel}: ` : ""}${subroutineLabel}`;
}

export function runWindowActionInstanceDetail(
  view: PlayerView,
  action: LegalAction,
): string | null {
  if (action.type !== "pump_breaker" && action.type !== "break_subroutine")
    return null;
  const breakerId = breakerIdFromAction(action);
  if (!breakerId) return null;
  const runnerRig = runnerRigForView(view);
  const breaker = runnerRig.find((card) => card.instanceId === breakerId);
  if (!breaker?.known) return null;
  const instanceMarker = runnerRigCardInstanceMarker(runnerRig, breakerId);
  const lifecycleDetails = (breaker.lifecycleMarkers ?? []).map(
    (marker) => `${marker.label}: ${marker.detail}.`,
  );
  if (!instanceMarker && lifecycleDetails.length === 0) return null;
  const qualifiedTitle = `${breaker.title ?? "Installierte Karte"}${instanceMarker ? ` ${instanceMarker}` : ""}`;
  return [
    ...(instanceMarker
      ? [
          `${qualifiedTitle}: Diese Aktion verwendet genau diese installierte Karte.`,
        ]
      : []),
    ...lifecycleDetails,
  ].join(" ");
}

export function encounterBreakerActions(
  view: PlayerView,
  actions: LegalAction[],
): LegalAction[] {
  const activeIceId = activeRunIceInstanceId(view);
  const encounteredIce = view.run?.encounteredIce ?? null;
  const rigById = new Map(
    runnerRigForView(view).map((card) => [card.instanceId, card]),
  );
  return actions.filter((action) => {
    if (action.type !== "pump_breaker" && action.type !== "break_subroutine")
      return false;
    if (activeIceId && action.payload?.iceId !== activeIceId) return false;
    if (action.type === "break_subroutine") return true;
    const breakerId = breakerIdFromAction(action);
    if (!breakerId) return false;
    const breaker = rigById.get(breakerId);
    return breaker
      ? breakerMatchesEncounteredIce(breaker, encounteredIce)
      : false;
  });
}

function visibleMatchingRunnerBreakers(view: PlayerView): VisibleCard[] {
  const encounteredIce = view.run?.encounteredIce ?? null;
  return runnerRigForView(view)
    .filter((card) => card.known && Boolean(card.title))
    .filter(isVisibleIcebreaker)
    .filter((card) => breakerMatchesEncounteredIce(card, encounteredIce));
}

function runnerRigForView(view: PlayerView): VisibleCard[] {
  return view.side === "runner"
    ? (view.own.rig ?? [])
    : (view.opponent.rig ?? []);
}

export function runnerRigCardInstanceMarker(
  runnerRig: VisibleCard[],
  instanceId: string,
): string | null {
  const card = runnerRig.find(
    (candidate) => candidate.instanceId === instanceId,
  );
  const title = card?.known ? card.title?.trim() : undefined;
  if (!title) return null;
  const equalTitleCards = runnerRig.filter(
    (candidate) => candidate.known && candidate.title?.trim() === title,
  );
  if (equalTitleCards.length < 2) return null;
  const index = equalTitleCards.findIndex(
    (candidate) => candidate.instanceId === instanceId,
  );
  return index >= 0 ? `#${index + 1}` : null;
}

function breakerIdFromAction(action: LegalAction): string | null {
  if (typeof action.payload?.breakerId === "string")
    return action.payload.breakerId;
  return action.source !== "basic_action" && action.source !== "game_rule"
    ? action.source
    : null;
}

function breakerMatchesEncounteredIce(
  breaker: VisibleCard,
  encounteredIce: VisibleCard | null,
): boolean {
  if (!encounteredIce?.known) return true;
  const iceSubtypes = new Set(
    (encounteredIce.subtypes ?? []).map(normalizeBreakerSubtype),
  );
  if (iceSubtypes.size === 0) return true;
  const rulesText = normalizeBreakerRulesText(breaker.rulesText ?? "");
  if (/\bbreak\s+(?:1\s+)?ice\s+subroutine\b/.test(rulesText)) return true;
  if (
    iceSubtypes.has("sentry") &&
    /\bbreak\s+(?:1\s+)?sentry\s+subroutine\b/.test(rulesText)
  )
    return true;
  if (
    iceSubtypes.has("wall") &&
    /\bbreak\s+(?:1\s+)?wall\s+subroutine\b/.test(rulesText)
  )
    return true;
  if (
    iceSubtypes.has("code gate") &&
    /\bbreak\s+(?:1\s+)?code gate\s+subroutine\b/.test(rulesText)
  )
    return true;
  return false;
}

function isVisibleIcebreaker(card: VisibleCard): boolean {
  const subtypes = new Set((card.subtypes ?? []).map(normalizeBreakerSubtype));
  if (subtypes.has("icebreaker")) return true;
  return /\bbreak\s+(?:1\s+)?(?:ice|sentry|wall|code gate)\s+subroutine\b/.test(
    normalizeBreakerRulesText(card.rulesText ?? ""),
  );
}

function normalizeBreakerSubtype(value: string): string {
  return value.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeBreakerRulesText(value: string): string {
  return value.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

export function groupRunnerRigCards(
  cards: VisibleCard[],
  options: { includeEmptyProgramGroup?: boolean } = {},
): Array<{ key: string; label: string; cards: VisibleCard[] }> {
  const visibleRigCardIds = new Set(cards.map((card) => card.instanceId));
  const topLevelCards = cards.filter(
    (card) => !card.hostedOn || !visibleRigCardIds.has(card.hostedOn),
  );
  const groups = [
    {
      key: "program",
      label: "Programme",
      cards: topLevelCards.filter((card) => card.type === "program"),
    },
    {
      key: "hardware",
      label: "Hardware",
      cards: topLevelCards.filter((card) => card.type === "hardware"),
    },
    {
      key: "resource",
      label: "Ressourcen",
      cards: topLevelCards.filter((card) => card.type === "resource"),
    },
    {
      key: "other",
      label: "Sonstiges",
      cards: topLevelCards.filter(
        (card) =>
          card.type !== "program" &&
          card.type !== "hardware" &&
          card.type !== "resource",
      ),
    },
  ];
  return groups.filter(
    (group) =>
      group.cards.length > 0 ||
      (group.key === "program" && options.includeEmptyProgramGroup),
  );
}

export function runnerHostedCardsForHost(
  cards: VisibleCard[],
  hostCardId: string,
): VisibleCard[] {
  return cards.filter((card) => card.hostedOn === hostCardId);
}

export function runnerRigMemorySummary(
  view: PlayerView,
  owner: "own" | "opponent",
): { used: number; limit: number; text: string; ariaLabel: string } | null {
  const source = owner === "own" ? view.own : view.opponent;
  if (
    typeof source.memoryUsed !== "number" ||
    typeof source.memoryLimit !== "number"
  )
    return null;
  return {
    used: source.memoryUsed,
    limit: source.memoryLimit,
    text: `${source.memoryUsed}/${source.memoryLimit}`,
    ariaLabel: `MU ${source.memoryUsed} von ${source.memoryLimit}`,
  };
}

export function corpInstalledCardState(
  card: VisibleCard,
): "hidden" | "unrezzed" | "rezzed" | "known" {
  if (!card.known) return "hidden";
  if (card.rezzed === false) return "unrezzed";
  if (card.rezzed === true) return "rezzed";
  return "known";
}

export function showInstalledCorpState(
  serverId: PlayerView["servers"][number]["id"],
  laneKind: "ice" | "root",
): boolean {
  if (laneKind === "ice") return true;
  return serverId !== "archives";
}

export function hiddenCorpRootCardForOpponent(card: VisibleCard): VisibleCard {
  if (card.known) return card;
  return {
    instanceId: card.instanceId,
    known: false,
    rezzed: false,
    ...(typeof card.advancementCounters === "number"
      ? { advancementCounters: card.advancementCounters }
      : {}),
    ...(card.counterDisplays ? { counterDisplays: card.counterDisplays } : {}),
  };
}

export function corpRootCardsForDisplay(
  viewerSide: Side,
  serverId: PlayerView["servers"][number]["id"],
  cards: VisibleCard[],
): VisibleCard[] {
  if (serverId === "archives") return cards;
  const visibleCards =
    viewerSide === "runner" ? cards.map(hiddenCorpRootCardForOpponent) : cards;
  if (!isRemoteServerId(serverId)) return visibleCards;

  const agendasAndNodes: VisibleCard[] = [];
  const concealed: VisibleCard[] = [];
  const upgrades: VisibleCard[] = [];
  // Root cards arrive in installation order. The newest in each group goes on the left.
  for (const card of [...visibleCards].reverse()) {
    const open = card.known && (card.rezzed || card.publiclyExposedInRoot);
    if (open && card.type === "upgrade") upgrades.push(card);
    else if (open && (card.type === "asset" || card.type === "agenda"))
      agendasAndNodes.push(card);
    else concealed.push(card);
  }
  return [...agendasAndNodes, ...concealed, ...upgrades];
}

export function splitArchiveCardsForDisplay(
  viewerSide: Side,
  cards: VisibleCard[],
  totalArchivesCount: number,
): {
  faceupCards: VisibleCard[];
  facedownCards: VisibleCard[];
  facedownCount: number;
} {
  if (viewerSide === "runner") {
    const faceupCards = cards.filter((card) => card.known);
    return {
      faceupCards,
      facedownCards: [],
      facedownCount: Math.max(0, totalArchivesCount - faceupCards.length),
    };
  }

  const faceupCards = cards.filter((card) => card.rezzed === true);
  const facedownCards = cards.filter((card) => card.rezzed !== true);
  return {
    faceupCards,
    facedownCards,
    facedownCount: Math.max(
      facedownCards.length,
      totalArchivesCount - faceupCards.length,
    ),
  };
}
export function actionContextTitle(
  context: ActionContext,
  locale: AppLocale | string = "de",
): string {
  return actionPresentationText(
    locale,
    context.kind === "card" ? "contextSelectedCard" : "contextSelectedServer",
    {
      label:
        context.kind === "card"
          ? context.label
          : localizedServerDisplayLabel(
              context.label,
              normalizeActionPresentationLocale(locale),
            ),
    },
  );
}

export function choiceOptionPresentationTooltip(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  option: VisibleChoiceOption,
  locale: AppLocale | string = "de",
): string | undefined {
  if (choice.presentationKey !== "encounter_counter_subroutine")
    return undefined;
  switch (optionPresentation(option)) {
    case "use":
      return actionPresentationText(
        locale,
        "choiceEncounterAugmentationAddHint",
        { amount: encounterAugmentationAmount(choice) },
      );
    case "decline":
      return actionPresentationText(
        locale,
        "choiceEncounterAugmentationDeclineHint",
      );
    default:
      throw Error("choice_encounter_augmentation_option_presentation_missing");
  }
}

export function choiceOptionPresentationLabel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  option: VisibleChoiceOption,
  locale: AppLocale | string = "de",
  cardPresentationsById?: PublicCardPresentationsById,
  view?: PlayerView,
): string {
  if (
    isHqBottomCardChoice(choice) &&
    option.metadata?.optionKind === "overload_without_targets"
  )
    return actionPresentationText(locale, "choiceHqBottomOverloadZero");
  const normalizedLocale = normalizeActionPresentationLocale(locale);
  const metadata = option.metadata;
  const cardTitle =
    (option.card?.known
      ? publicCardTitle(
          option.card.definitionId,
          cardPresentationsById,
          normalizedLocale,
        )
      : undefined) ??
    metadata?.cardTitle ??
    option.card?.title;
  const numericValue =
    typeof option.value === "number"
      ? option.value
      : typeof metadata?.amount === "number"
        ? metadata.amount
        : Number.NaN;
  const creditLabel = (amount: number) =>
    actionPresentationNoun(locale, "credit", amount);
  const cardLabel = (amount: number) =>
    actionPresentationNoun(locale, "card", amount);
  const tagLabel = (amount: number) =>
    normalizedLocale === "de"
      ? amount === 1
        ? "Tag"
        : "Tags"
      : normalizedLocale === "fr"
        ? amount === 1
          ? "tag"
          : "tags"
        : amount === 1
          ? "tag"
          : "tags";
  const rezVariantLabel = (title: string): string => {
    const variant = metadata?.optionKind ?? "fixed";
    const [, rawAmount] = variant.split(":");
    const amount = Number(rawAmount);
    if (variant.startsWith("x_strength:") && Number.isFinite(amount))
      return actionPresentationText(locale, "choiceRezCardWithX", {
        card: title,
        amount,
      });
    if (
      variant.startsWith("paid_end_the_run_subroutines:") &&
      Number.isFinite(amount)
    )
      return actionPresentationText(locale, "choiceRezCardWithEtr", {
        card: title,
        amount,
      });
    if (variant.startsWith("alternate_subtype:") && metadata?.targetTitle)
      return actionPresentationText(locale, "choiceRezCardAsSubtype", {
        card: title,
        subtypes: metadata.targetTitle.replaceAll(",", "/"),
      });
    return actionPresentationText(locale, "choiceRezCard", { card: title });
  };

  switch (choice.presentationKey) {
    case "corp_stored_access_limit": {
      if (
        !metadata ||
        !["use", "decline"].includes(metadata.optionKind ?? "") ||
        typeof metadata.amount !== "number" ||
        !Number.isSafeInteger(metadata.amount) ||
        metadata.amount < 1 ||
        (metadata.targetServerId !== "hq" && metadata.targetServerId !== "rd")
      )
        throw Error("choice_stored_access_limit_option_invalid");
      return actionPresentationText(
        locale,
        metadata.optionKind === "use"
          ? "choiceStoredAccessLimitUse"
          : "choiceStoredAccessLimitDecline",
        {
          maximum: metadata.amount,
          server: localizedServerDisplayLabel(
            metadata.targetServerId,
            normalizedLocale,
          ),
        },
      );
    }
    case "unique_cleanup": {
      if (
        !cardTitle ||
        typeof metadata?.amount !== "number" ||
        !Number.isSafeInteger(metadata.amount) ||
        metadata.amount < 1
      )
        throw Error("unique_copy_presentation_missing");
      if (view && choice.side === "runner") {
        const rig = view.own.rig ?? [];
        const copy = rig.find((c) => c.instanceId === option.value);
        if (!copy?.known || copy.instanceId !== option.card?.instanceId)
          throw Error("unique_rig_copy_missing");
        const marker = runnerRigCardInstanceMarker(rig, copy.instanceId);
        if (!marker) throw Error("unique_rig_copy_marker_missing");
        const kind = metadata.optionKind;
        if (kind !== "unique_new" && kind !== "unique_existing" && kind !== "unique_copy")
          throw Error("unique_copy_kind_invalid");
        const label =
          kind === "unique_new"
            ? actionPresentationText(locale, "choiceUniqueNew")
            : kind === "unique_existing"
              ? actionPresentationText(locale, "choiceUniqueExisting")
              : cardTitle;
        const host = copy.hostedOn
          ? rigHostLabel(
              view,
              copy.hostedOn,
              cardPresentationsById,
              normalizedLocale,
            )
          : undefined;
        return [`${label} ${marker}`, host].filter(Boolean).join(" · ");
      }
      const key =
        metadata.optionKind === "unique_new"
          ? "choiceUniqueKeepNew"
          : metadata.optionKind === "unique_existing"
            ? "choiceUniqueKeepExisting"
            : "choiceUniqueKeepCopy";
      const label = actionPresentationText(locale, key, {
        card: cardTitle,
        amount: metadata.amount,
      });
      return metadata.targetServerId
        ? `${label} · ${localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale)}`
        : label;
    }
    case "generic_select_option":
      if (
        normalizedLocale === "de" &&
        choice.source === "corp.rez_ice_subtype" &&
        publicCardPresentation(
          choice.sourceCardDefinitionId,
          cardPresentationsById,
        )?.setId === "maintenance-window"
      ) {
        const label =
          typeof option.value === "string" &&
          maintenanceWindowGermanCardTerms.subtype[option.value];
        if (!label) throw Error("choice_rez_subtype_presentation_missing");
        return label;
      }
      if (
        option.card?.known &&
        option.value === option.card.instanceId &&
        cardTitle
      ) {
        return metadata?.sourceCardInstanceId &&
          metadata.targetCardInstanceId === option.card.instanceId
          ? `${cardTitle} (${metadata.sourceCardInstanceId})`
          : cardTitle;
      }
      break;
    case "corp_upgrade_exchange":
    case "corp_hq_upgrade_install":
    case "corp_score_draw_or_install":
    case "corp_scored_ice_install": {
      if (
        choice.presentationKey === "corp_score_draw_or_install" &&
        metadata?.optionKind === "draw"
      ) {
        const amount = metadata.amount;
        if (
          typeof amount !== "number" ||
          !Number.isSafeInteger(amount) ||
          amount < 1
        )
          throw Error("score_build_draw_presentation_missing");
        return actionPresentationText(locale, "choiceDrawCards", { amount });
      }
      const cost = metadata?.creditCost;
      if (
        cardTitle &&
        metadata?.targetServerId &&
        typeof cost === "number" &&
        Number.isSafeInteger(cost) &&
        cost >= 0
      ) {
        const server =
          metadata.targetServerId === "new_remote"
            ? actionPresentationText(locale, "choiceInstallLocationNewRemote")
            : localizedServerDisplayLabel(
                metadata.targetServerId,
                normalizedLocale,
              );
        const label = actionPresentationText(
          locale,
          "choiceInstallCardAtServerForCredits",
          {
            card: cardTitle,
            server,
            amount: cost,
            credits: creditLabel(cost),
          },
        );
        return !["corp_hq_upgrade_install", "corp_upgrade_exchange"].includes(
          choice.presentationKey,
        ) && metadata?.secondaryAmount !== undefined
          ? label +
              actionPresentationText(locale, "choiceReplaceRootPosition", {
                position: metadata.secondaryAmount,
              })
          : label;
      }
      return `[missing choice option: corp_scored_ice_install/${option.id}]`;
    }
    case "corp_archives_root_rez": {
      if (optionPresentation(option) === "decline")
        return actionPresentationText(locale, "choiceDoNotRez");
      const cost = metadata?.creditCost;
      if (
        optionPresentation(option) === "rez" &&
        cardTitle &&
        typeof cost === "number" &&
        Number.isSafeInteger(cost) &&
        cost >= 0
      )
        return actionPresentationText(locale, "choiceRezCardForCredits", {
          card: cardTitle,
          amount: cost,
          credits: creditLabel(cost),
        });
      return `[missing choice option: corp_archives_root_rez/${option.id}]`;
    }
    case "ice_reserve": {
      if (
        optionPresentation(option) === "decline" ||
        option.value === "decline"
      )
        return actionPresentationText(locale, "choicePass");
      const credits = metadata?.creditCost,
        server = metadata?.targetServerId;
      if (
        !cardTitle ||
        typeof credits !== "number" ||
        !Number.isSafeInteger(credits) ||
        credits < 0 ||
        typeof server !== "string"
      )
        throw Error("ice_reserve_choice_binding_missing");
      return actionPresentationText(locale, "choiceInstallIceReserve", {
        card: cardTitle,
        server: localizedServerDisplayLabel(server, normalizedLocale),
        credits,
      });
    }
    case "program_reserve":
      if (option.value === "decline")
        return actionPresentationText(locale, "choicePass");
      if (!cardTitle) throw Error("program_reserve_choice_title_missing");
      return actionPresentationText(locale, "choicePrepareProgramReserve", {
        card: cardTitle,
      });
    case "successful_run_tags_for_credits": {
      if (optionPresentation(option) === "decline")
        return actionPresentationText(locale, "choicePass");
      const tags = option.metadata?.tagAmount,
        credits = option.metadata?.creditAmount;
      if (
        optionPresentation(option) !== "take_tags" ||
        typeof tags !== "number" ||
        typeof credits !== "number" ||
        !Number.isSafeInteger(tags) ||
        tags <= 0 ||
        !Number.isSafeInteger(credits) ||
        credits <= 0
      )
        throw Error("choice_tag_credit_amount_missing");
      return actionPresentationText(locale, "choiceTakeTagsForCredits", {
        tags,
        credits,
        tagNoun: actionPresentationNoun(locale, "tag", tags),
        creditNoun: actionPresentationNoun(locale, "credit", credits),
      });
    }
    case "successful_run_credit_replacement":
      if (optionPresentation(option) === "access")
        return actionPresentationText(locale, "choiceAccessNormally");
      if (
        optionPresentation(option) === "gain_credits" &&
        Number.isSafeInteger(numericValue) &&
        numericValue > 0
      )
        return actionPresentationText(
          locale,
          "choiceGainCreditsInsteadOfAccess",
          {
            amount: numericValue,
            credits: creditLabel(numericValue),
          },
        );
      return `[missing choice option: successful_run_credit_replacement/${option.id}]`;
    case "corp_ice_rez_payment":
    case "trace_corp_payment":
      return cardTitle ?? option.label;
    case "corp_hand_archive_recovery":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choicePass");
      if (optionPresentation(option) === "recover")
        return actionPresentationText(locale, "choiceCorpHandArchiveRecovery", {
          credits: recoveryChoiceCreditCost(choice),
          creditUnit: creditLabel(recoveryChoiceCreditCost(choice)),
        });
      break;
    case "delayed_install_destination":
      if (optionPresentation(option) === "rig")
        return actionPresentationText(locale, "choiceInstallInMemory");
      if (cardTitle)
        return actionPresentationText(locale, "choiceInstallOnHost", {
          card: cardTitle,
        });
      break;
    case "successful_run_tag_toll": {
      const amount =
        optionPresentation(option) === "pay"
          ? metadata?.creditCost
          : metadata?.amount;
      if (
        typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount < 0
      )
        throw Error("choice_tag_toll_amount_missing");
      if (optionPresentation(option) === "pay")
        return actionPresentationText(locale, "choiceTagTollPay", {
          amount,
          credits: creditLabel(amount),
        });
      if (optionPresentation(option) === "take_tag")
        return actionPresentationText(locale, "choiceTagTollTake", {
          amount,
          tags: tagLabel(amount),
        });
      throw Error("choice_tag_toll_option_missing");
    }
    case "runner_draw_tax":
      if (optionPresentation(option) === "pay_credit")
        return actionPresentationText(locale, "choicePayOneCredit");
      if (optionPresentation(option) === "take_tag")
        return actionPresentationText(locale, "choiceTakeOneTag");
      break;
    case "runner_draw_tax_rez":
      if (optionPresentation(option) === "rez") {
        const amount = Number(metadata?.creditCost);
        if (Number.isFinite(amount) && amount >= 0)
          return actionPresentationText(locale, "choiceRezCardForCredits", {
            card:
              cardTitle ??
              requirePublicCardTitle(
                LEGACY_CHOICE_CARD_IDS.citySurveillance,
                cardPresentationsById,
                normalizedLocale,
              ),
            amount,
            credits: creditLabel(amount),
          });
      }
      break;
    case "access_ability":
      if (optionPresentation(option) === "pay") {
        const amount = Number(metadata?.creditCost);
        if (Number.isFinite(amount))
          return actionPresentationText(locale, "choicePayCredits", {
            amount,
            credits: creditLabel(amount),
          });
      }
      if (optionPresentation(option) === "use")
        return actionPresentationText(
          locale,
          metadata?.optionKind === "trash_source"
            ? "choiceUseAbilityAndTrashSource"
            : metadata?.optionKind === "tap_source"
              ? "choiceUseAbilityAndTapSource"
              : "choiceUseAbility",
        );
      break;
    case "printed_subroutine_draw":
      if (option.value === 0 && metadata?.amount === 0)
        return actionPresentationText(locale, "choiceDeclineDraw");
    // Both choice kinds use the Engine-bound exact draw amount.
    case "extra_draw":
      if (
        typeof option.value === "number" &&
        Number.isSafeInteger(option.value) &&
        option.value >= 0 &&
        metadata?.amount === option.value
      )
        return actionPresentationText(locale, "choiceDrawAmount", {
          amount: option.value,
          cards: actionPresentationNoun(locale, "card", option.value),
        });
      if (optionPresentation(option) === "draw")
        return actionPresentationText(locale, "choiceDrawAdditionalCard");
      break;
    case "pdca_damage_replacement": {
      const amount = Number(metadata?.amount ?? option.value);
      if (Number.isFinite(amount))
        return actionPresentationText(
          locale,
          amount === 0 ? "choiceReplaceNoDamage" : "choiceUsePdcaCounters",
          { amount },
        );
      break;
    }
    case "damage_replacement": {
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceDoNotReplace");
      const amount = Number(metadata?.amount ?? 1);
      if (
        metadata?.optionKind === "flatline_replacement_from_grip" ||
        metadata?.optionKind === "play_identity_donor"
      )
        return actionPresentationText(locale, "choicePlayCard", {
          card:
            cardTitle ??
            requirePublicCardTitle(
              LEGACY_CHOICE_CARD_IDS.identityDonor,
              cardPresentationsById,
              normalizedLocale,
            ),
        });
      if (metadata?.optionKind === "flatline_replacement_installed")
        return actionPresentationText(locale, "choiceTriggerCard", {
          card: cardTitle ?? "Card",
        });
      return actionPresentationText(locale, "choiceReplaceDamageWithTags", {
        amount,
        tags: tagLabel(amount),
      });
    }
    case "trash_prevention_targets":
      if (!cardTitle)
        throw new Error("trash_prevention_target_presentation_missing");
      return cardTitle;
    case "damage_prevention": {
      const kind = metadata?.optionKind;
      const amount = Number(metadata?.amount ?? 1);
      if (kind === "allow_meat_damage") {
        const creditCost = Number(metadata?.creditCost ?? 0);
        return actionPresentationText(locale, "choiceAllowMeatDamage", {
          creditsAmount: creditCost,
          credits: creditLabel(creditCost),
          damageAmount: amount,
        });
      }
      if (kind === "receive_tag")
        return actionPresentationText(locale, "choiceReceiveTag");
      if (kind === "allow_trash")
        return actionPresentationText(locale, "choiceAllowTrash");
      if (kind === "do_not_increase")
        return actionPresentationText(locale, "choiceDoNotIncrease");
      if (kind === "allow_prevention")
        return actionPresentationText(locale, "choiceAllowPrevention");
      if (kind === "cancel_prevention")
        return actionPresentationText(locale, "choiceCancelPrevention");
      if (
        kind === "select_protected_cards" &&
        metadata?.maintenanceSourceCardId &&
        typeof metadata.creditCost === "number"
      )
        return actionPresentationText(locale, "choiceProtectWithOverload", {
          card: cardTitle ?? "Card",
          credits: metadata.creditCost,
          creditUnit: creditLabel(metadata.creditCost),
        });
      if (kind === "select_protected_cards")
        return actionPresentationText(locale, "choiceSelectProtectedCards", {
          card: cardTitle ?? "Card",
        });
      if (
        kind === "prevent_tag" &&
        metadata?.tagAvoidanceDrawAmount !== undefined
      )
        return actionPresentationText(locale, "choiceAvoidTagTrashDraw", {
          card: cardTitle ?? "Card",
          draw: metadata.tagAvoidanceDrawAmount,
        });
      if (kind === "prevent_tag")
        return actionPresentationText(locale, "choicePreventTagsWithCard", {
          card: cardTitle ?? "Card",
          amount,
          tags: tagLabel(amount),
        });
      if (kind === "prevent_trash")
        return actionPresentationText(locale, "choicePreventTrashWithCard", {
          card: cardTitle ?? "Card",
          amount,
        });
      if (kind === "increase_damage")
        return actionPresentationText(locale, "choiceIncreaseDamageWithCard", {
          card: cardTitle ?? "Card",
          amount,
        });
      if (
        kind === "prevent_damage" &&
        metadata?.preventionSourceIndex !== undefined &&
        typeof metadata.creditCost === "number"
      )
        return actionPresentationText(
          locale,
          metadata.maintenanceSourceCardId
            ? metadata.creditCost === 0
              ? "choicePreventDamageMaintenanceFree"
              : "choicePreventDamageMaintenance"
            : "choicePreventDamagePaid",
          {
            card: cardTitle ?? "Card",
            amount,
            credits: metadata.creditCost,
            creditUnit: creditLabel(metadata.creditCost),
          },
        );
      if (kind === "prevent_damage")
        return actionPresentationText(locale, "choicePreventDamageWithCard", {
          card: cardTitle ?? "Card",
          amount,
        });
      return actionPresentationText(locale, "choiceDoNotPrevent");
    }
    case "investment_firm_redirect": {
      const amount = Number(option.value);
      if (amount === 0)
        return actionPresentationText(locale, "choiceDoNotRedirectCredits");
      if (Number.isFinite(amount))
        return actionPresentationText(locale, "choiceRedirectCredits", {
          amount,
          total: amount * 2,
          card: requirePublicCardTitle(
            LEGACY_CHOICE_CARD_IDS.investmentFirm,
            cardPresentationsById,
            normalizedLocale,
          ),
        });
      break;
    }
    case "black_ice_or_bad_publicity":
      if (optionPresentation(option) === "derez" && cardTitle)
        return actionPresentationText(locale, "choiceDerezCard", {
          card: cardTitle,
        });
      if (optionPresentation(option) === "bad_publicity")
        return actionPresentationText(locale, "choiceTakeBadPublicity", {
          amount: 2,
        });
      break;
    case "hidden_resource_after_meat_damage":
      if (cardTitle && Number.isFinite(numericValue))
        return actionPresentationText(locale, "choiceUseHiddenResource", {
          card: cardTitle,
          amount: numericValue,
          cards: cardLabel(numericValue),
        });
      break;
    case "advancement_placement": {
      const placements = metadata?.placements ?? [];
      const placementTitle = (placement: (typeof placements)[number]) => {
        if (!isCardDefinitionId(placement.definitionId))
          throw new Error("choice_placement_presentation_missing_definition");
        const title =
          publicCardTitle(
            placement.definitionId,
            cardPresentationsById,
            normalizedLocale,
          ) ?? placement.title;
        return placement.serverId && placement.rootPosition
          ? `${title} (${localizedServerDisplayLabel(placement.serverId, normalizedLocale)} · ${placement.rootPosition})`
          : title;
      };
      if (placements.length === 0)
        return actionPresentationText(locale, "choiceNoAdvancementCounters");
      if (placements.length === 1)
        return actionPresentationText(
          locale,
          "choicePlaceAdvancementCounters",
          {
            amount: placements[0]!.amount,
            target: metadata?.targetServerId
              ? `${placementTitle(placements[0]!)} (${localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale)})`
              : placementTitle(placements[0]!),
          },
        );
      if (placements.length === 2)
        return actionPresentationText(
          locale,
          "choicePlaceAdvancementCountersSplit",
          {
            firstAmount: placements[0]!.amount,
            firstTarget: placementTitle(placements[0]!),
            secondAmount: placements[1]!.amount,
            secondTarget: placementTitle(placements[1]!),
          },
        );
      return placements
        .map((placement) =>
          actionPresentationText(locale, "choicePlaceAdvancementCounters", {
            amount: placement.amount,
            target: placementTitle(placement),
          }),
        )
        .join(", ");
    }
    case "advancement_move": {
      if (
        metadata?.sourceTitle &&
        metadata.targetTitle &&
        Number.isFinite(numericValue)
      ) {
        if (
          !isCardDefinitionId(metadata.sourceDefinitionId) ||
          !isCardDefinitionId(metadata.targetDefinitionId)
        )
          throw new Error(
            "choice_advancement_move_presentation_missing_definition",
          );
        return actionPresentationText(locale, "choiceMoveAdvancementCounters", {
          amount: numericValue,
          source:
            publicCardTitle(
              metadata.sourceDefinitionId,
              cardPresentationsById,
              normalizedLocale,
            ) ?? metadata.sourceTitle,
          target:
            publicCardTitle(
              metadata.targetDefinitionId,
              cardPresentationsById,
              normalizedLocale,
            ) ?? metadata.targetTitle,
        });
      }
      return actionPresentationText(locale, "choiceNoAdvancementCounters");
    }
    case "corp_economy_credit_choice":
      if (optionPresentation(option) === "take_credit")
        return actionPresentationText(locale, "choiceTakeOneCredit");
      if (optionPresentation(option) === "corp_installed_economy_credit")
        return actionPresentationText(
          locale,
          "choicePlaceCreditsOnEconomyCard",
          {
            number: Number(metadata?.secondaryAmount ?? 1),
          },
        );
      break;
    case "expose_prevention":
      if (metadata?.optionKind === "rez" && cardTitle)
        return actionPresentationText(locale, "choiceRezCard", {
          card: cardTitle,
        });
      if (metadata?.optionKind === "prevent_expose" && cardTitle)
        return actionPresentationText(locale, "choicePreventExposeWithCard", {
          card: cardTitle,
        });
      break;
    case "start_run_redirect":
      if (
        metadata?.optionKind === "swap_rezzed_ice_between_forts_at_run_start"
      ) {
        const source = publicCardTitle(
          metadata.sourceDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        );
        const first = publicCardTitle(
          metadata.targetDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        );
        const second = publicCardTitle(
          metadata.exchangedDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        );
        if (
          !source ||
          !first ||
          !second ||
          !metadata.sourceServerId ||
          !metadata.targetServerId ||
          !Number.isSafeInteger(metadata.sourceIcePosition) ||
          Number(metadata.sourceIcePosition) < 0 ||
          !Number.isSafeInteger(metadata.targetIcePosition) ||
          Number(metadata.targetIcePosition) < 0 ||
          !Number.isSafeInteger(metadata.sourceRootPosition) ||
          Number(metadata.sourceRootPosition) < 0 ||
          !Number.isSafeInteger(metadata.creditCost) ||
          Number(metadata.creditCost) < 0
        )
          throw Error("run_start_ice_swap_presentation_binding_missing");
        return actionPresentationText(locale, "choiceRunStartIceSwap", {
          source,
          sourcePosition: metadata.sourceRootPosition! + 1,
          first: installedIceTargetPresentation(
            metadata.sourceServerId,
            metadata.sourceIcePosition!,
            first,
            normalizedLocale,
          ),
          second: installedIceTargetPresentation(
            metadata.targetServerId,
            metadata.targetIcePosition!,
            second,
            normalizedLocale,
          ),
          amount: metadata.creditCost!,
        });
      }
      if (metadata?.optionKind === "boost_other_fort_ice_at_run_start") {
        if (
          typeof metadata.sourceDefinitionId !== "number" ||
          typeof metadata.targetIceCount !== "number" ||
          typeof metadata.strengthBonus !== "number" ||
          !metadata.targetServerId ||
          typeof metadata.sourceIcePosition !== "number"
        )
          throw Error("run_start_strength_option_presentation_missing");
        const sourceTitle = publicCardTitle(
          metadata.sourceDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        );
        if (!sourceTitle)
          throw Error("run_start_strength_source_presentation_missing");
        return actionPresentationText(locale, "choiceRunStartOverload", {
          card: sourceTitle,
          count: metadata.targetIceCount,
          amount: metadata.strengthBonus,
          server: localizedServerDisplayLabel(
            metadata.targetServerId,
            normalizedLocale,
          ),
          position: metadata.sourceIcePosition + 1,
        });
      }
      if (optionPresentation(option) === "pass")
        return actionPresentationText(
          locale,
          choice.options.some(
            (o) =>
              o.metadata?.optionKind === "boost_other_fort_ice_at_run_start" ||
              o.metadata?.optionKind ===
                "swap_rezzed_ice_between_forts_at_run_start",
          )
            ? "choiceFinishRunStart"
            : "choiceDoNotRedirectRun",
        );
      if (cardTitle && optionPresentation(option) === "redirect")
        return actionPresentationText(locale, "choiceRedirectRunWithCard", {
          card: cardTitle,
        });
      if (cardTitle && optionPresentation(option) === "herman")
        return actionPresentationText(locale, "choiceReorderIceWithCard", {
          card: cardTitle,
        });
      if (cardTitle && metadata?.optionKind === "enforce_spend_cap")
        return actionPresentationText(locale, "choiceEnforceSpendCapWithCard", {
          card: cardTitle,
        });
      if (cardTitle && metadata?.optionKind === "rez_and_enforce_spend_cap")
        return actionPresentationText(
          locale,
          "choiceRezAndEnforceSpendCapWithCard",
          { card: cardTitle },
        );
      break;
    case "run_bit_spend":
      if (Number.isFinite(numericValue))
        return actionPresentationText(locale, "choiceRunBitAmount", {
          amount: numericValue,
        });
      break;
    case "playful_ai_split": {
      const creditsTaken = Number(metadata?.amount ?? option.value);
      const dice = Number(metadata?.secondaryAmount);
      if (Number.isFinite(creditsTaken) && Number.isFinite(dice))
        return actionPresentationText(locale, "choiceTakeCreditsSetAsideDice", {
          creditsTaken,
          credits: creditLabel(creditsTaken),
          dice,
          diceLabel:
            normalizedLocale === "de"
              ? dice === 1
                ? "Würfel"
                : "Würfel"
              : normalizedLocale === "fr"
                ? dice === 1
                  ? "dé"
                  : "dés"
                : dice === 1
                  ? "die"
                  : "dice",
        });
      break;
    }
    case "rez_or_trash_ice":
      if (cardTitle && metadata?.optionKind === "rez")
        return actionPresentationText(locale, "choiceRezCard", {
          card: cardTitle,
        });
      if (cardTitle && metadata?.optionKind === "trash")
        return actionPresentationText(locale, "choiceTrashCard", {
          card: cardTitle,
        });
      break;
    case "paid_source_return":
      if (optionPresentation(option) === "leave_in_heap")
        return actionPresentationText(locale, "choiceLeaveInHeap");
      if (optionPresentation(option) === "pay_1_return_to_grip")
        return actionPresentationText(locale, "choicePayOneReturnToGrip");
      break;
    case "counter_prevention":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceReceiveVirusCounter");
      if (cardTitle)
        return actionPresentationText(locale, "choicePayOneWithCard", {
          card: cardTitle,
        });
      break;
    case "corp_start_rez":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceDoNotRez");
      if (cardTitle) {
        const amount = Number(metadata?.creditCost);
        if (Number.isFinite(amount))
          return actionPresentationText(locale, "choiceRezCardForCredits", {
            card: cardTitle,
            amount,
            credits: creditLabel(amount),
          });
      }
      break;
    case "satellite_monitors":
      if (optionPresentation(option) === "use")
        return actionPresentationText(locale, "choiceResolveDiceSeries");
      break;
    case "incubator_transform": {
      const amount = Number(metadata?.amount ?? 0);
      if (metadata?.optionKind === "card" && cardTitle)
        return actionPresentationText(
          locale,
          "choiceDoubleVirusCounterOnCard",
          {
            card: cardTitle,
            amount,
          },
        );
      if (
        (metadata?.optionKind === "pox" || metadata?.optionKind === "fait") &&
        metadata.targetTitle
      )
        return actionPresentationText(locale, "choiceDoubleServerCounter", {
          counter: metadata.optionKind === "pox" ? "Pox" : "Fait",
          server: metadata.targetServerId
            ? localizedServerDisplayLabel(
                metadata.targetServerId,
                normalizedLocale,
              )
            : metadata.targetTitle,
          amount,
        });
      if (metadata?.optionKind === "shared_pool" && metadata.targetTitle)
        return actionPresentationText(locale, "choiceSharedCounter", {
          counter: metadata.targetTitle,
          amount,
        });
      break;
    }
    case "vacuum_link":
      if (optionPresentation(option) === "resume_from_rezzed_ice_back")
        return actionPresentationText(
          locale,
          "choiceContinueFromDesignatedIce",
        );
      if (optionPresentation(option) === "jack_out")
        return actionPresentationText(locale, "choiceJackOut");
      break;
    case "aardvark_rez":
      if (optionPresentation(option) === "rez_trash_worm")
        return actionPresentationText(locale, "choiceRezCard", {
          card: requirePublicCardTitle(
            LEGACY_CHOICE_CARD_IDS.aardvark,
            cardPresentationsById,
            normalizedLocale,
          ),
        });
      break;
    case "shuffle_grip":
      if (optionPresentation(option) === "shuffle_grip")
        return actionPresentationText(locale, "choiceShuffleRunnerGrip");
      break;
    case "gypsy_reveal":
      switch (metadata?.optionKind) {
        case "reveal_first":
          return actionPresentationText(locale, "choiceRevealFirstRdCard");
        case "reveal_next":
          return actionPresentationText(locale, "choiceRevealNextRdCard");
        case "agenda_to_hq_and_shuffle":
          return actionPresentationText(locale, "choiceAgendaToHqAndShuffle");
        case "shuffle_and_finish":
          return actionPresentationText(locale, "choiceShuffleAndFinish");
        case "finish":
          return actionPresentationText(locale, "choiceFinishEffect");
      }
      break;
    case "credit_loss_spend":
      if (Number.isFinite(numericValue))
        return actionPresentationText(locale, "choicePayCredits", {
          amount: numericValue,
          credits: creditLabel(numericValue),
        });
      break;
    case "rd_cut":
      if (Number.isFinite(numericValue))
        return actionPresentationText(locale, "choiceCutCards", {
          amount: numericValue,
          cards: cardLabel(numericValue),
        });
      break;
    case "jack_out_after_rez":
      if (optionPresentation(option) === "jack_out")
        return actionPresentationText(locale, "choiceJackOut");
      break;
    case "trace_base_link":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceDoNotUseBaseLink");
      if (cardTitle && Number.isFinite(numericValue))
        return actionPresentationText(locale, "choiceUseBaseLinkCard", {
          card: cardTitle,
          amount: numericValue,
        });
      break;
    case "trace_link_payment":
      if (Number.isSafeInteger(numericValue))
        return actionPresentationText(locale, "choicePayCredits", {
          amount: numericValue,
          credits: creditLabel(numericValue),
        });
      break;
    case "trace_post_bid_link": {
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceDoNotUsePostBidLink");
      const amount = Number(metadata?.postBidTraceLinkDelta);
      if (cardTitle && Number.isFinite(amount))
        return actionPresentationText(locale, "choiceUsePostBidLinkCard", {
          card: cardTitle,
          amount,
        });
      break;
    }
    case "on_play_remove_tags":
      if (
        typeof option.value !== "number" ||
        !Number.isSafeInteger(option.value) ||
        option.value < 0
      )
        throw Error("on_play_tag_choice_presentation_missing");
      return actionPresentationText(
        locale,
        option.value === 0 ? "choiceKeepTags" : "choiceRemoveTags",
        { amount: option.value },
      );
    case "reserve_trade":
      if (!cardTitle) throw Error("reserve_trade_title_missing");
      if (option.metadata?.optionKind === "sell") {
        const credits = option.metadata.creditAmount;
        if (!Number.isSafeInteger(credits) || credits! < 0)
          throw Error("reserve_trade_sale_amount_missing");
        return actionPresentationText(locale, "choiceSellReserveTrade", {
          card: cardTitle,
          credits: credits!,
        });
      }
      if (option.metadata?.optionKind === "keep")
        return actionPresentationText(locale, "choiceKeepReserveTrade", {
          card: cardTitle,
        });
      if (option.metadata?.optionKind === "return")
        return actionPresentationText(locale, "choiceReturnReserveTrade", {
          card: cardTitle,
        });
      if (option.metadata?.optionKind !== "install")
        throw Error("reserve_trade_option_invalid");
    // Every install variant uses the shared native install and payment presentation.
    case "runner_draw_install": {
      if (!view || !option.runnerInstallAction || !cardTitle)
        throw Error("runner_draw_install_presentation_binding_missing");
      const action = option.runnerInstallAction;
      const label = boardCardActionLabel(
        view,
        action,
        cardPresentationsById,
        normalizedLocale,
      );
      const credits = action.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
      return `${cardTitle}: ${label} · ${credits} ${creditLabel(credits)}`;
    }
    case "hosted_credit_withdrawal": {
      const amount = option.value;
      if (
        typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount < 0
      )
        throw Error("hosted_withdrawal_presentation_amount_invalid");
      return actionPresentationText(locale, "choiceHostedWithdrawal", {
        amount,
      });
    }
    case "normal_advance_reward": {
      if (
        !cardTitle ||
        !metadata?.targetServerId ||
        !Number.isSafeInteger(metadata.sourceRootPosition) ||
        !Number.isSafeInteger(metadata.amount) ||
        !Number.isSafeInteger(metadata.creditCost)
      )
        throw Error("choice_normal_advance_presentation_missing");
      return actionPresentationText(
        locale,
        optionPresentation(option) === "pay"
          ? "choiceNormalAdvancePay"
          : "choiceNormalAdvanceDecline",
        {
          card: cardTitle,
          server: localizedServerDisplayLabel(
            metadata.targetServerId,
            normalizedLocale,
          ),
          position: metadata.sourceRootPosition!,
          amount: metadata.amount!,
          cost: metadata.creditCost!,
          credits: creditLabel(metadata.creditCost!),
        },
      );
    }
    case "optional_trace":
      if (
        optionPresentation(option) === "trace" &&
        typeof metadata?.amount === "number"
      )
        return actionPresentationText(locale, "choiceOptionalTraceStart", {
          amount: metadata.amount,
        });
      if (optionPresentation(option) === "decline")
        return actionPresentationText(locale, "choiceOptionalTraceDecline");
      break;
    case "first_damage_draw":
    case "runner_installation_draw":
    case "normal_maintenance_draw":
      if (optionPresentation(option) === "draw")
        return actionPresentationText(locale, "choiceNormalMaintenanceDraw", {
          amount: normalMaintenanceDrawAmount(choice),
        });
      if (optionPresentation(option) === "decline")
        return actionPresentationText(locale, "choiceNormalMaintenanceDecline");
      break;
    case "encounter_strength_counter":
      if (optionPresentation(option) === "use")
        return actionPresentationText(locale, "choiceEncounterStrengthAdd", {
          strength: encounterAugmentationAmount(choice, "strength"),
          amount: encounterAugmentationAmount(choice),
        });
      if (optionPresentation(option) === "decline")
        return actionPresentationText(locale, "choiceEncounterStrengthDecline");
      break;
    case "encounter_counter_subroutine":
      if (optionPresentation(option) === "use")
        return actionPresentationText(
          locale,
          "choiceEncounterAugmentationAdd",
          { amount: encounterAugmentationAmount(choice) },
        );
      if (optionPresentation(option) === "decline")
        return actionPresentationText(
          locale,
          "choiceEncounterAugmentationDecline",
        );
      break;
    case "printed_subroutine_mode":
      if (optionPresentation(option) === "normal")
        return actionPresentationText(locale, "choicePrintedNormalMode");
      if (optionPresentation(option) === "maintenance")
        return actionPresentationText(locale, "choicePrintedMaintenanceMode");
      break;
    case "printed_subroutine_payment":
      if (optionPresentation(option) === "end_run")
        return actionPresentationText(locale, "choicePrintedEndRun");
      if (
        optionPresentation(option) === "pay" &&
        typeof metadata?.creditCost === "number"
      )
        return actionPresentationText(locale, "choicePayCredits", {
          amount: metadata.creditCost,
          credits: creditLabel(metadata.creditCost),
        });
      break;
    case "trace_start_boost":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceKeepTraceSource");
      if (cardTitle && typeof metadata?.amount === "number")
        return actionPresentationText(locale, "choiceTraceBoost", {
          card: cardTitle,
          amount: metadata.amount,
        });
      break;
    case "trace_start_reaction":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceContinueTrace");
      if (
        metadata?.optionKind === "link_bonus" &&
        cardTitle &&
        typeof metadata.amount === "number" &&
        Number.isSafeInteger(metadata.amount) &&
        metadata.amount > 0
      )
        return actionPresentationText(locale, "choiceTraceLinkOverload", {
          card: cardTitle,
          amount: metadata.amount,
        });
      if (metadata?.optionKind === "final_failure" && cardTitle)
        return actionPresentationText(locale, "choiceFailTraceWithCard", {
          card: cardTitle,
        });
      throw Error("trace_start_reaction_presentation_missing");
    case "trace_success_cancel":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceDoNotCancelTrace");
      if (cardTitle)
        return actionPresentationText(locale, "choiceCancelTraceWithCard", {
          card: cardTitle,
        });
      break;
    case "trace_corp_payment":
      return option.label;
    case "crash_draw":
      if (cardTitle && metadata?.optionKind === "trash")
        return actionPresentationText(locale, "choiceTrashCard", {
          card: cardTitle,
        });
      if (cardTitle && metadata?.optionKind === "top_of_stack")
        return actionPresentationText(locale, "choicePutCardOnTop", {
          card: cardTitle,
        });
      break;
    case "delayed_success":
      if (cardTitle)
        return actionPresentationText(locale, "choiceSelectIce", {
          card: cardTitle,
        });
      break;
    case "resource_trash_for_credits":
      if (optionPresentation(option) === "card")
        return cardTitle ?? option.label;
      break;
    case "free_rez_ice":
      if (cardTitle) return rezVariantLabel(cardTitle);
      break;
    case "security_purge_targets":
      if (metadata?.targetServerId) {
        const server =
          metadata.targetServerId === "archives"
            ? actionPresentationText(locale, "choiceInstallLocationArchives")
            : metadata.targetServerId === "new_remote"
              ? actionPresentationText(locale, "choiceInstallLocationNewRemote")
              : localizedServerDisplayLabel(
                  metadata.targetServerId,
                  normalizedLocale,
                );
        const variant = metadata.optionKind ?? "fixed";
        const amount = Number(variant.split(":")[1]);
        if (variant.startsWith("x_strength:") && Number.isFinite(amount))
          return actionPresentationText(
            locale,
            "choiceInstallIceAtServerWithX",
            {
              server,
              amount,
            },
          );
        if (
          variant.startsWith("paid_end_the_run_subroutines:") &&
          Number.isFinite(amount)
        )
          return actionPresentationText(
            locale,
            "choiceInstallIceAtServerWithEtr",
            {
              server,
              amount,
            },
          );
        if (variant.startsWith("alternate_subtype:") && metadata.targetTitle)
          return actionPresentationText(
            locale,
            "choiceInstallIceAtServerAsSubtype",
            {
              server,
              subtypes: metadata.targetTitle.replaceAll(",", "/"),
            },
          );
        return actionPresentationText(locale, "choiceInstallIceAtServer", {
          server,
        });
      }
      break;
  }
  switch (optionPresentation(option)) {
    case "keep":
      return actionPresentationText(locale, "choiceKeepHand");
    case "mulligan":
      return actionPresentationText(locale, "choiceMulligan");
    case "skip":
      return actionPresentationText(locale, "choiceSkip");
    case "done":
      return actionPresentationText(locale, "choiceDone");
    case "pass":
      return actionPresentationText(locale, "choicePass");
    case "decline":
      return actionPresentationText(locale, "choiceDecline");
  }
  const amount = optionBidAmount(option);
  if (amount !== undefined) {
    return actionPresentationText(locale, "choiceBid", {
      amount,
      credits: actionPresentationNoun(locale, "credit", amount),
    });
  }
  if (
    choice.presentationKey === "generic_bid_amount" &&
    typeof option.value === "number" &&
    Number.isFinite(option.value)
  ) {
    return new Intl.NumberFormat(normalizedLocale).format(option.value);
  }
  const serverId = optionServer(option);
  if (serverId) {
    return localizedServerDisplayLabel(
      serverId,
      normalizeActionPresentationLocale(locale),
    );
  }
  if (
    isHandDiscardChoice(choice) ||
    isHqBottomCardChoice(choice) ||
    (choice.kind === "select_cards" &&
      option.card?.known &&
      option.value === option.card.instanceId) ||
    optionPresentation(option) === "card"
  ) {
    return cardTitle ?? option.label;
  }
  if (choice.presentationKey && normalizedLocale !== "de")
    return `[missing choice option: ${choice.presentationKey}/${option.id}]`;
  return option.label;
}

function normalMaintenanceDrawAmount(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): number {
  const amount = choice.options.find((o) => optionPresentation(o) === "draw")
    ?.metadata?.amount;
  if (
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("choice_normal_maintenance_draw_amount_missing");
  return amount;
}

function encounterAugmentationAmount(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  key: "amount" | "strength" = "amount",
): number {
  const amount = choice.options.find((o) => optionPresentation(o) === "use")
    ?.metadata?.[key];
  if (
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("choice_encounter_augmentation_counter_amount_missing");
  return amount;
}

function recoveryChoiceCreditCost(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): number {
  const option = choice.options.find(
      (o) => optionPresentation(o) === "recover",
    ),
    cost = option?.metadata?.creditCost;
  if (
    !option ||
    !option.metadata ||
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost < 0 ||
    option.metadata.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    option.metadata.maintenanceSourceCardId !== choice.sourceCardInstanceId
  )
    throw Error("corp_access_recovery_presentation_price_unbound");
  return cost;
}

// These legacy choice kinds already name a specific card. Keep those
// public references independent of the language of their surrounding text.
export const SECURITY_PURGE_CARD_DEFINITION_ID = 428;

const LEGACY_CHOICE_CARD_IDS = {
  aardvark: 561,
  citySurveillance: 525,
  gypsyScheduleAnalyzer: 42,
  identityDonor: 170,
  incubator: 246,
  investmentFirm: 541,
  playfulAi: 316,
  pleaseDontChokeAnyone: 64,
  priorityRequisition: 424,
  satelliteMonitors: 25,
  worm: 286,
} as const;

export function choicePromptPresentationLabel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  locale: AppLocale | string = "de",
  cardPresentationsById?: PublicCardPresentationsById,
): string {
  const titleOf = (definitionId: CardDefinitionId | undefined) =>
    requirePublicCardTitle(
      definitionId,
      cardPresentationsById,
      normalizeActionPresentationLocale(locale),
    );
  if (
    choice.presentationKey === "generic_select_cards" &&
    cardChoiceUsesOrderedSelection(choice)
  )
    return actionPresentationText(locale, "choicePromptOrderedCards");
  switch (choice.presentationKey) {
    case "corp_upgrade_exchange":
      return actionPresentationText(locale, "choicePromptUpgradeExchange");
    case "corp_hq_upgrade_install":
      return actionPresentationText(
        locale,
        choice.minSelections === 0
          ? "choicePromptCorpHqUpgradeNext"
          : "choicePromptCorpHqUpgradeFirst",
      );
    case "corp_score_draw_or_install":
      return actionPresentationText(locale, "choicePromptCorpScoreBuild");
    case "corp_scored_ice_install":
      return actionPresentationText(locale, "choicePromptCorpScoredIceInstall");
    case "corp_archives_root_rez":
      return actionPresentationText(locale, "choicePromptCorpArchivesRootRez");
    case "corp_ice_rez_payment":
      return actionPresentationText(locale, "choicePromptCorpIceRezPayment");
    case "ice_reserve":
      return actionPresentationText(locale, "choicePromptIceReserve");
    case "program_reserve":
      return actionPresentationText(locale, "choicePromptProgramReserve");
    case "reserve_trade":
      return actionPresentationText(locale, "choicePromptReserveTrade");
    case "successful_run_tags_for_credits":
      return actionPresentationText(locale, "choicePromptTagsForCredits");
    case "successful_run_credit_replacement":
      return actionPresentationText(
        locale,
        "choicePromptSuccessfulRunCreditReplacement",
      );
    case "card_effect_discard_from_grip":
      return actionPresentationText(locale, "choicePromptHandDiscard");
    case "corp_hand_archive_discard":
      return actionPresentationText(
        locale,
        "choicePromptCorpHandArchiveDiscard",
      );
    case "corp_hand_archive_bottom":
      return actionPresentationText(
        locale,
        "choicePromptCorpHandArchiveBottom",
      );
    case "successful_run_tag_toll": {
      const metadata = choice.options[0]?.metadata;
      if (
        typeof metadata?.creditCost !== "number" ||
        typeof metadata.amount !== "number"
      )
        throw Error("choice_tag_toll_prompt_amount_missing");
      return actionPresentationText(locale, "choicePromptTagToll", {
        credits: metadata.creditCost,
        tags: metadata.amount,
        creditLabel: actionPresentationNoun(
          locale,
          "credit",
          metadata.creditCost,
        ),
        tagLabel: actionPresentationNoun(locale, "tag", metadata.amount),
      });
    }
    case "corp_stored_access_limit": {
      const m = choice.options[0]?.metadata;
      if (
        typeof m?.amount !== "number" ||
        !Number.isSafeInteger(m.amount) ||
        m.amount < 1 ||
        (m.targetServerId !== "hq" && m.targetServerId !== "rd") ||
        !choice.options.every(
          (o) =>
            o.metadata?.amount === m.amount &&
            o.metadata?.targetServerId === m.targetServerId,
        )
      )
        throw Error("choice_stored_access_limit_prompt_invalid");
      return actionPresentationText(locale, "choicePromptStoredAccessLimit", {
        maximum: m.amount,
        server: localizedServerDisplayLabel(
          m.targetServerId,
          normalizeActionPresentationLocale(locale),
        ),
      });
    }
    case "corp_root_to_hq": {
      const credits = choice.options[0]?.metadata?.creditCost;
      if (
        typeof credits !== "number" ||
        !Number.isSafeInteger(credits) ||
        credits < 0 ||
        !choice.options.every((o) => o.metadata?.creditCost === credits)
      )
        throw Error("choice_root_to_hq_cost_missing");
      return actionPresentationText(locale, "choicePromptCorpRootToHq", {
        credits,
      });
    }
    case "corp_hand_archive_hq":
      return actionPresentationText(
        locale,
        choice.maxSelections === 1
          ? "choicePromptCorpHandArchiveHqOne"
          : "choicePromptCorpHandArchiveHq",
        {
          count:
            choice.minSelections === choice.maxSelections
              ? choice.maxSelections
              : `${choice.minSelections}–${choice.maxSelections}`,
          confirm: isImmediateHqBottomCardChoice(choice)
            ? ""
            : actionPresentationText(locale, "choiceHqBottomConfirmHint"),
          pass:
            choice.minSelections === 0
              ? actionPresentationText(locale, "choiceHqBottomPassHint")
              : "",
        },
      );
    case "corp_hand_archive_recovery":
      return actionPresentationText(
        locale,
        "choicePromptCorpHandArchiveRecovery",
        {
          credits: recoveryChoiceCreditCost(choice),
          creditUnit: actionPresentationNoun(
            locale,
            "credit",
            recoveryChoiceCreditCost(choice),
          ),
        },
      );
    case "delayed_install_destination":
      return actionPresentationText(
        locale,
        "choicePromptDelayedInstallDestination",
        {
          card: titleOf(choice.sourceCardDefinitionId),
        },
      );
    case "run_start_exposure": {
      const quote = choice.runnerRunStartExposure;
      if (
        !quote ||
        quote.stateVersion !== choice.stateVersion ||
        quote.maxTargets !== choice.maxSelections ||
        !Number.isSafeInteger(quote.creditCost) ||
        quote.creditCost <= 0
      )
        throw Error("choice_run_start_exposure_presentation_missing");
      return actionPresentationText(locale, "choicePromptRunStartExposure", {
        count:
          quote.minTargets === quote.maxTargets
            ? quote.maxTargets
            : `${quote.minTargets}–${quote.maxTargets}`,
        credits: quote.creditCost,
      });
    }
    case "generic_select_cards":
      return actionPresentationText(locale, "choicePromptGenericSelectCards");
    case "unique_cleanup":
      return actionPresentationText(locale, "choicePromptUniqueCleanup");
    case "turn_start_order":
      return actionPresentationText(locale, "choicePromptTurnStartOrder");
    case "corp_draw_extra_then_bottom_one":
      return actionPresentationText(locale, "choicePromptCorpDrawBottomOne");
    case "scored_agenda_hq_shuffle_credits": {
      const presentation = choice.hqAgendaShuffleCreditsPresentation;
      if (
        !presentation ||
        !Number.isSafeInteger(presentation.creditPerAgendaPoint) ||
        presentation.creditPerAgendaPoint <= 0
      )
        return "[missing choice context: scored_agenda_hq_shuffle_credits]";
      return actionPresentationText(
        locale,
        "choicePromptScoredAgendaHqShuffleCredits",
        { rate: presentation.creditPerAgendaPoint },
      );
    }
    case "installed_breaker_strength_counter": {
      const context = readInstalledBreakerCounterSource(choice.source);
      if (!context)
        throw Error("installed_breaker_counter_presentation_binding_missing");
      return actionPresentationText(
        locale,
        "choicePromptInstalledBreakerCounter",
        { amount: context.amount },
      );
    }
    case "trash_installed_program":
      return actionPresentationText(
        locale,
        "choicePromptTrashInstalledProgram",
      );
    case "generic_bid_amount":
      return actionPresentationText(locale, "choicePromptGenericBidAmount");
    case "classic_runner_bid_without_base_link":
      return actionPresentationText(
        locale,
        "choicePromptClassicRunnerBidWithoutBaseLink",
      );
    case "generic_select_option":
      return actionPresentationText(locale, "choicePromptGenericSelectOption");
    case "on_play_remove_tags":
      return actionPresentationText(locale, "choicePromptOnPlayTags");
    case "runner_draw_install":
      return actionPresentationText(locale, "choicePromptRunnerDrawInstall");
    case "hosted_credit_withdrawal":
      return actionPresentationText(locale, "choicePromptHostedWithdrawal");
    case "normal_advance_reward":
      return actionPresentationText(locale, "choicePromptNormalAdvance");
    case "optional_trace":
      return actionPresentationText(locale, "choicePromptOptionalTrace");
    case "first_damage_draw":
      return actionPresentationText(locale, "choicePromptFirstDamageDraw", {
        amount: normalMaintenanceDrawAmount(choice),
      });
    case "runner_installation_draw":
      return actionPresentationText(
        locale,
        "choicePromptRunnerInstallationDraw",
        { amount: normalMaintenanceDrawAmount(choice) },
      );
    case "normal_maintenance_draw":
      return actionPresentationText(
        locale,
        "choicePromptNormalMaintenanceDraw",
        { amount: normalMaintenanceDrawAmount(choice) },
      );
    case "encounter_strength_counter":
      return actionPresentationText(locale, "choicePromptEncounterStrength", {
        strength: encounterAugmentationAmount(choice, "strength"),
        amount: encounterAugmentationAmount(choice),
      });
    case "encounter_counter_subroutine":
      return actionPresentationText(
        locale,
        "choicePromptEncounterAugmentation",
        { amount: encounterAugmentationAmount(choice) },
      );
    case "printed_subroutine_mode":
      return actionPresentationText(
        locale,
        "choicePromptPrintedSubroutineMode",
        { number: printedSubroutineModeNumber(choice) },
      );
    case "printed_subroutine_payment":
      return actionPresentationText(
        locale,
        "choicePromptPrintedSubroutinePayment",
      );
    case "generic_confirm":
      return actionPresentationText(locale, "choicePromptGenericConfirm");
    case "access_ability":
      return actionPresentationText(locale, "choicePromptAccessAbility");
    case "aardvark_rez":
      return actionPresentationText(locale, "choicePromptAardvarkRez", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.aardvark),
        target: titleOf(LEGACY_CHOICE_CARD_IDS.worm),
      });
    case "advancement_move":
      return actionPresentationText(locale, "choicePromptAdvancementMove");
    case "advancement_placement":
      return actionPresentationText(locale, "choicePromptAdvancementPlacement");
    case "black_ice_or_bad_publicity":
      return actionPresentationText(
        locale,
        "choicePromptBlackIceOrBadPublicity",
      );
    case "corp_economy_credit_choice":
      return actionPresentationText(
        locale,
        "choicePromptCorpEconomyCreditChoice",
      );
    case "corp_start_rez":
      return actionPresentationText(locale, "choicePromptCorpStartRez");
    case "counter_prevention":
      return actionPresentationText(locale, "choicePromptCounterPrevention");
    case "crash_draw":
      return actionPresentationText(locale, "choicePromptCrashDraw", {
        card: titleOf(choice.sourceCardDefinitionId),
      });
    case "credit_loss_spend":
      return actionPresentationText(locale, "choicePromptCreditLossSpend");
    case "damage_prevention":
      return actionPresentationText(
        locale,
        choice.options.some((o) => o.metadata?.optionKind === "allow_trash")
          ? "choicePromptTrashPrevention"
          : "choicePromptDamagePrevention",
      );
    case "trash_prevention_targets":
      return actionPresentationText(
        locale,
        "choicePromptTrashPreventionTargets",
      );
    case "damage_replacement":
      return actionPresentationText(locale, "choicePromptDamageReplacement");
    case "delayed_success": {
      const card = publicCardTitle(
        choice.sourceCardDefinitionId,
        cardPresentationsById,
        normalizeActionPresentationLocale(locale),
      );
      if (!card) return "[missing choice source: delayed_success]";
      return actionPresentationText(locale, "choicePromptDelayedSuccess", {
        card,
      });
    }
    case "expose_fort":
      return actionPresentationText(locale, "choicePromptExposeFort");
    case "expose_prevention":
      return actionPresentationText(locale, "choicePromptExposePrevention");
    case "printed_subroutine_draw":
      return actionPresentationText(locale, "choicePromptPrintedDraw");
    case "extra_draw":
      if (choice.options.every((o) => typeof o.value === "number"))
        return actionPresentationText(locale, "choicePromptDrawAmount");
      return actionPresentationText(locale, "choicePromptExtraDraw");
    case "free_rez_ice":
      return actionPresentationText(locale, "choicePromptFreeRezIce", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.priorityRequisition),
      });
    case "gypsy_reveal":
      return actionPresentationText(locale, "choicePromptGypsyReveal", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.gypsyScheduleAnalyzer),
      });
    case "hidden_resource_after_meat_damage":
      return actionPresentationText(
        locale,
        "choicePromptHiddenResourceAfterMeatDamage",
      );
    case "incubator_transform":
      return actionPresentationText(locale, "choicePromptIncubatorTransform", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.incubator),
      });
    case "investment_firm_redirect":
      return actionPresentationText(
        locale,
        "choicePromptInvestmentFirmRedirect",
        {
          amount: Math.max(0, choice.options.length - 1),
          card: titleOf(LEGACY_CHOICE_CARD_IDS.investmentFirm),
        },
      );
    case "jack_out_after_rez":
      return actionPresentationText(locale, "choicePromptJackOutAfterRez");
    case "paid_source_return":
      return actionPresentationText(locale, "choicePromptPaidSourceReturn");
    case "pdca_damage_replacement":
      return actionPresentationText(
        locale,
        "choicePromptPdcaDamageReplacement",
        {
          card: titleOf(LEGACY_CHOICE_CARD_IDS.pleaseDontChokeAnyone),
        },
      );
    case "playful_ai_split":
      return actionPresentationText(locale, "choicePromptPlayfulAiSplit", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.playfulAi),
      });
    case "rd_cut":
      return actionPresentationText(locale, "choicePromptRdCut");
    case "resource_trash_for_credits":
      return actionPresentationText(
        locale,
        "choicePromptResourceTrashForCredits",
      );
    case "review_card":
      return actionPresentationText(locale, "choicePromptReviewCard");
    case "review_installed_corp_cards":
      return actionPresentationText(
        locale,
        "choicePromptReviewInstalledCorpCards",
      );
    case "rez_or_trash_ice":
      return actionPresentationText(locale, "choicePromptRezOrTrashIce");
    case "run_bit_spend":
      return actionPresentationText(locale, "choicePromptRunBitSpend");
    case "runner_draw_tax":
      return actionPresentationText(locale, "choicePromptRunnerDrawTax", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.citySurveillance),
      });
    case "runner_draw_tax_rez":
      return actionPresentationText(locale, "choicePromptRunnerDrawTaxRez", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.citySurveillance),
      });
    case "satellite_monitors":
      return actionPresentationText(locale, "choicePromptSatelliteMonitors", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.satelliteMonitors),
      });
    case "security_purge_targets":
      return actionPresentationText(
        locale,
        "choicePromptSecurityPurgeTargets",
        {
          card: titleOf(SECURITY_PURGE_CARD_DEFINITION_ID),
        },
      );
    case "setup_mulligan":
      return actionPresentationText(locale, "choicePromptSetupMulligan");
    case "shuffle_grip": {
      const card = publicCardTitle(
        choice.sourceCardDefinitionId,
        cardPresentationsById,
        normalizeActionPresentationLocale(locale),
      );
      if (!card) return "[missing choice source: shuffle_grip]";
      return actionPresentationText(locale, "choicePromptShuffleGrip", {
        card,
      });
    }
    case "start_run_redirect":
      return actionPresentationText(
        locale,
        choice.options.some(
          (o) =>
            o.metadata?.optionKind ===
            "swap_rezzed_ice_between_forts_at_run_start",
        )
          ? "choicePromptRunStartEffects"
          : "choicePromptStartRunRedirect",
      );
    case "trace_base_link":
      return actionPresentationText(locale, "choicePromptTraceBaseLink");
    case "trace_start_boost":
      return actionPresentationText(locale, "choicePromptTraceStartBoost");
    case "trace_start_reaction":
      return actionPresentationText(locale, "choicePromptTraceStartReaction");
    case "trace_corp_payment":
      return actionPresentationText(locale, "choicePromptTraceCorpPayment");
    case "trace_link_payment": {
      const card = publicCardTitle(
        choice.sourceCardDefinitionId,
        cardPresentationsById,
      );
      if (!card) throw Error("trace_link_payment_source_missing");
      return actionPresentationText(locale, "choicePromptTraceLinkPayment", {
        card,
      });
    }
    case "trace_post_bid_link":
      return actionPresentationText(locale, "choicePromptTracePostBidLink");
    case "trace_success_cancel":
      return actionPresentationText(locale, "choicePromptTraceSuccessCancel");
    case "vacuum_link":
      return actionPresentationText(locale, "choicePromptVacuumLink", {
        card: titleOf(choice.sourceCardDefinitionId),
      });
    default:
      if (choice.presentationKey) {
        const exhaustivePresentationKey: never = choice.presentationKey;
        return exhaustivePresentationKey;
      }
      return choice.prompt;
  }
}

function isPriorityAction(action: LegalAction): boolean {
  if (BASE_ACTION_TYPES.has(action.type)) return true;
  if (DECISION_ACTION_TYPES.has(action.type)) return true;
  return (
    action.timingPoint.startsWith("run.") ||
    action.timingPoint.startsWith("access.")
  );
}

function objectBoundAction(action: LegalAction): boolean {
  if (action.type === "start_run") return false;
  return (
    serverRefsForAction(action).length > 0 ||
    ["advance_card", "score_agenda", "trash_resource"].includes(action.type)
  );
}

function isSelfModifyingCodeAction(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
): boolean {
  return (
    action.type === "trigger_ability" &&
    actionHasAbility(action, "self_modifying_code_install_program")
  );
}

function isApproachIceExposeAction(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
): boolean {
  return (
    action.type === "trigger_ability" &&
    (typeof action.payload?.approachIceExposeDecision === "string" ||
      typeof action.payload?.approachIceExposeViewDecision === "string")
  );
}

function isRemoveSpyCounterAction(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
): boolean {
  return (
    action.type === "trigger_ability" &&
    action.payload?.corpAbility === "remove_spy_counter"
  );
}

function isSuccessfulRunExtraRunDeclineAction(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
): boolean {
  return (
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "decline_successful_run_extra_run"
  );
}

function isRunnerStatusCounterRemovalAction(action: LegalAction): boolean {
  return (
    action.side === "runner" &&
    ((action.type === "trigger_ability" &&
      action.payload?.runnerAbility === "remove_runner_trace_counter") ||
      (action.type === "gain_credit" &&
        action.payload?.runnerAbility === "remove_crying_counter"))
  );
}

function sourceCardTitleForAction(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string | null {
  const sourceId =
    action.abilityRef?.sourceCardInstanceId ??
    (action.source !== "basic_action" && action.source !== "game_rule"
      ? action.source
      : undefined);
  if (!sourceId) return null;
  const sourceCard = visibleActionCards(view).find(
    (card) => card.instanceId === sourceId,
  );
  return sourceCard?.known
    ? (publicCardTitle(
        sourceCard.definitionId,
        cardPresentationsById,
        locale,
      ) ??
        sourceCard.title ??
        null)
    : null;
}

function cardRefsForAction(action: LegalAction): string[] {
  const refs = new Set<string>();
  if (action.source !== "basic_action" && action.source !== "game_rule")
    refs.add(action.source);
  const payload = action.payload ?? {};
  addStringRef(refs, payload.cardId);
  addStringRef(refs, payload.resourceId);
  addStringRef(refs, payload.breakerId);
  if (action.abilityRef?.sourceCardInstanceId)
    refs.add(action.abilityRef.sourceCardInstanceId);
  if (action.type !== "pump_breaker" && action.type !== "break_subroutine") {
    for (const requirement of action.targetRequirements) {
      if (requirement.sourceIceRef) refs.add(requirement.sourceIceRef);
    }
  }
  return Array.from(refs);
}

function serverRefsForAction(action: LegalAction): string[] {
  const refs = new Set<string>();
  const serverId = action.payload?.serverId;
  if (typeof serverId === "string") refs.add(serverId);
  for (const requirement of action.targetRequirements) {
    for (const allowedServer of requirement.allowedServers ?? [])
      refs.add(allowedServer);
  }
  return Array.from(refs);
}

function visibleActionCards(view: PlayerView): VisibleCard[] {
  return [
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    ...view.opponent.scoreArea,
    ...(view.opponent.rig ?? []),
    ...view.servers.flatMap(visibleServerCards),
    ...(view.run?.approachedIce ? [view.run.approachedIce] : []),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
    ...(view.run?.accessedCard ? [view.run.accessedCard] : []),
  ];
}

function addStringRef(refs: Set<string>, value: unknown): void {
  if (typeof value === "string" && value.trim()) refs.add(value);
}
