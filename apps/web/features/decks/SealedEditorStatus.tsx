"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Package } from "lucide-react";
import { useTranslations } from "use-intl/react";
import { classicFormatProfile, type SealedSessionView } from "@netgrid/decks";
import type { CatalogDeckCard } from "../catalog/catalog-types";
import {
  SavedEncounterDeadline,
  ServerCountdown,
} from "../match-session/MatchInterruptionNotice";
import { deckAgendaStatusForEditor } from "./deck-editor-model";
import type { EditableDeck } from "./deck-table-model";

/** The contained desktop table keeps its existing 320px minimum. If the
 * measured sticky stack leaves less than that plus the existing 100px table
 * height reserve,
 * use document scrolling instead of creating an unusably short scrollport. */
export function sealedEditorScrollLayout({
  navigationSticky,
  navigationTop,
  navigationHeight,
  statusHeight,
  viewportHeight,
}: {
  navigationSticky: boolean;
  navigationTop: number;
  navigationHeight: number;
  statusHeight: number;
  viewportHeight: number;
}) {
  const navBottom = navigationSticky ? navigationTop + navigationHeight : 0;
  const statusBottom = navBottom + statusHeight;
  return {
    navBottom,
    statusBottom,
    tableScroll:
      viewportHeight - statusBottom >= 320 + 100
        ? ("contained" as const)
        : ("document" as const),
  };
}

/** Compact participant-only context, shared by list and table.
 * The countdown is the existing server-anchored display, not a local timer authority. */
