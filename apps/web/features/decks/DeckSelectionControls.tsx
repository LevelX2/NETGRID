"use client";

import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import { publicCardTitle } from "../../app/public-card-presentation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  BookOpen,
  Building2,
  Cable,
  Check,
  ChevronDown,
  Dices,
  Layers,
  Move,
  UserRound,
} from "lucide-react";
import { useTranslations } from "use-intl/react";
import type { DeckFormatReport } from "@netgrid/decks";
import type { RulesFormatId } from "@netgrid/shared";
import { DeckFormatBadges } from "./DeckFormatBadges";
import { localizedDeckValidationIssues } from "../../i18n/deck-validation";

import {
  RANDOM_STANDARD_DECK_SOURCE,
  resolveDeckSlotSelection,
  type DeckSlotSource,
} from "./deck-slot-selection";
import { StandardDeckGuideDialog } from "./StandardDeckGuideDialog";
import {
  standardDeckGuideControlState,
  type DeckSlotSnapshot,
} from "./standard-deck-guide-ui";

export type { DeckSlotSnapshot } from "./standard-deck-guide-ui";

export type DeckSlotSide = "runner" | "corp";

type DeckSlotLocalDeck = {
  deckId: string;
  name: string;
  formatReports?: DeckFormatReport[];
};

type DeckPublicMetadataSummary = {
  deckName: string;
};

type DeckSlotOption = {
  value: string;
  label: string;
  random?: boolean;
  formats?: DeckFormatReport[];
  disabled?: boolean;
  reason?: string;
};

