"use client";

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
};

type DeckPublicMetadataSummary = {
  deckName: string;
};

type DeckSlotOption = {
  value: string;
  label: string;
  random?: boolean;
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
    ).filter((button) => button.getClientRects().length > 0);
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
        ).filter((button) => button.getClientRects().length > 0);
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
        <span id={`${id}-value`}>{selected?.label ?? t("chooseDeck")}</span>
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
                {options.map((option) => {
                  const Icon = option.random ? Dices : GroupIcon;
                  return (
                    <button
                      className="deckSlotOption"
                      key={option.value}
                      type="button"
                      data-deck-value={option.value}
                      aria-pressed={option.value === value}
                      onClick={() => {
                        onSelect(option.value);
                        close();
                      }}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{option.label}</span>
                      {option.value === value ? (
                        <Check size={15} aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })}
                {options.length === 0 ? (
                  <p className="deckSlotEmpty">{t("noPersonalDecks")}</p>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function DeckSlotSelect({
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
    if (!resolvedSelection) return;
    if (resolvedSelection.source === RANDOM_STANDARD_DECK_SOURCE) return;
    if (resolvedSelection.source === "snapshot") {
      if (source !== "snapshot") onSource("snapshot");
      if (selectedSnapshotId !== resolvedSelection.snapshotId)
        onSnapshot(resolvedSelection.snapshotId);
      return;
    }
    if (source !== "local") onSource("local");
    if (selectedLocalDeckId !== resolvedSelection.localDeckId)
      onLocalDeck(resolvedSelection.localDeckId);
  }, [
    onLocalDeck,
    onSnapshot,
    onSource,
    resolvedSelection,
    selectedLocalDeckId,
    selectedSnapshotId,
    source,
  ]);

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
              label: t("randomStandard", { side: sideLabel }),
              random: true,
            },
            ...snapshots.map((snapshot) => ({
              value: snapshot.deckSnapshotId,
              label: t("standard", { name: snapshot.name, side: sideLabel }),
            })),
          ]}
          personalOptions={localDecks.map((deck) => ({
            value: `local:${deck.deckId}`,
            label: t("personal", { name: deck.name, side: sideLabel }),
          }))}
        />
        {guideControl ? (
          <button
            ref={guideButtonRef}
            className={`button deckGuideButton status-${guideControl.status}`}
            type="button"
            disabled={disabled || guideControl.disabled}
            title={t(`guide.${guideControl.status}`)}
            onClick={() => setGuideOpen(true)}
          >
            <BookOpen size={15} aria-hidden="true" />
            {t(`guide.${guideControl.status}`)}
          </button>
        ) : null}
        {selectedStandardDeckId && onOpenStandardDeck ? (
          <button
            className="button deckTablePreviewButton"
            type="button"
            disabled={disabled}
            title={t("openOnTable")}
            onClick={() => onOpenStandardDeck(selectedStandardDeckId)}
          >
            <Move size={15} aria-hidden="true" />
            {t("openOnTable")}
          </button>
        ) : null}
        {selectedPersonalDeckId && onOpenLocalDeck ? (
          <button
            className="button deckTablePreviewButton"
            type="button"
            disabled={disabled}
            title={t("editOnTable")}
            onClick={() => onOpenLocalDeck(selectedPersonalDeckId)}
          >
            <Move size={15} aria-hidden="true" />
            {t("editOnTable")}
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