export function SealedEditorStatus({
  view,
  selected,
  cardDetailsById,
  roundNumber,
  navigation,
  actions,
  feedback,
  mode = "waiting",
  readyToRegister = false,
  draftDirty = false,
  children,
}: {
  view: SealedSessionView;
  selected: EditableDeck | null;
  cardDetailsById: Record<string, CatalogDeckCard>;
  roundNumber?: number;
  navigation?: ReactNode;
  actions?: ReactNode;
  feedback?: ReactNode;
  mode?: "waiting" | "building" | "review";
  readyToRegister?: boolean;
  draftDirty?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("Sealed");
  const controlsId = useId();
  // Start compact while editing, but reveal the next action on registration or timeout.
  const [foldedFor, setFoldedFor] = useState<"building" | "review" | null>(
    "building",
  );
  const collapsed = foldedFor === mode;
  const controlsRef = useRef<HTMLDivElement>(null);

  function toggleControls() {
    if (mode === "waiting") return;
    setFoldedFor(collapsed ? null : mode);
    if (collapsed) {
      // The sticky bar may already be far below the start of the editor.
      requestAnimationFrame(() => {
        const controls = controlsRef.current;
        const bar = barRef.current;
        if (
          controls &&
          bar &&
          controls.getBoundingClientRect().top <
            bar.getBoundingClientRect().bottom
        ) {
          // The expanded bar may wrap before ResizeObserver has measured it.
          // Align the workspace itself below the navigation, independently of bar height.
          bar.closest(".sealedEditorWorkspace")?.scrollIntoView({
            block: "start",
            behavior: "instant",
          });
        }
      });
    }
  }
  const barRef = useRef<HTMLDivElement>(null);

  // The navigation wraps at narrow viewports and is optionally non-sticky.
  // Reserve its actual height instead of a fixed pixel guess.
  useEffect(() => {
    const bar = barRef.current;
    const workspace = bar?.closest<HTMLElement>(".sealedEditorWorkspace");
    const shell = workspace?.closest<HTMLElement>(".setup");
    const nav = shell?.querySelector<HTMLElement>(".entryTabs");
    if (!bar || !workspace) return;
    const measure = () => {
      const navStyle = nav && getComputedStyle(nav);
      const layout = sealedEditorScrollLayout({
        navigationSticky: navStyle?.position === "sticky",
        navigationTop: Number.parseFloat(navStyle?.top ?? "") || 0,
        navigationHeight: nav?.getBoundingClientRect().height ?? 0,
        statusHeight: bar.getBoundingClientRect().height,
        viewportHeight: window.innerHeight,
      });
      workspace.style.setProperty(
        "--sealed-nav-bottom",
        `${layout.navBottom}px`,
      );
      workspace.style.setProperty(
        "--sealed-status-bottom",
        `${layout.statusBottom}px`,
      );
      workspace.dataset.tableScroll = layout.tableScroll;
    };
    measure();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : undefined;
    // Expanding the bar can change only its padding, leaving the content box unchanged.
    observer?.observe(bar, { box: "border-box" });
    if (nav) observer?.observe(nav, { box: "border-box" });
    const topbar = shell?.closest(".app")?.querySelector(".topbar");
    if (topbar) observer?.observe(topbar);
    const app = shell?.closest(".app");
    const mutation = new MutationObserver(measure);
    if (app)
      mutation.observe(app, { attributes: true, attributeFilter: ["class"] });
    if (nav)
      mutation.observe(nav, { attributes: true, attributeFilter: ["style"] });
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      mutation.disconnect();
      window.removeEventListener("resize", measure);
      workspace.style.removeProperty("--sealed-nav-bottom");
      workspace.style.removeProperty("--sealed-status-bottom");
      delete workspace.dataset.tableScroll;
    };
  }, []);

  const build = view.build;
  const poolVisible = !build || build.poolVisible;
  const draft = poolVisible ? selected : null;
  const side = draft?.side ?? build?.nextSide ?? view.initialSide;
  const planned = build?.settings.gamesPlanned ?? 1;
  const round = roundNumber ?? (build?.phase === "between" ? undefined : 1);
  const agenda = deckAgendaStatusForEditor(draft, cardDetailsById);
  const count =
    draft?.cards.reduce((sum, entry) => sum + entry.quantity, 0) ?? 0;
  const minimum = classicFormatProfile(view.recipe.rulesFormatId)
    .minimumDeckCards[side];
  const activeClock =
    build?.settings.timing === "sync" &&
    build.state === "building" &&
    build.deadlineAt &&
    view.serverTime;
  return (
    <>
      <div
        className="sealedStatusBar"
        data-collapsed={collapsed}
        role="group"
        ref={barRef}
        aria-label={t("statusLabel")}
        data-testid="sealed-editor-status"
      >
        <strong>
          <Package size={16} aria-hidden="true" />
          {t("statusMode")}
        </strong>
        <span className="sealedStatusPool">
          {t("statusPool", { id: view.sessionId.slice(-8) })}
        </span>
        {draft ? (
          <span>
            <span className="sealedStatusExtra">{t("statusEditingSide")}:</span>{" "}
            {t(side)}
          </span>
        ) : null}
        <span className="sealedStatusExtra">
          {t("initialSideLabel", { side: t(view.initialSide) })}
        </span>
        {!draft && build?.nextSide ? (
          <span className="sealedStatusExtra">
            {t("nextSide", { side: t(build.nextSide) })}
          </span>
        ) : null}
        <span className="sealedStatusExtra">
          {round !== undefined
            ? t("statusRound", { round, total: planned })
            : t("statusNextRound", { total: planned })}
        </span>
        <span className="sealedStatusExtra">
          {build
            ? t(`statusPhase.${build.phase}`) +
              " · " +
              t(`statusState.${build.state}`)
            : t(view.status)}
        </span>
        {activeClock ? (
          <span
            className="sealedStatusClock"
            data-testid="sealed-build-remaining"
          >
            <span>{t("statusClock")}: </span>
            <ServerCountdown
              deadline={build.deadlineAt!}
              serverTime={view.serverTime!}
            />
          </span>
        ) : build?.settings.timing === "async" ? (
          <span className="sealedStatusExtra">{t("statusAsync")}</span>
        ) : null}
        {view.expiresAt ? (
          <span className="sealedStatusExtra">
            <SavedEncounterDeadline
              expiresAt={view.expiresAt}
              serverTime={view.serverTime}
            />
          </span>
        ) : null}
        {draft ? (
          <>
            <span className="sealedStatusDeckName" title={draft.name}>
              {draft.name}
            </span>
            <span
              className={
                draftDirty ? "sealedStatusUnsaved" : "sealedStatusExtra sealedStatusSaved"
              }
            >
              {t(draftDirty ? "statusUnsavedDraft" : "statusSavedDraft")}
            </span>
            <span className="sealedStatusProgress">
              {t("statusProgress", { count, minimum })}
            </span>
            {agenda ? (
              <span>
                {agenda.agendaPoints === null ||
                agenda.minimumAgendaPoints === null
                  ? t("statusAgendaUnknown")
                  : t("statusAgenda", {
                      points: agenda.agendaPoints,
                      minimum: agenda.minimumAgendaPoints,
                    })}
              </span>
            ) : null}
          </>
        ) : null}
        {feedback}
        {mode !== "waiting" ? (
          <button
            type="button"
            className="sealedControlToggle"
            data-testid="sealed-controls-toggle"
            aria-label={
              collapsed && readyToRegister
                ? t("toRegistration")
                : t(collapsed ? "showControls" : "hideControls")
            }
            aria-expanded={!collapsed}
            aria-controls={controlsId}
            onClick={toggleControls}
          >
            <span>
              {t(collapsed && readyToRegister ? "toRegistration" : "controls")}
            </span>
            {collapsed ? (
              <ChevronDown size={18} aria-hidden="true" />
            ) : (
              <ChevronUp size={18} aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
      <div
        className="sealedControlBody"
        id={controlsId}
        ref={controlsRef}
        hidden={collapsed}
      >
        {navigation}
        {actions ? <div className="sealedStatusActions">{actions}</div> : null}
        {children}
      </div>
    </>
  );
}
