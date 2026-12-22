"use client";

import {
  isCardDefinitionId,
  isRemoteServerId,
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
  chronicleRunGroupLabelFromEvent,
  chronicleStartTurnEffectGroupFromEvent,
  chronicleTurnGroupLabel,
  chronicleTurnNumberByEventId,
  chronicleTurnSideByEventId,
  formatChronicleEffectItems,
  formatChronicleEvent,
  isISpySuccessfulRunFollowupPayload,
  shouldSuppressChronicleEventItem,
  type ChronicleContext,
  type ChronicleEventProjectionPlan,
  type ChronicleItem,
  type ChronicleTranslate,
} from "./chronicle";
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
  chroniclePaymentSupportFollowingRunGroupLabel,
  chronicleRunnerAbilityBelongsToRunPayload,
  chronicleResolveChoiceBelongsToRunPayload,
  groupChronicleEntriesForRender,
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

export function chronicleContextByEventId(
  events: PublicGameEvent[],
  detailsById: Record<string, CatalogCardDetail>,
  options: {
    cardLanguage?: CardLanguage;
    cardPresentationsById?: PublicCardPresentationsById;
    translate?: ChronicleTranslate;
    projectionPlan?: ChronicleEventProjectionPlan;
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
  const turnNumberByEventId = chronicleTurnNumberByEventId(events);
  const turnSideByEventId = chronicleTurnSideByEventId(events);
  const projectionPlan =
    options.projectionPlan ??
    chronicleEventProjectionPlan(events, options.translate);
  const hasServerTurnContext = events.some((event) =>
    payloadPositiveInteger(event.publicPayload, "chronicleTurnNumber"),
  );
  const firstEvent = events[0];
  const tailLikelyTruncated =
    firstEvent !== undefined &&
    !hasServerTurnContext &&
    firstEvent.type !== "game_created" &&
    payloadString(firstEvent.publicPayload, "actionType") !== "game_created";
  return Object.fromEntries(
    events.map((event) => {
      const card = eventCardDetail(event, detailsById);
      const cardId = card?.catalogCardId ?? revealedEventCardId(event);
      const cardTitle =
        publicCardTitle(cardId ?? undefined, cardPresentationsById) ?? null;
      const serverTurnNumber = payloadPositiveInteger(
        event.publicPayload,
        "chronicleTurnNumber",
      );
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
          turnNumber:
            serverTurnNumber ??
            (tailLikelyTruncated ? null : turnNumberByEventId[event.eventId]) ??
            null,
          turnSide:
            payloadSide(event.publicPayload, "chronicleTurnSide") ??
            turnSideByEventId[event.eventId] ??
            null,
          actionUse: projectionPlan.actionUseByEventId[event.eventId] ?? null,
          sequenceOpeningCredits: projectionPlan.sequences.openingCreditsByEventId[event.eventId],
          sequencePresentation: projectionPlan.sequences.presentationByEventId[event.eventId],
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
  side: Side;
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
  const entries = useMemo(() => {
    if (cardPresentationStatus !== "ready") return [];
    const presentationEvents = coalesceAiPumpPresentationEvents(
      coalesceForcedRezTargetPresentationEvents(events),
    );
    const presentationTurnContextEvents =
      coalesceForcedRezTargetPresentationEvents(turnContextEvents);
    const projectionPlan = chronicleEventProjectionPlan(
      presentationTurnContextEvents,
      translate,
    );
    const projectEvent = (event: PublicGameEvent) =>
      projectionPlan.eventOverridesById[event.eventId] ?? event;
    const contextByEventId = chronicleContextByEventId(
      presentationTurnContextEvents.map(projectEvent),
      cardDetailsById,
      {
        cardLanguage,
        translate,
        projectionPlan,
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
    events,
    turnContextEvents,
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
        : groupChronicleEntriesForRender(
            orderChronicleEntriesForDisplay(
              [...compactTurnStartIncomeEntries(entries, translate)].reverse(),
            ),
          ),
    [collapsed, entries, translate],
  );
  const shownChronicleGroupLabels = new Set<string>();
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
          ) : entries.length === 0 ? (
            <p className="meta">{t("panel.empty")}</p>
          ) : null}
          {groupedEntries.map((group) => {
            const groupKey = chronicleGroupCollapseKey(
              group.label,
              group.kind,
              group.turnGroupLabel,
              group.oldestItemId,
            );
            const groupRenderKey = `${groupKey}:${group.oldestItemId}`;
            const turnKey = group.turnGroupLabel
              ? chronicleTurnGroupCollapseKey(group.turnGroupLabel)
              : null;
            const isTurnGroup = Boolean(
              group.turnGroupLabel && group.label === group.turnGroupLabel,
            );
            const turnCollapsed = Boolean(
              turnKey && collapsedGroups.has(turnKey),
            );
            const groupCollapsed = collapsedGroups.has(groupKey);
            const runServerId = group.entries[0]?.runServerId;
            const hiddenByParent = group.kind === "run" && turnCollapsed;
            const entriesCollapsed = isTurnGroup
              ? groupCollapsed
              : groupCollapsed || turnCollapsed;
            if (hiddenByParent) return null;
            const shouldRenderGroup = chronicleGroupShouldRender(
              group.label,
              shownChronicleGroupLabels,
            );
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
                    onClick={() =>
                      toggleChronicleGroup(
                        isTurnGroup && turnKey ? turnKey : groupKey,
                      )
                    }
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

function chronicleTurnGroupCollapseKey(label: string): string {
  return `turn:${label}`;
}

function chronicleGroupCollapseKey(
  label: string,
  kind: ChronicleGroupKind,
  turnGroupLabel: string | null,
  oldestItemId: string,
): string {
  if (turnGroupLabel && label === turnGroupLabel)
    return chronicleTurnGroupCollapseKey(label);
  return `${kind}:${turnGroupLabel ?? "none"}:${label}:${oldestItemId}`;
}

function chronicleGroupShouldRender(
  label: string,
  shownLabels: Set<string>,
): boolean {
  if (!chronicleDeduplicatedGroupLabel(label)) return true;
  if (shownLabels.has(label)) return false;
  shownLabels.add(label);
  return true;
}

function chronicleDeduplicatedGroupLabel(label: string): boolean {
  return /^(?:Zug|Turn)(?:\s+\d+)?\s+-\s+(?:Korp|Corp|Runner)$/.test(label);
}

function chronicleRunServerId(event: PublicGameEvent): string | null {
  const serverId =
    payloadString(event.publicPayload, "selectedServerId") ??
    payloadString(event.publicPayload, "serverId");
  if (
    serverId === null ||
    serverId === "hq" ||
    serverId === "rd" ||
    serverId === "archives" ||
    isRemoteServerId(serverId)
  )
    return serverId;
  throw new Error("chronicle_run_server_binding_invalid");
}

function chronicleEntriesWithRunGroups(
  events: PublicGameEvent[],
  side: Side,
  contextByEventId: Record<MatchEventId, Omit<ChronicleContext, "side">>,
  cardDetailsById: Record<string, CatalogCardDetail>,
  projectionSuppressedEventIds: ReadonlySet<MatchEventId>,
  accessOutcomePlan: ReturnType<typeof chronicleAccessOutcomePlan>,
  translate: ChronicleTranslate,
): Array<{
  event: PublicGameEvent;
  card: CatalogCardDetail | null;
  cardReferences: ChronicleEntryCardReference[];
  item: ChronicleItem;
  groupLabel: string;
  groupKind: ChronicleGroupKind;
  turnGroupLabel: string | null;
  groupInstanceKey: string | null;
  runServerId: string | null;
  actionType: string;
  actionDebtAdded: number | null;
}> {
  const entries: Array<{
    event: PublicGameEvent;
    card: CatalogCardDetail | null;
    cardReferences: ChronicleEntryCardReference[];
    item: ChronicleItem;
    groupLabel: string;
    groupKind: ChronicleGroupKind;
    turnGroupLabel: string | null;
    groupInstanceKey: string | null;
    runServerId: string | null;
    actionType: string;
    actionDebtAdded: number | null;
  }> = [];
  let activeRunGroupLabel: string | null = null;
  let activeRunGroupKey: string | null = null;
  let activeRunServerId: string | null = null;
  let activeRunServerLabel: string | null = null;
  let runEndPending = false;

  const deliveredEvents = new Set<MatchEventId>();
  for (const [eventIndex, event] of events.entries()) {
    if (deliveredEvents.has(event.eventId)) continue;
    deliveredEvents.add(event.eventId);
    const actionType =
      payloadString(event.publicPayload, "actionType") ?? event.type;
    const actor = payloadSide(event.publicPayload, "actor");
    const turnNumber = contextByEventId[event.eventId]?.turnNumber ?? null;
    const turnSide = contextByEventId[event.eventId]?.turnSide ?? actor;
    const turnGroup = turnSide
      ? {
          label: chronicleTurnGroupLabel(turnSide, turnNumber, translate),
          kind: turnSide,
        }
      : null;
    if (
      runEndPending &&
      !chronicleActionContinuesCompletedRun(event, actionType)
    ) {
      activeRunGroupLabel = null;
      activeRunGroupKey = null;
      activeRunServerId = null;
      activeRunServerLabel = null;
      runEndPending = false;
    }
    const startedRunGroupLabel = chronicleRunGroupLabelFromEvent(
      event,
      translate,
    );
    if (startedRunGroupLabel) {
      activeRunGroupLabel = startedRunGroupLabel;
      activeRunGroupKey = `run:${event.eventId}`;
      activeRunServerId = chronicleRunServerId(event);
      activeRunServerLabel =
        payloadString(event.publicPayload, "serverLabel") ??
        payloadString(event.publicPayload, "serverId");
      runEndPending = false;
    }

    const eventItem = formatChronicleEvent(event, side, {
      ...(contextByEventId[event.eventId] ?? {}),
      omitTurnActorPrefix: true,
      runServerLabel: activeRunServerLabel,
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
      (!eventItem.retainSequenceSupplement &&
        shouldSuppressChronicleEventItem(event, projectionSuppressedEventIds)) ||
      accessOutcomePlan.suppressedAccessEventIds.has(event.eventId)
        ? effectItems
        : [eventItem, ...effectItems];
    const followingEvent = events[eventIndex + 1];
    const followingRunGroupLabel = !activeRunGroupLabel
      ? chroniclePaymentSupportFollowingRunGroupLabel(
          event.publicPayload,
          followingEvent
            ? chronicleRunGroupLabelFromEvent(followingEvent, translate)
            : null,
        )
      : null;
    const belongsToActiveRun =
      activeRunGroupLabel &&
      chronicleEventBelongsToActiveRun(
        event,
        actionType,
        items,
        cardDetailsById,
      );
    const eventGroupLabel =
      followingRunGroupLabel ??
      (belongsToActiveRun ? activeRunGroupLabel : null);
    const eventGroupInstanceKey =
      followingRunGroupLabel && followingEvent
        ? `run:${followingEvent.eventId}`
        : eventGroupLabel
          ? activeRunGroupKey
          : null;
    const runServerId =
      followingRunGroupLabel && followingEvent
        ? chronicleRunServerId(followingEvent)
        : eventGroupLabel
          ? activeRunServerId
          : null;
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
      const groupLabel = belongsToSystemSetup
        ? chronicleGroupLabel(item)
        : (eventGroupLabel ??
          startTurnEffectGroup?.label ??
          turnGroup?.label ??
          chronicleGroupLabel(item));
      const groupKind = belongsToSystemSetup
        ? "system"
        : eventGroupLabel
          ? "run"
          : (startTurnEffectGroup?.kind ??
            turnGroup?.kind ??
            chronicleGroupKindFromItem(item));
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
        turnGroupLabel: belongsToSystemSetup
          ? null
          : (startTurnEffectGroup?.label ?? turnGroup?.label ?? null),
        groupInstanceKey: eventGroupInstanceKey,
        runServerId,
        actionType,
        actionDebtAdded: payloadPositiveInteger(
          event.publicPayload,
          "actionDebtAdded",
        ),
      });
    }

    if (chronicleActionCompletesRun(event, actionType)) runEndPending = true;
  }

  return entries;
}

function chronicleGroupKindFromItem(item: ChronicleItem): ChronicleGroupKind {
  if (item.groupLabel.startsWith("Run")) return "run";
  if (item.category === "system") return "system";
  if (
    item.actor === "corp" ||
    /^Zug(?:\s+\d+)?\s+-\s+Korp$/.test(item.groupLabel)
  )
    return "corp";
  if (
    item.actor === "runner" ||
    /^Zug(?:\s+\d+)?\s+-\s+Runner$/.test(item.groupLabel)
  )
    return "runner";
  return "neutral";
}

function chronicleEventBelongsToActiveRun(
  event: PublicGameEvent,
  actionType: string,
  items: ChronicleItem[],
  cardDetailsById: Record<string, CatalogCardDetail>,
): boolean {
  if (actionType === "end_turn" || actionType === "mandatory_draw")
    return false;
  if (
    actionType === "play_event" &&
    event.publicPayload.runnerEventRun === true
  )
    return true;
  if (
    actionType === "resolve_choice" &&
    (event.publicPayload.maintenanceCompletionChanges?.some((change) =>
      change.status.startsWith("hardware_"),
    ) ||
      chronicleResolveChoiceBelongsToRunPayload(event.publicPayload))
  )
    return true;
  if (
    actionType === "trigger_ability" ||
    actionType === "activated_card_ability"
  ) {
    const card = eventCardDetail(event, cardDetailsById);
    return (
      chronicleRunnerAbilityBelongsToRunPayload(event.publicPayload) ||
      (actionType === "activated_card_ability" &&
        chroniclePaymentSupportBelongsToRunPayload(event.publicPayload)) ||
      card?.type === "ice" ||
      items.some(
        (item) =>
          chronicleGroupLabel(item).startsWith("Run") ||
          item.category === "run",
      )
    );
  }
  return (
    chronicleActionTypeBelongsToRunContext(actionType) ||
    items.some(
      (item) =>
        chronicleGroupLabel(item).startsWith("Run") || item.category === "run",
    )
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
