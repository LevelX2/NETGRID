"use client";

import {
  advanceChronicleTurnContext,
  initialChronicleTurnCursor,
  type ChronicleTurnContext,
  type ChronicleTurnCursor,
  isCardDefinitionId,
  type CardDefinitionId,
  type MatchEventId,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import { RailToggle } from "../game-board/RailToggle";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { ReadingPosition } from "../match-rail/reading-position";
import { useTranslations } from "use-intl/react";

import {
  chronicleAccessOutcomePlan,
  chronicleEventProjectionPlan,
  chronicleGroupLabel,
  chronicleItemBelongsToSystemSetup,
  chronicleStartTurnEffectGroupFromEvent,
  chronicleTurnGroupLabel,
  formatChronicleEffectItems,
  formatChronicleEvent,
  isISpySuccessfulRunFollowupPayload,
  shouldSuppressChronicleEventItem,
  type ChronicleContext,
  type ChronicleEventProjectionPlan,
  type ChronicleItem,
  type ChronicleTranslate,
  type ChronicleViewer,
} from "./chronicle";
import {
  chronicleRunGroupFromEvent,
  chronicleRunGroupLabel,
} from "./model/grouping";
import { chronicleSequencePresentation } from "./model/sequence-presentation";
import { chronicleDeliveries } from "./model/chronicle-deliveries";
import { coalesceAiPumpPresentationEvents } from "./model/ai-pump-presentation";
import { coalesceForcedRezTargetPresentationEvents } from "./model/forced-rez-presentation";
import { payloadHasAbility } from "../actions/action-payload";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../cards/public-card-presentation";
import {
  chronicleActionTypeBelongsToRunContext,
  chronicleAccessCompletesRun,
  chroniclePaymentSupportBelongsToRunPayload,
  chronicleRunnerAbilityBelongsToRunPayload,
  chronicleResolveChoiceBelongsToRunPayload,
  groupChronicleEntriesForRender,
  includeRunTurnHeaders,
  type ChronicleTurnGroup,
  orderChronicleEntriesForDisplay,
} from "./chronicle-grouping";
import { type DisplayVisibleCard } from "../cards/card-view-model";
import { catalogCardPresentationsFor } from "../catalog/catalog-card-presentations";
import type { CatalogLoadStatus } from "../catalog/catalog-types";
import {
  serverZoneIdentityIconKind,
  ZoneIdentityIcon,
} from "../game-board/ZoneFrame";
import {
  type CardDisplayMode,
  type CardLanguage,
  type ChronicleDetailMode,
} from "../settings/settings-model";
import {
  ChronicleEntry,
  type ChronicleEntryCardReference,
  type ChronicleGroupKind,
} from "./ChronicleEntry";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { compactTurnStartIncomeEntries } from "./turn-start-income";
import {
  ChronicleCardDetailContext,
  type ChronicleCardDetailRequests,
} from "./chronicle-card-detail-context";

type CatalogCardSummary = {
  catalogCardId: CardDefinitionId;
  title: string;
  type: string;
  subtypes: string[];
};

type CatalogCardDetail = CatalogCardSummary & {
  side: Side;
  setId: string;
  setName: string;
  collectorNumber: string;
  text: string;
  numeric: Record<string, number | null | undefined>;
  definitionId?: CardDefinitionId;
};

const CATALOG_NUMERIC_LABEL_KEYS = [
  "cost",
  "installCost",
  "memoryCost",
  "strength",
  "rezCost",
  "trashCost",
  "advancementRequirement",
  "agendaPoints",
] as const;

const LEGACY_CATALOG_LABELS: Record<string, string> = {
  "side.runner": "runner",
  "side.corp": "corp",
  "catalog.event": "Prep",
  "catalog.numeric.cost": "Kosten",
  "catalog.numeric.installCost": "Install",
  "catalog.numeric.memoryCost": "MU",
  "catalog.numeric.strength": "Stärke",
  "catalog.numeric.rezCost": "Rez",
  "catalog.numeric.trashCost": "Trashkosten",
  "catalog.numeric.advancementRequirement": "Benötigt",
  "catalog.numeric.agendaPoints": "Agenda",
};

const legacyCatalogTranslate: ChronicleTranslate = (key, values) =>
  `${LEGACY_CATALOG_LABELS[key] ?? key}${values?.value !== undefined ? ` ${values.value}` : ""}`;

function formatCatalogTerm(
  value: string,
  translate: ChronicleTranslate,
): string {
  const normalized = value.toLowerCase();
  if (normalized === "ice") return "ICE";
  if (normalized === "event") return translate("catalog.event");
  return value
    .replace(/[_-]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function formatCatalogTypeLine(
  card: Pick<CatalogCardSummary, "type" | "subtypes">,
  translate: ChronicleTranslate,
): string {
  const type = formatCatalogTerm(card.type, translate);
  const subtypes = card.subtypes
    .map((subtype) => formatCatalogTerm(subtype, translate))
    .join(" / ");
  return [type, subtypes].filter(Boolean).join(" - ");
}

function catalogSetDetailLabel(card: CatalogCardDetail): string {
  return [card.setName, card.collectorNumber].filter(Boolean).join(" #");
}

function catalogDetailLines(
  card: CatalogCardDetail,
  translate: ChronicleTranslate,
): string[] {
  const typeLine = [
    translate(`side.${card.side}`),
    formatCatalogTypeLine(card, translate),
  ]
    .filter(Boolean)
    .join(" · ");
  const setLine = catalogSetDetailLabel(card);
  const numberLine = CATALOG_NUMERIC_LABEL_KEYS.map((key) => {
    const value = card.numeric[key];
    return catalogNumericLabel(key, value, translate);
  })
    .filter(Boolean)
    .join(" · ");
  return [typeLine, setLine, numberLine].filter((line): line is string =>
    Boolean(line),
  );
}

function catalogNumericLabel(
  key: string,
  value: number | null | undefined,
  translate: ChronicleTranslate,
): string | null {
  if (value === null || value === undefined) return null;
  return translate(`catalog.numeric.${key}`, { value });
}

function payloadString(
  payload: Record<string, unknown>,
  key: string,
): string | null {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function payloadStringList(
  payload: Record<string, unknown>,
  key: string,
): string[] {
  const value = payload[key];
  if (!Array.isArray(value)) return [];
  return value.filter(
    (entry): entry is string => typeof entry === "string" && entry.length > 0,
  );
}

function payloadSide(
  payload: Record<string, unknown>,
  key: string,
): Side | null {
  const value = payload[key];
  return value === "runner" || value === "corp" ? value : null;
}

function payloadPositiveInteger(
  payload: Record<string, unknown>,
  key: string,
): number | null {
  const value = payload[key];
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

function revealedEventCardId(event: PublicGameEvent): CardDefinitionId | null {
  const cardId =
    event.publicPayload.cardDefinitionId ??
    event.publicPayload.sourceDefinitionId ??
    event.publicPayload.targetCardDefinitionId ??
    event.publicPayload.publicRevealDefinitionId ??
    event.publicPayload.priorityRequisitionTargetDefinitionId;
  return isCardDefinitionId(cardId) ? cardId : null;
}

function eventCardDetail(
  event: PublicGameEvent,
  detailsById: Record<string, CatalogCardDetail>,
): CatalogCardDetail | null {
  const cardId = revealedEventCardId(event);
  return cardId ? (detailsById[cardId] ?? null) : null;
}

// Resolve the uncompressed window. An anchor on a later receipt can also
// identify the preceding actions of that same uninterrupted turn.
function windowTurns(events: readonly PublicGameEvent[]) {
  const turns: Partial<Record<MatchEventId, Partial<ChronicleTurnContext>>> =
    {};
  let knownSide: Side | undefined;
  let cursor: ChronicleTurnCursor | undefined;
  let start = 0;
  for (const [index, event] of events.entries()) {
    const previous = events[index - 1];
    if (
      previous &&
      (previous.eventId + 1 !== event.eventId ||
        previous.stateVersionAfter !== event.stateVersionBefore)
    ) {
      cursor = undefined;
      knownSide = undefined;
      start = index;
    }
    const payload = event.publicPayload;
    if (event.type === "game_created" || payload.actionType === "game_created")
      cursor = initialChronicleTurnCursor();
    const turnNumber = payloadPositiveInteger(payload, "chronicleTurnNumber");
    const activeSide = payloadSide(payload, "chronicleTurnSide");
    if (turnNumber && activeSide) {
      cursor = { turnNumber, activeSide };
      for (let i = start; i < index; i++) {
        const earlier = events[i]!;
        const { context } = advanceChronicleTurnContext(cursor, earlier);
        if (context) turns[earlier.eventId] = context;
      }
    }
    if (cursor) {
      const next = advanceChronicleTurnContext(cursor, event);
      cursor = next.cursor;
      if (next.context) turns[event.eventId] = next.context;
    } else {
      if (knownSide && payload.actor)
        turns[event.eventId] = { turnSide: knownSide };
      if (payload.nextTurnSide) knownSide = payload.nextTurnSide;
    }
    if (cursor || payload.nextTurnSide) start = index + 1;
  }
  return turns;
}

export function chronicleContextByEventId(
  events: PublicGameEvent[],
  detailsById: Record<string, CatalogCardDetail>,
  options: {
    cardLanguage?: CardLanguage;
    cardPresentationsById?: PublicCardPresentationsById;
    translate?: ChronicleTranslate;
    projectionPlan?: ChronicleEventProjectionPlan;
    turnEvents?: readonly PublicGameEvent[];
  } = {},
): Record<MatchEventId, Omit<ChronicleContext, "side">> {
  const language = options.cardLanguage ?? "en";
  const cardPresentationsById = {
    ...catalogCardPresentationsFor(Object.values(detailsById)),
    ...options.cardPresentationsById,
  };
  const presentationDefinitionIds = new Set([
    ...Object.keys(cardPresentationsById)
      .map(Number)
      .filter(isCardDefinitionId),
    ...events.flatMap(publicChronicleCardDefinitionIds),
  ]);
  for (const definitionId of presentationDefinitionIds) {
    const title = publicCardTitle(
      definitionId,
      cardPresentationsById,
      language,
    );
    if (title)
      cardPresentationsById[definitionId] = {
        ...cardPresentationsById[definitionId],
        title,
      };
  }
  const turns = windowTurns(options.turnEvents ?? events);
  const projectionPlan =
    options.projectionPlan ??
    chronicleEventProjectionPlan(events, options.translate);
  return Object.fromEntries(
    events.map((event) => {
      const card = eventCardDetail(event, detailsById);
      const cardId = card?.catalogCardId ?? revealedEventCardId(event);
      const cardTitle =
        publicCardTitle(cardId ?? undefined, cardPresentationsById) ?? null;
      return [
        event.eventId,
        {
          cardPresentationsById,
          cardTitle,
          cardText: card?.text ?? null,
          cardType: card?.type ?? null,
          cardDetailLines: card
            ? catalogDetailLines(
                card,
                options.translate ?? legacyCatalogTranslate,
              )
            : [],
          agendaPoints:
            typeof card?.numeric.agendaPoints === "number"
              ? card.numeric.agendaPoints
              : null,
          turnNumber: turns[event.eventId]?.turnNumber ?? null,
          turnSide: turns[event.eventId]?.turnSide ?? null,
          actionUse: projectionPlan.actionUseByEventId[event.eventId] ?? null,
        },
      ];
    }),
  );
}

export function ChroniclePanel({
  rail,
  events,
  turnContextEvents = events,
  side,
  cardDetailsById,
  cardDetailRequests,
  cardPresentationsById,
  cardPresentationStatus = "ready",
  displayMode,
  detailMode,
  cardLanguage,
  onFocusCard,
}: {
  events: PublicGameEvent[];
  turnContextEvents?: PublicGameEvent[];
  side: ChronicleViewer;
  cardDetailsById: Record<string, CatalogCardDetail>;
  cardDetailRequests?: ChronicleCardDetailRequests;
  cardPresentationsById?: PublicCardPresentationsById;
  cardPresentationStatus?: CatalogLoadStatus;
  displayMode: CardDisplayMode;
  detailMode: ChronicleDetailMode;
  cardLanguage: CardLanguage;
  onFocusCard(card: DisplayVisibleCard): void;
  rail?: {
    header(description: string | undefined): ReactNode;
    collapsed: boolean;
    groups: [Set<string>, Dispatch<SetStateAction<Set<string>>>];
    reading: ReadingPosition;
  };
}) {
  const t = useTranslations("Chronicle");
  const translate = t as unknown as ChronicleTranslate;
  const [localCollapsed, setCollapsed] = useState(false);
  const collapsed = rail?.collapsed ?? localCollapsed;
  const localGroups = useState<Set<string>>(() => new Set());
  const [collapsedGroups, setCollapsedGroups] = rail?.groups ?? localGroups;
  const delivery = useMemo(
    () => chronicleDeliveries(events, turnContextEvents),
    [events, turnContextEvents],
  );
  const sequences = useMemo(
    () =>
      chronicleSequencePresentation(delivery.diagnostic ? [] : delivery.events),
    [delivery],
  );
  const entries = useMemo(() => {
    if (cardPresentationStatus !== "ready" || delivery.diagnostic) return [];
    const presentationEvents = coalesceAiPumpPresentationEvents(
      coalesceForcedRezTargetPresentationEvents(delivery.events),
    );
    const presentationTurnContextEvents =
      coalesceForcedRezTargetPresentationEvents(delivery.context);
    const projectionPlan = chronicleEventProjectionPlan(
      presentationTurnContextEvents,
      translate,
    );
    const projectEvent = (event: PublicGameEvent) =>
      sequences.present(
        projectionPlan.eventOverridesById[event.eventId] ?? event,
      );
    const contextByEventId = chronicleContextByEventId(
      presentationTurnContextEvents.map(projectEvent),
      cardDetailsById,
      {
        cardLanguage,
        translate,
        projectionPlan,
        turnEvents: delivery.context,
        ...(cardPresentationsById ? { cardPresentationsById } : {}),
      },
    );
    return chronicleEntriesWithRunGroups(
      presentationEvents.map(projectEvent),
      side,
      contextByEventId,
      cardDetailsById,
      projectionPlan.suppressedEventIds,
      chronicleAccessOutcomePlan(presentationEvents),
      translate,
    );
  }, [
    delivery,
    sequences,
    side,
    cardDetailsById,
    cardPresentationsById,
    cardPresentationStatus,
    translate,
    cardLanguage,
  ]);
  const groupedEntries = useMemo(
    () =>
      collapsed
        ? []
        : includeRunTurnHeaders(
            groupChronicleEntriesForRender(
              orderChronicleEntriesForDisplay(
                [
                  ...compactTurnStartIncomeEntries(entries, translate),
                ].reverse(),
              ),
            ),
          ),
    [collapsed, entries, translate],
  );
  const shownGroups = new Set<string>();
  const reading = rail?.reading;
  const description =
    collapsed && entries.length > 0
      ? t("panel.entryCount", { count: entries.length })
      : undefined;
  useLayoutEffect(
    () => reading?.restore(),
    [reading, groupedEntries, detailMode],
  );
  function toggleChronicleGroup(key: string) {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <section
      className={`section chroniclePanel ${collapsed ? "collapsed" : ""}`}
      data-testid="chronicle"
    >
      {rail ? (
        rail.header(description)
      ) : (
        <RailToggle
          panel="chronicle"
          collapsed={collapsed}
          label={collapsed ? t("panel.expand") : t("panel.collapse")}
          description={description}
          onToggle={() => setCollapsed((current) => !current)}
        />
      )}
      {!collapsed ? (
        <div className="chronicleList" ref={reading?.attach}>
          {cardPresentationStatus !== "ready" ? (
            <p
              className="meta"
              role={cardPresentationStatus === "error" ? "alert" : "status"}
            >
              {t(
                cardPresentationStatus === "error"
                  ? "panel.catalogLoadFailed"
                  : "panel.catalogLoading",
              )}
            </p>
          ) : delivery.diagnostic ? (
            <p
              className="meta"
              role="alert"
              data-chronicle-error={delivery.diagnostic.code}
            >
              {t("panel.historyConflict")}
            </p>
          ) : entries.length === 0 ? (
            <p className="meta">{t("panel.empty")}</p>
          ) : null}
          {cardPresentationStatus === "ready" &&
            sequences.diagnostics.map(
              ({ code, eventId, historyRevision }, index) => {
                const notice = code === "missing_start" || code === "step_gap";
                return (
                  <p
                    className="meta"
                    role={notice ? "status" : "alert"}
                    key={`${historyRevision}:${eventId}:${code}:${index}`}
                    data-chronicle-diagnostic={code}
                    data-chronicle-origin={`${historyRevision}:${eventId}`}
                  >
                    {t(
                      code === "missing_start"
                        ? "panel.sequenceStartMissing"
                        : code === "step_gap"
                          ? "panel.sequenceGap"
                          : "panel.sequenceInvalid",
                      { eventId },
                    )}
                  </p>
                );
              },
            )}
          {groupedEntries.map((group) => {
            const groupKey = group.groupInstanceKey;
            const groupRenderKey = `${groupKey}:${group.oldestItemId}`;
            const turnCollapsed =
              !!group.turn && collapsedGroups.has(group.turn.key);
            const groupCollapsed = collapsedGroups.has(groupKey);
            const runServerId = group.entries[0]?.runServerId;
            const hiddenByParent = group.kind === "run" && turnCollapsed;
            const entriesCollapsed = groupCollapsed || turnCollapsed;
            if (hiddenByParent) return null;
            const shouldRenderGroup = !shownGroups.has(groupKey);
            shownGroups.add(groupKey);
            return (
              <div
                className={`chronicleGroupBlock group-${group.kind} ${entriesCollapsed ? "entriesCollapsed" : ""}`}
                key={groupRenderKey}
              >
                {shouldRenderGroup ? (
                  <button
                    className={`chronicleGroup ${group.kind} ${groupCollapsed ? "collapsed" : ""}`}
                    type="button"
                    aria-expanded={!groupCollapsed}
                    aria-label={t(
                      groupCollapsed
                        ? "panel.expandGroup"
                        : "panel.collapseGroup",
                      { group: group.label },
                    )}
                    onClick={() => toggleChronicleGroup(groupKey)}
                  >
                    {group.kind === "run" && runServerId ? (
                      <ZoneIdentityIcon
                        side="corp"
                        kind={serverZoneIdentityIconKind(runServerId)}
                        label={group.label}
                        className="chronicleRunServerIcon"
                      />
                    ) : null}
                    <span>{group.label}</span>
                    {groupCollapsed ? (
                      <ChevronDown size={13} />
                    ) : (
                      <ChevronUp size={13} />
                    )}
                  </button>
                ) : null}
                {!entriesCollapsed
                  ? group.entries.map((entry) => (
                      <ChronicleCardDetailContext.Provider
                        key={entry.item.id}
                        value={cardDetailRequests ?? null}
                      >
                        <ChronicleEntry
                          item={entry.item}
                          card={entry.card}
                          cardReferences={entry.cardReferences}
                          displayMode={displayMode}
                          detailMode={detailMode}
                          groupKind={entry.groupKind}
                          onFocusCard={onFocusCard}
                          details={
                            entry.incomeDetails ? (
                              <details className="chronicleIncomeDetails">
                                <summary>
                                  {translate("entry.turnStartIncomeDetails", {
                                    count: entry.incomeDetails.length,
                                  })}
                                </summary>
                                <div className="chronicleIncomeDetailsList">
                                  {entry.incomeDetails.map((detail) => (
                                    <ChronicleEntry
                                      key={detail.item.id}
                                      item={detail.item}
                                      card={detail.card}
                                      cardReferences={detail.cardReferences}
                                      displayMode={displayMode}
                                      detailMode={detailMode}
                                      groupKind={detail.groupKind}
                                      onFocusCard={onFocusCard}
                                    />
                                  ))}
                                </div>
                              </details>
                            ) : undefined
                          }
                        />
                      </ChronicleCardDetailContext.Provider>
                    ))
                  : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

type GroupedEntry = {
  event: PublicGameEvent;
  card: CatalogCardDetail | null;
  cardReferences: ChronicleEntryCardReference[];
  item: ChronicleItem;
  groupLabel: string;
  groupKind: ChronicleGroupKind;
  groupInstanceKey: string;
  runServerId: string | null;
  actionType: string;
  actionDebtAdded: number | null;
  turn: ChronicleTurnGroup | null;
};

function chronicleEntriesWithRunGroups(
  events: PublicGameEvent[],
  side: ChronicleViewer,
  contextByEventId: Record<MatchEventId, Omit<ChronicleContext, "side">>,
  cardDetailsById: Record<string, CatalogCardDetail>,
  projectionSuppressedEventIds: ReadonlySet<MatchEventId>,
  accessOutcomePlan: ReturnType<typeof chronicleAccessOutcomePlan>,
  translate: ChronicleTranslate,
): GroupedEntry[] {
  const entries: GroupedEntry[] = [];
  const runOpenings = chronicleRunOpenings(events);
  let activeRun: ReturnType<typeof chronicleRunGroupFromEvent> = null;
  let partialTurn = 0;
  let runEndPending = false;

  for (const [eventIndex, event] of events.entries()) {
    const actionType =
      payloadString(event.publicPayload, "actionType") ?? event.type;
    const actor = payloadSide(event.publicPayload, "actor");
    const turnNumber = contextByEventId[event.eventId]?.turnNumber ?? null;
    const turnSide = contextByEventId[event.eventId]?.turnSide ?? actor;
    if (
      runEndPending &&
      !chronicleActionContinuesCompletedRun(event, actionType)
    ) {
      activeRun = null;
      runEndPending = false;
    }
    const start = runOpenings.get(event);
    if (start) {
      activeRun = start;
      runEndPending = false;
    }
    const run =
      start ??
      (activeRun && chronicleEventBelongsToActiveRun(event, actionType)
        ? activeRun
        : null);
    const eventItem = formatChronicleEvent(event, side, {
      ...(contextByEventId[event.eventId] ?? {}),
      omitTurnActorPrefix: true,
      runServerLabel: run?.target ?? null,
      accessContext:
        accessOutcomePlan.accessContextByOutcomeEventId[event.eventId] ?? null,
      translate,
    });
    const effectItems = formatChronicleEffectItems(
      event,
      side,
      contextByEventId[event.eventId]?.cardPresentationsById,
      translate,
      {
        ...(contextByEventId[event.eventId] ?? {}),
        omitTurnActorPrefix: true,
      },
    );
    const items =
      shouldSuppressChronicleEventItem(event, projectionSuppressedEventIds) ||
      accessOutcomePlan.suppressedAccessEventIds.has(event.eventId)
        ? effectItems
        : [eventItem, ...effectItems];
    for (const item of items) {
      const card = item.cardDefinitionId
        ? (cardDetailsById[item.cardDefinitionId] ?? null)
        : eventCardDetail(event, cardDetailsById);
      const belongsToSystemSetup = chronicleItemBelongsToSystemSetup(item);
      const startTurnEffectGroup = chronicleStartTurnEffectGroupFromEvent(
        event,
        turnNumber,
        item,
        translate,
      );
      const owner = startTurnEffectGroup?.kind ?? turnSide;
      const offset = startTurnEffectGroup ? 1 : 0;
      const turn: ChronicleTurnGroup | null =
        belongsToSystemSetup || !owner
          ? null
          : {
              side: owner,
              key: `turn:${owner}:${turnNumber === null ? `window-${partialTurn + offset}` : turnNumber + offset}`,
              label:
                startTurnEffectGroup?.label ??
                chronicleTurnGroupLabel(owner, turnNumber, translate),
            };
      const itemRun = belongsToSystemSetup || startTurnEffectGroup ? null : run;
      const groupKind = belongsToSystemSetup
        ? "system"
        : itemRun
          ? "run"
          : (turn?.side ?? "neutral");
      const groupLabel = itemRun
        ? chronicleRunGroupLabel(itemRun, translate)
        : (turn?.label ?? chronicleGroupLabel(item));
      entries.push({
        event,
        card,
        cardReferences:
          item.visibility === "redacted"
            ? []
            : publicChronicleCardDefinitionIds(event).flatMap(
                (definitionId) => {
                  const title = publicCardTitle(
                    definitionId,
                    contextByEventId[event.eventId]?.cardPresentationsById,
                  );
                  if (!title) return [];
                  const referencedCard = cardDetailsById[definitionId] ?? null;
                  return [
                    {
                      cardDefinitionId: definitionId,
                      title,
                      card: referencedCard,
                      cardDetailLines: referencedCard
                        ? catalogDetailLines(referencedCard, translate)
                        : [],
                    },
                  ];
                },
              ),
        item,
        groupLabel,
        groupKind,
        turn,
        groupInstanceKey:
          itemRun?.key ??
          turn?.key ??
          (belongsToSystemSetup ? "system" : `neutral:${item.category}`),
        runServerId: itemRun?.serverId ?? null,
        actionType,
        actionDebtAdded: payloadPositiveInteger(
          event.publicPayload,
          "actionDebtAdded",
        ),
      });
    }

    if (event.publicPayload.nextTurnSide) {
      activeRun = null;
      partialTurn++;
      runEndPending = false;
    } else if (chronicleActionCompletesRun(event, actionType))
      runEndPending = true;
  }

  return entries;
}

/** Only adjacent support receipts immediately before a real start share its control. */
function chronicleRunOpenings(events: readonly PublicGameEvent[]) {
  type Run = NonNullable<ReturnType<typeof chronicleRunGroupFromEvent>>;
  const openings = new Map<PublicGameEvent, Run>();
  for (const [index, event] of events.entries()) {
    const run = chronicleRunGroupFromEvent(event);
    if (!run) continue;
    openings.set(event, run);
    let next = event;
    for (let i = index - 1; i >= 0; i--) {
      const previous = events[i]!;
      if (
        previous.eventId + 1 !== next.eventId ||
        previous.stateVersionAfter !== next.stateVersionBefore ||
        previous.publicPayload.nextTurnSide ||
        !chroniclePaymentSupportBelongsToRunPayload(previous.publicPayload)
      )
        break;
      openings.set(previous, run);
      next = previous;
    }
  }
  return openings;
}

function chronicleEventBelongsToActiveRun(
  event: PublicGameEvent,
  actionType: string,
): boolean {
  const payload = event.publicPayload;
  if (actionType === "end_turn" || actionType === "mandatory_draw")
    return false;
  if (
    chronicleActionTypeBelongsToRunContext(actionType) ||
    (chronicleActionContinuesCompletedRun(event, actionType) &&
      actionType === "trigger_ability") ||
    payload.abilityFamily === "run-access" ||
    typeof payload.runPhase === "string" ||
    typeof payload.subroutineIndex === "number" ||
    payload.resolvedEffects?.some(
      (effect) =>
        effect.runId !== undefined ||
        effect.kind === "resolve_subroutine" ||
        effect.reason === "access_effect",
    )
  )
    return true;
  if (actionType === "resolve_choice")
    return (
      payload.maintenanceCompletionChanges?.some((change) =>
        change.status.startsWith("hardware_"),
      ) === true || chronicleResolveChoiceBelongsToRunPayload(payload)
    );
  return (
    (actionType === "trigger_ability" ||
      actionType === "activated_card_ability") &&
    (chronicleRunnerAbilityBelongsToRunPayload(payload) ||
      chroniclePaymentSupportBelongsToRunPayload(payload) ||
      payload.cardType === "ice" ||
      payload.sourceCardType === "ice")
  );
}

function chronicleActionContinuesCompletedRun(
  event: PublicGameEvent,
  actionType: string,
): boolean {
  if (
    actionType === "trigger_ability" &&
    (isISpySuccessfulRunFollowupPayload(event.publicPayload) ||
      payloadHasAbility(event.publicPayload, "decline_optional_bonus_run"))
  )
    return true;
  return (
    actionType === "access_card" ||
    actionType === "resolve_choice" ||
    actionType === "trash_accessed_card" ||
    actionType === "steal_agenda" ||
    actionType === "decline_trash"
  );
}

function chronicleActionCompletesRun(
  event: PublicGameEvent,
  actionType: string,
): boolean {
  if (actionType === "jack_out")
    return event.publicPayload.runnerCostPenaltySupportWindowOpened !== true;
  if (
    actionType === "trash_accessed_card" ||
    actionType === "steal_agenda" ||
    actionType === "decline_trash"
  )
    return true;
  if (actionType === "access_card")
    return chronicleAccessCompletesRun(event.publicPayload);
  if (actionType === "continue_run")
    return (
      payloadString(event.publicPayload, "result") === "ended" ||
      event.publicPayload.rioRunEnded === true
    );
  return false;
}
