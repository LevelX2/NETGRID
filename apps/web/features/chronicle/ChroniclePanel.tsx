"use client";

import type { ChoiceEvent } from "./model/resolved-choices";

import {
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
import { encounterTax, runStartFunding } from "./model/run-credit-payment";
import { formatChronicleResultList, formatExposureReaction, stackInspectionLocalActionUse, revealedStackInstallLocalActionUse, chosenExposureLocalActionUse, agendaPurgeLocalActionUse, agendaPurgePaymentRows, directStackInstallLocalActionUse, directStackInstallLocalRows, directStackInstallLocalSource, temporaryProgramInstallLocalActionUse, temporaryProgramInstallLocalRows, corpArchivesRecoveryLocalActionUse, corpArchivesRecoveryLocalRows, corpArchivesRecoveryLocalSource, runnerGripReturnLocalActionUse, runnerGripReturnLocalRows, runnerGripReturnLocalSource, type chronicleResultListPresentation } from "./model/result-list";
import { chronicleSequencePresentation } from "./model/sequence-presentation";
import { chronicleTurnWindows, turnStartSuccessor, windowTurns } from "./model/turn-windows";
import { chronicleDeliveries } from "./model/chronicle-deliveries";
import { coalesceAiPumpPresentationEvents } from "./model/ai-pump-presentation";
import { coalesceForcedRezTargetPresentationEvents } from "./model/forced-rez-presentation";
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
import { breakCostReceiptProblem } from "./model/breaker-payment";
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
    event.publicPayload.bonusRunDecline?.sourceDefinitionId ??
    event.publicPayload.fortSequenceStart?.sourceDefinitionId ??
    event.publicPayload.optionalBonusRunSourceDefinitionId ??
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

export function chronicleContextByEventId(
  events: PublicGameEvent[],
  detailsById: Record<string, CatalogCardDetail>,
  options: {
    cardLanguage?: CardLanguage;
    cardPresentationsById?: PublicCardPresentationsById;
    translate?: ChronicleTranslate;
    projectionPlan?: ChronicleEventProjectionPlan;
    turns?: ReturnType<typeof windowTurns>;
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
  const turns = options.turns ?? windowTurns(events);
  const projectionPlan =
    options.projectionPlan ??
    chronicleEventProjectionPlan(events, options.translate, turns);
  return Object.fromEntries(
    events.map((event) => {
      const invalid = breakCostReceiptProblem(event);
      const card = invalid ? null : eventCardDetail(event, detailsById);
      const cardId = invalid ? undefined : card?.catalogCardId ?? revealedEventCardId(event);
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
  const sequenceCards = useMemo(() => ({
    ...catalogCardPresentationsFor(Object.values(cardDetailsById)), ...cardPresentationsById,
  }), [cardDetailsById, cardPresentationsById]);
  const sequences = useMemo(
    () => chronicleSequencePresentation(delivery.diagnostic ? [] : delivery.events, sequenceCards, cardLanguage),
    [delivery, sequenceCards, cardLanguage],
  );
  const entries = useMemo(() => {
    if (cardPresentationStatus !== "ready" || delivery.diagnostic) return [];
    const turns = windowTurns(delivery.context);
    const projectionPlan = chronicleEventProjectionPlan(
      delivery.context,
      translate,
      turns,
      sequences.completedHqReviews,
    );
    const projectEvent = (event: PublicGameEvent) =>
      sequences.present(
        projectionPlan.eventOverridesById[event.eventId] ?? event,
      );
    const segments = chronicleTurnWindows(delivery.events, turns);
    const windows = segments.map((window) =>
      coalesceAiPumpPresentationEvents(
        coalesceForcedRezTargetPresentationEvents(window),
      ).map(projectEvent),
    );
    // The full history supplies turns and clicks. Index the actual displayed
    // events: the visible window may start inside a folded pair.
    const contextByEventId = chronicleContextByEventId(
      windows.flat(),
      cardDetailsById,
      {
        cardLanguage,
        translate,
        projectionPlan,
        turns,
        ...(cardPresentationsById ? { cardPresentationsById } : {}),
      },
    );
    return windows.flatMap((window, index) =>
      chronicleEntriesWithRunGroups(
        window,
        side,
        contextByEventId,
        cardDetailsById,
        projectionPlan.suppressedEventIds,
        chronicleAccessOutcomePlan(window),
        translate,
        index,
        turnStartSuccessor(segments, index, turns),
        sequences.resultLists,
      ),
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
  events: ChoiceEvent[],
  side: ChronicleViewer,
  contextByEventId: Record<MatchEventId, Omit<ChronicleContext, "side">>,
  cardDetailsById: Record<string, CatalogCardDetail>,
  projectionSuppressedEventIds: ReadonlySet<MatchEventId>,
  accessOutcomePlan: ReturnType<typeof chronicleAccessOutcomePlan>,
  translate: ChronicleTranslate,
  partialTurn: number,
  successor: ReturnType<typeof turnStartSuccessor>,
  resultLists: ReturnType<typeof chronicleResultListPresentation>,
): GroupedEntry[] {
  const entries: GroupedEntry[] = [];
  const { openings: runOpenings, settledExits, settledEntries, hasRunnerStart } =
    chronicleRunOpenings(events);
  let activeRun: ReturnType<typeof chronicleRunGroupFromEvent> = null;
  let lastVisibleRun: ReturnType<typeof chronicleRunGroupFromEvent> = null;
  let runEndPending = false;

  for (const [index, event] of events.entries()) {
    const actionType =
      payloadString(event.publicPayload, "actionType") ?? event.type;
    const actor = payloadSide(event.publicPayload, "actor");
    const turnNumber = contextByEventId[event.eventId]?.turnNumber ?? null;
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
      lastVisibleRun = start;
      runEndPending = false;
    }
    // A compulsory run or its forfeiture can delay the decision. Retain
    // the latest opening only within this uninterrupted visible turn.
    const runDecision = event.publicPayload.runEndBonusRunOfferDefinitionId !== undefined ||
      event.publicPayload.bonusRunDecline?.afterRun === true;
    const run = start ?? (runDecision
      ? lastVisibleRun
      : activeRun && chronicleEventBelongsToActiveRun(event, actionType)
        ? activeRun
        : null);
    // Each call covers a single continuous turn window. Only navigation
    // inherits its visible opening. Reactions still name their own actor.
    const turnSide = contextByEventId[event.eventId]?.turnSide ??
      (hasRunnerStart ? "runner" : run || event.publicPayload.traceHardware ? undefined : actor);
    const runFundingSettled =
      !!start && runStartFunding(actionType, event.publicPayload);
    const listClaims = resultLists.claimsByEvent.get(event.eventId);
    const listPlans = resultLists.listsByAnchor.get(event.eventId) ?? [];
    const cards = contextByEventId[event.eventId]?.cardPresentationsById;
    const listItems = listPlans.map(plan=>formatChronicleResultList(plan,cards,translate));
    const reactionEvent = resultLists.reactionByEvent.get(event.eventId);
    const reactionItem = reactionEvent ? formatExposureReaction(reactionEvent,cards,translate) : undefined;
    const installationList = listPlans.findIndex(plan=>plan.ownsInstallation);
    const scopedPrimary = event.revealedStackInstallPrimaryHandled || event.chosenExposurePrimaryHandled || event.agendaPurgePrimaryHandled || event.directStackInstallPrimaryHandled || event.temporaryProgramInstallPrimaryHandled || event.corpArchivesRecoveryPrimaryHandled || event.runnerGripReturnPrimaryHandled;
    const breachPrimary=event.hqBreachExposurePrimaryHandled;
    const invalidPurgeScore=event.agendaPurgePrimaryHandled && !listClaims?.agendaPurgePrimary && actionType==="score_agenda";
    const localScopedAction = scopedPrimary && !listClaims?.ownsAction
      ? (event.runnerGripReturnPrimaryHandled?runnerGripReturnLocalActionUse:event.corpArchivesRecoveryPrimaryHandled?corpArchivesRecoveryLocalActionUse:event.temporaryProgramInstallPrimaryHandled?temporaryProgramInstallLocalActionUse:event.directStackInstallPrimaryHandled?directStackInstallLocalActionUse:event.agendaPurgePrimaryHandled ? agendaPurgeLocalActionUse : event.chosenExposurePrimaryHandled ? chosenExposureLocalActionUse : revealedStackInstallLocalActionUse)(event,translate) : undefined;
    const eventItem = formatChronicleEvent(event, side, {
      ...((listClaims?.ownsAction || listClaims?.renderedSearchPrimary || (scopedPrimary && !breachPrimary && !invalidPurgeScore)) && {resultListOwnsAction:true, ...(listClaims?.actionSourceDefinitionId && {resultListSourceDefinitionId:listClaims.actionSourceDefinitionId})}),
      runFundingSettled,
      ...(contextByEventId[event.eventId] ?? {}),
      ...(scopedPrimary && {actionUse:localScopedAction??null}),
      ...(installationList >= 0 && {resultListInstallationSourceDefinitionId:listPlans[installationList]!.sourceDefinitionId}),
      omitTurnActorPrefix: true,
      runServerLabel: run?.target ?? null,
      runGroupServerId: run?.serverId ?? null,
      accessContext:
        accessOutcomePlan.accessContextByOutcomeEventId[event.eventId] ?? null,
      translate,
    });
    if(event.directStackInstallPrimaryHandled&&!listClaims?.directStackInstallPrimary){
      const payment=directStackInstallLocalRows(event,translate,cards);
      if(payment.length)eventItem.resultLines=[...(eventItem.resultLines??[]),...payment];
      if(payment.length||directStackInstallLocalSource(event)!==undefined)eventItem.hasProjectedOutcome=true;
    }
    if (event.runnerGripReturnPrimaryHandled && !listClaims?.runnerGripReturnPrimary) {
      const rows = runnerGripReturnLocalRows(event, translate, cards);
      if (rows.length) eventItem.resultLines = [...(eventItem.resultLines ?? []), ...rows];
      if (rows.length || runnerGripReturnLocalSource(event) !== undefined) eventItem.hasProjectedOutcome = true;
    }
    if(event.corpArchivesRecoveryPrimaryHandled&&!listClaims?.corpArchivesRecoveryPrimary){
      const rows=corpArchivesRecoveryLocalRows(event,translate,cards);
      if(rows.length)eventItem.resultLines=[...(eventItem.resultLines??[]),...rows];
      if(rows.length||corpArchivesRecoveryLocalSource(event)!==undefined)eventItem.hasProjectedOutcome=true;
    }
    if(event.temporaryProgramInstallPrimaryHandled&&!listClaims?.temporaryProgramInstallPrimary){const rows=temporaryProgramInstallLocalRows(event,translate,cards);if(rows.length){eventItem.resultLines=[...(eventItem.resultLines??[]),...rows];eventItem.hasProjectedOutcome=true;}}
    if (event.agendaPurgePrimaryHandled && !listClaims?.agendaPurgePrimary) {
      const payment=agendaPurgePaymentRows(event,translate);
      if(payment.length) {
        if(eventItem.hasProjectedOutcome!==true && !localScopedAction)eventItem.title=translate("resultList.agendaPurgePaymentTitle");
        eventItem.resultLines=[...(eventItem.resultLines??[]),...payment];
        eventItem.hasProjectedOutcome=true;
      }
    }
    // A real installation of this exact public source already has its
    // normal action heading and cost. Add the accepted result rows to it
    // rather than repeat the same source as a separate automatic activation.
    if (!eventItem.diagnostic && installationList >= 0) {
      const [list] = listItems.splice(installationList,1);
      if (list) {
        eventItem.id = list.id;
        eventItem.resultLines = [...(eventItem.resultLines??[]),...(list.resultLines??[])];
      }
    }
    // A genuinely paid local continuation is independent of whether the
    // inspection primary is accepted. Use its own action facts, never a
    // badge carried by the projection from an earlier event.
    const independentInspectionAction = !listClaims?.ownsAction && actionType==="resolve_choice"
      ? stackInspectionLocalActionUse(event,translate) : undefined;
    if (independentInspectionAction) eventItem.actionUse=independentInspectionAction;
    if (scopedPrimary) {
      if (localScopedAction) eventItem.actionUse=localScopedAction;
      else delete eventItem.actionUse;
    }
    const eventItemSuppressed = !eventItem.diagnostic && !independentInspectionAction && !localScopedAction && (
      ((listClaims?.ownsAction === true || listClaims?.renderedSearchPrimary === true || (scopedPrimary === true && !invalidPurgeScore)) && eventItem.hasProjectedOutcome !== true) ||
      eventItem.coveredByEncounterTax ||
      settledExits.has(event) ||
      (runFundingSettled && event.publicPayload.prepaidRunActivationPaid !== true) ||
      shouldSuppressChronicleEventItem(event, projectionSuppressedEventIds, eventItem.hasProjectedOutcome) ||
      accessOutcomePlan.suppressedAccessEventIds.has(event.eventId));
    const effectItems = eventItem.diagnostic && eventItem.diagnostic!=="revealed-stack-install-invalid" ? [] : formatChronicleEffectItems(
      event,
      side,
      contextByEventId[event.eventId]?.cardPresentationsById,
      translate,
      {
        ...(contextByEventId[event.eventId] ?? {}),
        omitTurnActorPrefix: true,
        runGroupServerId: run?.serverId ?? null,
        encounterFundingSettled: settledEntries.has(event),
        nextEvent: events[index + 1],
        eventItemSuppressed,
      },
    );
    if (listClaims?.ownsAction) {
      delete eventItem.actionUse;
      // The list header already names this exact public source. A residual
      // source-free result must not regain it as an auxiliary card line.
      if (eventItem.cardDefinitionId === listClaims.actionSourceDefinitionId) {
        delete eventItem.cardDefinitionId;
        delete eventItem.cardTitle;
        delete eventItem.cardText;
        eventItem.cardDetailLines = [];
      }
      let badgeSeen = false;
      for (const item of listItems) {
        if (!item.actionUse) continue;
        if (badgeSeen) delete item.actionUse;
        badgeSeen = true;
      }
    }
    const items = eventItem.diagnostic && eventItem.diagnostic!=="revealed-stack-install-invalid" ? [eventItem] : [...listItems, ...(reactionItem ? [reactionItem] : []),
      ...(eventItemSuppressed ? effectItems : [eventItem, ...effectItems])];
    for (const item of items) {
      const card = item.diagnostic ? null : item.cardDefinitionId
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
      const groupNumber = startTurnEffectGroup
        ? turnNumber !== null
          ? turnNumber + 1
          : typeof successor === "number" ? successor : null
        : turnNumber;
      const windowKey = startTurnEffectGroup && successor === "gap"
        ? `window-${partialTurn}-start`
        : `window-${partialTurn + (startTurnEffectGroup ? 1 : 0)}`;
      const turn: ChronicleTurnGroup | null =
        belongsToSystemSetup || !owner
          ? null
          : {
              side: owner,
              key: `turn:${owner}:${groupNumber ?? windowKey}`,
              label: chronicleTurnGroupLabel(owner, groupNumber, translate),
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
            : [...new Set([...publicChronicleCardDefinitionIds(event), ...(item.resultLines?.flatMap(line=>line.cardDefinitionIds)??[])])].flatMap(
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

    if (chronicleActionCompletesRun(event, actionType)) runEndPending = true;
  }

  return entries;
}

/** Only contiguous support and the bound opening share a real start’s control. */
function chronicleRunOpenings(events: readonly PublicGameEvent[]) {
  type Run = NonNullable<ReturnType<typeof chronicleRunGroupFromEvent>>;
  const openings = new Map<PublicGameEvent, Run>();
  let hasRunnerStart = false;
  const settledExits = new Set<PublicGameEvent>();
  const settledEntries = new Set<PublicGameEvent>();
  for (const [index, event] of events.entries()) {
    const run = chronicleRunGroupFromEvent(event);
    const exit = event.publicPayload.runCreditPayments?.some((p) => p.purpose === "jackOut");
    const entry = event.publicPayload.runnerCostPenaltySupportWindowId !== undefined
      ? encounterTax(event) : undefined;
    if (!run && !exit && entry?.status !== "paid") continue;
    if (run) {
      openings.set(event, run);
      hasRunnerStart ||= run.startedByRunner;
    }
    let next = event;
    for (let i = index - 1; i >= 0; i--) {
      const previous = events[i]!;
      if (
        previous.eventId + 1 !== next.eventId ||
        previous.stateVersionAfter !== next.stateVersionBefore ||
        previous.publicPayload.nextTurnSide
      )
        break;
      const windowId = event.publicPayload.runnerCostPenaltySupportWindowId;
      if (
        windowId !== undefined &&
        previous.publicPayload.runnerCostPenaltySupportWindowOpened === true &&
        previous.publicPayload.runnerCostPenaltySupportWindowId === windowId
      ) {
        if (exit && (previous.publicPayload.actionType ?? previous.type) === "jack_out" &&
            previous.publicPayload.serverId === event.publicPayload.serverId)
          settledExits.add(previous);
        else if (entry?.status === "paid") {
          const opening = encounterTax(previous);
          if (
            opening?.status === "pending" &&
            opening.source === entry.source &&
            opening.ice === entry.ice &&
            opening.server === entry.server &&
            opening.due === entry.due
          ) settledEntries.add(previous);
        } else if (run && event.publicPayload.runCreditPayments?.some((p) => p.purpose === "startTax"))
          openings.set(previous, run);
        break;
      }
      if (!chroniclePaymentSupportBelongsToRunPayload(previous.publicPayload))
        break;
      if (run) openings.set(previous, run);
      next = previous;
    }
  }
  return { openings, settledExits, settledEntries, hasRunnerStart };
}

function chronicleEventBelongsToActiveRun(
  event: PublicGameEvent,
  actionType: string,
): boolean {
  const payload = event.publicPayload;
  if (actionType === "end_turn" || actionType === "mandatory_draw")
    return false;
  if (
    payload.runEndCoreDamage !== undefined ||
    payload.runCreditRepayment !== undefined ||
    payload.runSpendLimitSettlement !== undefined ||
    (payload.fortSequenceResult !== undefined && payload.fortSequenceResult.stage !== "unavailable") ||
    payload.encounterTaxServerId !== undefined ||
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
    isISpySuccessfulRunFollowupPayload(event.publicPayload)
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
  if (event.publicPayload.traceHardware || event.publicPayload.runEndCoreDamage || event.publicPayload.runSpendLimitSettlement ||
      event.publicPayload.runCreditRepayment) return true;
  const outcome = event.publicPayload.fortSequenceResult;
  if (outcome && outcome.stage !== "unavailable") return true;
  if (event.publicPayload.resolvedEffects?.some(
    (effect) => effect.kind === "start_run" && effect.visibility === "public" &&
      effect.runId === event.stateVersionAfter && effect.endedRun,
  )) return true;
  if (event.publicPayload.runnerEndRunPairReceipt === "result") return true;
  if (actionType === "start_run" && event.publicPayload.result === "ended")
    return true;
  if (event.publicPayload.encounterTaxServerId && event.publicPayload.result === "ended")
    return true;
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