function DeckSlotPicker({
  id,
  label,
  value,
  standardOptions,
  personalOptions,
  disabled,
  onSelect,
}: {
  id: string;
  label: string;
  value: string;
  standardOptions: DeckSlotOption[];
  personalOptions: DeckSlotOption[];
  disabled: boolean;
  onSelect(value: string): void;
}) {
  const t = useTranslations("Decks.selection");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState({ standard: true, personal: true });
  const [showNonMatching, setShowNonMatching] = useState(false);
  const selectedStandard = standardOptions.find(
    (option) => option.value === value,
  );
  const selectedPersonal = personalOptions.find(
    (option) => option.value === value,
  );
  const selected = selectedStandard ?? selectedPersonal;
  const SelectedIcon = selected?.random
    ? Dices
    : selectedPersonal
      ? UserRound
      : Layers;
  const visible = open && !disabled;
  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (disabled) setOpen(false);
    if (!visible) return;
    const buttons = Array.from(
      menuRef.current!.querySelectorAll("button"),
    ).filter(
      (button) => !button.disabled && button.getClientRects().length > 0,
    );
    (
      buttons.find(
        (button) => button.getAttribute("aria-pressed") === "true",
      ) ?? buttons[0]
    )?.focus();
    const dismissOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [disabled, visible]);

  return (
    <div
      className="deckSlotControl"
      ref={rootRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (!visible) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
          return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
          return;
        event.preventDefault();
        const buttons = Array.from(
          menuRef.current!.querySelectorAll("button"),
        ).filter(
          (button) => !button.disabled && button.getClientRects().length > 0,
        );
        const current = buttons.findIndex(
          (button) => button === document.activeElement,
        );
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? buttons.length - 1
              : (current +
                  (event.key === "ArrowDown" ? 1 : -1) +
                  buttons.length) %
                buttons.length;
        buttons[next]?.focus();
      }}
    >
      <button
        id={id}
        ref={triggerRef}
        className="deckSlotTrigger"
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-describedby={`${id}-value`}
        aria-haspopup="dialog"
        aria-expanded={visible}
        aria-controls={`${id}-menu`}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (!visible && ["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <SelectedIcon size={16} aria-hidden="true" />
        <span className="deckSlotName" id={`${id}-value`}>
          {selected?.label ?? t("chooseDeck")}
        </span>
        {!selected?.random ? (
          <DeckFormatBadges
            {...(selected?.formats ? { reports: selected.formats } : {})}
          />
        ) : null}
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <div
        id={`${id}-menu`}
        ref={menuRef}
        className="deckSlotMenu"
        role="dialog"
        aria-label={label}
        hidden={!visible}
      >
        <label className="deckSlotFilter">
          <input
            type="checkbox"
            checked={showNonMatching}
            onChange={(event) => setShowNonMatching(event.target.checked)}
          />
          {t("showNonMatching")}
        </label>
        {(["standard", "personal"] as const).map((group) => {
          const GroupIcon = group === "standard" ? Layers : UserRound;
          const options =
            group === "standard" ? standardOptions : personalOptions;
          return (
            <section className="deckSlotGroup" key={group}>
              <button
                id={`${id}-${group}-heading`}
                className="deckSlotGroupHeading"
                type="button"
                aria-expanded={expanded[group]}
                aria-controls={`${id}-${group}-options`}
                onClick={() =>
                  setExpanded((previous) => ({
                    ...previous,
                    [group]: !previous[group],
                  }))
                }
              >
                <GroupIcon size={16} aria-hidden="true" />
                <span>{t(`groups.${group}`)}</span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              <div
                id={`${id}-${group}-options`}
                role="group"
                aria-labelledby={`${id}-${group}-heading`}
                hidden={!expanded[group]}
              >
                {options
                  .filter((option) => showNonMatching || !option.disabled)
                  .map((option) => {
                    const Icon = option.random ? Dices : GroupIcon;
                    return (
                      <button
                        className="deckSlotOption"
                        key={option.value}
                        type="button"
                        data-deck-value={option.value}
                        aria-pressed={option.value === value}
                        disabled={option.disabled}
                        title={option.reason}
                        onClick={() => {
                          onSelect(option.value);
                          close();
                        }}
                      >
                        <Icon size={16} aria-hidden="true" />
                        <span className="deckSlotName">
                          {option.label}
                          {option.disabled ? (
                            <small>{option.reason}</small>
                          ) : null}
                        </span>
                        {!option.random ? (
                          <DeckFormatBadges
                            {...(option.formats
                              ? { reports: option.formats }
                              : {})}
                          />
                        ) : null}
                        {option.value === value ? (
                          <Check size={15} aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                {options.filter((option) => showNonMatching || !option.disabled)
                  .length === 0 ? (
                  <p className="deckSlotEmpty">{t("noPersonalDecks")}</p>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
      {selected?.disabled ? (
        <small className="deckSlotProblem" role="status">
          {selected.reason}
        </small>
      ) : null}
    </div>
  );
}

export function DeckSlotSelect({
  rulesFormatId,
  requireAiSupported = false,
  label,
  side,
  snapshots,
  localDecks,
  source,
  selectedSnapshotId,
  selectedLocalDeckId,
  disabled = false,
  onSource,
  onSnapshot,
  onLocalDeck,
  onOpenStandardDeck,
  onOpenLocalDeck,
}: {
  rulesFormatId: RulesFormatId | undefined;
  requireAiSupported?: boolean;
  label: string;
  side: DeckSlotSide;
  snapshots: DeckSlotSnapshot[];
  localDecks: DeckSlotLocalDeck[];
  source: DeckSlotSource;
  selectedSnapshotId: string;
  selectedLocalDeckId: string;
  disabled?: boolean;
  onSource(value: DeckSlotSource): void;
  onSnapshot(value: string): void;
  onLocalDeck(value: string): void;
  onOpenStandardDeck?(standardDeckId: string): void;
  onOpenLocalDeck?(deckId: string): void;
}) {
  const t = useTranslations("Decks.selection");
  const issueT = useTranslations("Decks.issues");
  const cardPresentations = useCatalogCardPresentations();
  const cardTitle = (id: number) => publicCardTitle(id, cardPresentations);
  const eligibility = (reports?: DeckFormatReport[]) => {
    const report = reports?.find(
      (entry) => entry.rulesFormatId === rulesFormatId,
    );
    const eligible = Boolean(
      report?.playable && (!requireAiSupported || report.aiPlayable),
    );
    const reasons = report
      ? localizedDeckValidationIssues(report.validation, issueT, cardTitle)
      : [];
    return {
      disabled: !eligible,
      reason: !report
        ? t("checkingFormats")
        : (reasons[0] ??
          (requireAiSupported && !report.aiPlayable
            ? t("notAiSupported")
            : "")),
      ...(reports ? { formats: reports } : {}),
    };
  };
  const SideIcon = side === "runner" ? Cable : Building2;
  const sideLabel = t(`side.${side}`);
  const selectId = useId();
  const guideButtonRef = useRef<HTMLButtonElement>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const resolvedSelection = resolveDeckSlotSelection({
    source,
    selectedSnapshotId,
    selectedLocalDeckId,
    snapshots,
    localDecks,
  });
  const selectedStandardSnapshot =
    resolvedSelection?.source === "snapshot"
      ? snapshots.find(
          (snapshot) =>
            snapshot.deckSnapshotId === resolvedSelection.snapshotId,
        )
      : undefined;
  const selectedStandardDeckId = selectedStandardSnapshot?.sourceDeckId;
  const selectedPersonalDeckId =
    resolvedSelection?.source === "local"
      ? resolvedSelection.localDeckId
      : undefined;
  const guideControl = standardDeckGuideControlState({
    source: resolvedSelection?.source ?? source,
    ...(selectedStandardSnapshot ? { snapshot: selectedStandardSnapshot } : {}),
  });
  const dismissGuide = useCallback(() => {
    setGuideOpen(false);
    window.setTimeout(() => guideButtonRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    setGuideOpen(false);
  }, [
    resolvedSelection?.source,
    resolvedSelection?.source === "snapshot"
      ? resolvedSelection.snapshotId
      : undefined,
  ]);

  return (
    <div className={`deckSlotSelect ${side}`}>
      <label className="deckSlotHeading" htmlFor={selectId}>
        <span className="deckSlotSideIcon" aria-hidden="true">
          <SideIcon size={17} strokeWidth={1.9} />
        </span>
        <span className="deckSlotHeadingText">
          <small>{t("sideArea", { side: sideLabel })}</small>
          <span>{label}</span>
        </span>
      </label>
      <div className="deckSlotControlRow">
        <DeckSlotPicker
          id={selectId}
          label={label}
          value={
            resolvedSelection?.source === RANDOM_STANDARD_DECK_SOURCE
              ? "random:standard"
              : resolvedSelection?.source === "local"
                ? `local:${resolvedSelection.localDeckId}`
                : (resolvedSelection?.snapshotId ?? "")
          }
          disabled={disabled}
          onSelect={(value) => {
            if (value === "random:standard") {
              onSource(RANDOM_STANDARD_DECK_SOURCE);
            } else if (value.startsWith("local:")) {
              onSource("local");
              onLocalDeck(value.slice("local:".length));
            } else {
              onSource("snapshot");
              onSnapshot(value);
            }
          }}
          standardOptions={[
            {
              value: "random:standard",
              label: t("randomStandard"),
              random: true,
              disabled: !snapshots.some(
                (snapshot) => !eligibility(snapshot.formatReports).disabled,
              ),
            },
            ...snapshots.map((snapshot) => ({
              value: snapshot.deckSnapshotId,
              label: t("standard", { name: snapshot.name }),
              ...eligibility(snapshot.formatReports),
            })),
          ]}
          personalOptions={localDecks.map((deck) => ({
            value: `local:${deck.deckId}`,
            label: t("personal", { name: deck.name }),
            ...eligibility(deck.formatReports),
          }))}
        />
        {guideControl ? (
          <button
            ref={guideButtonRef}
            className={`button deckGuideButton status-${guideControl.status}`}
            type="button"
            disabled={disabled || guideControl.disabled}
            title={t(`guide.${guideControl.status}`)}
            aria-label={t(`guide.${guideControl.status}`)}
            onClick={() => setGuideOpen(true)}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span className="deckSlotActionText">
              {t(`guide.${guideControl.status}`)}
            </span>
          </button>
        ) : null}
        {selectedStandardDeckId && onOpenStandardDeck ? (
          <button
            className="button deckTablePreviewButton"
            type="button"
            disabled={disabled}
            title={t("openOnTable")}
            aria-label={t("openOnTable")}
            onClick={() => onOpenStandardDeck(selectedStandardDeckId)}
          >
            <Move size={15} aria-hidden="true" />
            <span className="deckSlotActionText">{t("openOnTable")}</span>
          </button>
        ) : null}
        {selectedPersonalDeckId && onOpenLocalDeck ? (
          <button
            className="button deckTablePreviewButton"
            type="button"
            disabled={disabled}
            title={t("editOnTable")}
            aria-label={t("editOnTable")}
            onClick={() => onOpenLocalDeck(selectedPersonalDeckId)}
          >
            <Move size={15} aria-hidden="true" />
            <span className="deckSlotActionText">{t("editOnTable")}</span>
          </button>
        ) : null}
      </div>
      {guideOpen && guideControl?.guide && selectedStandardSnapshot ? (
        <StandardDeckGuideDialog
          deckName={selectedStandardSnapshot.name}
          side={side}
          guide={guideControl.guide}
          onDismiss={dismissGuide}
        />
      ) : null}
    </div>
  );
}

export function DeckMetadataLine({
  entries,
}: {
  entries: Array<{
    label: string;
    metadata: DeckPublicMetadataSummary | undefined;
  }>;
}) {
  const visible = entries.filter((entry) => entry.metadata);
  if (visible.length === 0) return null;
  return (
    <div className="deckMetadataLine">
      {visible.map((entry) => (
        <span key={entry.label}>
          {entry.label}: {entry.metadata!.deckName}
        </span>
      ))}
    </div>
  );
}
