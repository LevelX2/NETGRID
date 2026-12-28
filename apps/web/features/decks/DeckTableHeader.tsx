"use client";

import { isRulesFormatId, RULES_FORMAT_PRESENTATION } from "@netgrid/shared";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  Ellipsis,
  ListChecks,
  Save,
  SlidersHorizontal,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "use-intl/react";
import { DeckAgendaStatusBadge } from "./DeckAgendaStatusBadge";
import type { DeckAgendaStatus } from "./deck-editor-model";
import {
  DeckFormatReview,
  type DeckFormatReviewProps,
} from "./DeckFormatReview";

type Panel = "deck" | "format" | "view";

function FormatSummary({ preferred, reports, error }: DeckFormatReviewProps) {
  const t = useTranslations("Decks.formats");
  const format = isRulesFormatId(preferred)
    ? RULES_FORMAT_PRESENTATION[preferred]
    : null;
  const report = reports?.find((row) => row.rulesFormatId === preferred);
  const status = error
    ? "error"
    : !format
      ? "unverifiable"
      : !report
        ? "pending"
        : report.formatLegal && !report.playable
          ? "unavailable"
          : report.status;
  const StatusIcon =
    status === "valid"
      ? Check
      : status === "pending"
        ? Ellipsis
        : status === "unverifiable"
          ? CircleHelp
          : TriangleAlert;
  const name = format?.name ?? t("formats");
  return (
    <span
      className="deckTableFormatStatus"
      data-status={status}
      title={`${name} · ${t(status)}`}
    >
      {format && <b aria-hidden="true">{format.symbol}</b>}
      {format?.symbol !== name && (
        <span className="deckTableFormatName" aria-hidden="true">
          {name}
        </span>
      )}
      <StatusIcon size={16} aria-hidden="true" />
      <span className="deckTableAccessible">
        {name} · {t(status)}
      </span>
    </span>
  );
}

export function DeckTableHeader({
  deckName,
  deckIconPicker,
  deckMenu,
  format,
  cards,
  piles,
  agendaStatus,
  standardPreview,
  readOnly,
  sealed,
  selectionMode,
  selectedCount,
  dirty,
  saveDisabled,
  saveBusy,
  onToggleSelectionMode,
  onClearSelection,
  onSave,
  onBack,
  children,
}: {
  deckName: string;
  deckIconPicker: ReactNode;
  deckMenu: ReactNode;
  format: DeckFormatReviewProps | null;
  cards: number;
  piles: number;
  agendaStatus: DeckAgendaStatus | null;
  standardPreview: boolean;
  readOnly: boolean;
  sealed: boolean;
  selectionMode: boolean;
  selectedCount: number;
  dirty: boolean;
  saveDisabled: boolean;
  saveBusy: boolean;
  onToggleSelectionMode(): void;
  onClearSelection(): void;
  onSave(): void;
  onBack(): void;
  children: ReactNode;
}) {
  const t = useTranslations("Decks.table");
  const sealedT = useTranslations("Sealed");
  const [panel, setPanel] = useState<Panel | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const chooseFormat = format?.onPreferred;
  const popup = useRef<HTMLDivElement>(null);
  const id = useId();
  const back = standardPreview ? t("backToMatchStart") : t("back");
  const save = sealed ? sealedT("statusSaveDraft") : t("save");
  const selection = t("selected", { count: selectedCount });
  const summary = t("counts", { cards, piles });
  const close = () => {
    opener.current?.focus();
    setPanel(null);
  };
  useEffect(() => {
    if (!panel) return;
    popup.current?.focus({ preventScroll: true });
    const dismiss = (event: Event) => {
      const target = event.target;
      // The performance dialog renders in a portal and returns focus to the deck menu.
      if (
        target instanceof Element &&
        !popup.current?.contains(target) &&
        !opener.current?.contains(target) &&
        !target.closest(".performanceOverlay")
      )
        setPanel(null);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [panel]);
  const toggle = (key: Panel) => ({
    "aria-expanded": panel === key,
    "aria-controls": panel === key ? id : undefined,
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      opener.current = event.currentTarget;
      setPanel(panel === key ? null : key);
    },
  });
  return (
    <div
      className="deckTableToolbar"
      onKeyDown={(event) => {
        if (
          panel &&
          event.key === "Escape" &&
          event.currentTarget.contains(event.target as Node)
        ) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <div className="deckBuilderPanelHeader deckTableBoardHeader">
        <button
          type="button"
          className="button deckTableBack"
          title={back}
          aria-label={back}
          onClick={onBack}
        >
          <ArrowLeft size={16} />
          <span className="deckTableLabel">
            {standardPreview ? t("setup") : t("list")}
          </span>
        </button>
        {deckIconPicker}
        <h3>
          <button
            type="button"
            className="button deckTableDeckButton"
            {...toggle("deck")}
            title={deckName}
          >
            <span>{deckName.trim() ? deckName : t("title")}</span>
            <ChevronDown size={14} />
          </button>
        </h3>
        <span className="deckTableSummary">{summary}</span>
        <DeckAgendaStatusBadge status={agendaStatus} />
        <div className="deckTableBoardTools">
          {format && (
            <button
              type="button"
              className="button deckTableFormatButton"
              {...toggle("format")}
            >
              <FormatSummary {...format} />
              <ChevronDown className="deckTableLabel" size={14} />
            </button>
          )}
          <button
            type="button"
            className="button deckTableSelectionButton"
            aria-pressed={selectionMode}
            onClick={onToggleSelectionMode}
            aria-label={
              selectionMode
                ? t("endSelection", { count: selectedCount })
                : t("selection")
            }
            title={
              selectionMode
                ? t("endSelection", { count: selectedCount })
                : t("selectionHint")
            }
          >
            <ListChecks size={17} />
            <span className="deckTableLabel">
              {selectionMode ? selection : t("selection")}
            </span>
            {selectionMode && (
              <span className="deckTableCompactCount">{selectedCount}</span>
            )}
          </button>
          {selectionMode && selectedCount > 0 && (
            <button
              className="button deckTableSelectionClear"
              type="button"
              onClick={onClearSelection}
              title={t("clear")}
              aria-label={t("clear")}
            >
              <X size={14} />
            </button>
          )}
          <button
            className="button deckTableViewButton"
            type="button"
            {...toggle("view")}
            aria-label={t("view")}
            title={t("tableView")}
          >
            <SlidersHorizontal size={16} />
            <span className="deckTableLabel">{t("view")}</span>
            <ChevronDown className="deckTableLabel" size={14} />
          </button>
          {!standardPreview &&
            !readOnly &&
            (dirty || saveBusy ? (
              <button
                type="button"
                className="button primary deckTableSaveButton"
                onClick={onSave}
                disabled={saveDisabled || saveBusy}
                aria-busy={saveBusy}
                aria-label={save}
                title={save}
              >
                <Save size={16} />
                <span className="deckTableLabel">{save}</span>
              </button>
            ) : (
              <span
                className="deckTableSaveState"
                role="status"
                title={t("saved")}
              >
                <CircleCheck size={19} />
                <span className="deckTableAccessible">{t("saved")}</span>
              </span>
            ))}
        </div>
      </div>
      {panel && (
        <div
          key={panel}
          id={id}
          ref={popup}
          tabIndex={-1}
          className="deckTablePopup"
          data-panel={panel}
        >
          {panel === "deck" && (
            <>
              <strong>{deckName}</strong>
              <span className="meta">{summary}</span>
              <DeckAgendaStatusBadge status={agendaStatus} />
              {deckMenu}
            </>
          )}
          {panel === "format" && format && (
            <DeckFormatReview
              {...format}
              {...(chooseFormat && {
                onPreferred: (next) => {
                  chooseFormat(next);
                  close();
                },
              })}
            />
          )}
          {panel === "view" && children}
        </div>
      )}
    </div>
  );
}
