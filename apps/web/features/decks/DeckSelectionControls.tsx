"use client";
import { deckIconFor, type DeckIconId } from "@netgrid/shared";
import { DeckIcon } from "./DeckIcon";
import { DeckPerformanceButton } from "./DeckPerformance";

import { observeMatchViewport } from "../app-shell/ActiveMatchChrome";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
import { standardDeckName } from "../../i18n/standard-deck-names";
import { useLocale, useTranslations } from "use-intl/react";
import type { DeckFormatReport } from "@netgrid/decks";
import type { RulesFormatId } from "@netgrid/shared";
import { DeckFormatBadges } from "./DeckFormatBadges";
import { DeckPurposeInline } from "./DeckPurposeInline";
import {
  DECK_PURPOSE_CLASSES,
  matchesDeckPurpose,
  standardDeckPurpose,
  type DeckPurpose,
  type DeckPurposeFilter,
} from "./standard-deck-purpose";
import { useDeckValidationIssues } from "./useDeckValidationIssues";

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
  iconId?: DeckIconId;
  deckId: string;
  name: string;
  formatReports?: DeckFormatReport[];
};

type DeckSlotOption = {
  iconId?: DeckIconId;
  value: string;
  label: string;
  random?: boolean;
  formats?: DeckFormatReport[];
  disabled?: boolean;
  reason?: string;
  purpose?: DeckPurpose | undefined;
};

function DeckSlotPicker({
  id,
  label,
  side,
  value,
  standardOptions,
  personalOptions,
  disabled,
  onSelect,
}: {
  id: string;
  label: string;
  side: DeckSlotSide;
  value: string;
  standardOptions: DeckSlotOption[];
  personalOptions: DeckSlotOption[];
  disabled: boolean;
  onSelect(value: string): void;
}) {
  const t = useTranslations("Decks.selection");
  const purposeT = useTranslations("Decks.purpose");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const openedByPointer = useRef(false);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState({ standard: true, personal: true });
  const [showNonMatching, setShowNonMatching] = useState(false);
  const [purposeFilter, setPurposeFilter] = useState<DeckPurposeFilter>("all");
  const purposeLabel = (purpose: DeckPurpose, short: boolean) => {
    const name = purposeT(
      `${short ? "shortClasses" : "classes"}.${purpose.primaryClass}`,
    );
    return purpose.status === "inferred"
      ? purposeT("proposal", { name })
      : name;
  };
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
    triggerRef.current?.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    const menu = menuRef.current;
    const trigger = triggerRef.current;
    const filter = filterRef.current;
    if (!visible || !menu || !trigger || !filter) return;

    const slot = trigger.closest(".deckSlotSelect");
    const primaryDecks = slot?.closest(".matchStartDecks");
    const tabs = slot?.closest(".setup")?.querySelector(".entryTabs");
    menu.showPopover();

    const updatePosition = () => {
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportHeight =
        viewport?.height ?? document.documentElement.clientHeight;
      const viewportWidth =
        viewport?.width ?? document.documentElement.clientWidth;
      const margin = 8;
      const gap = 5;
      const anchor = trigger.getBoundingClientRect();
      const slotWidth = slot?.clientWidth ?? anchor.width;
      const width = Math.min(
        slotWidth <= 500 ? slotWidth : anchor.width,
        viewportWidth - 2 * margin,
      );
      menu.style.width = `${width}px`;
      menu.style.left = `${Math.max(
        viewportLeft + margin,
        Math.min(anchor.left, viewportLeft + viewportWidth - margin - width),
      )}px`;

      const heightLimit = Math.min(360, viewportHeight * 0.55);
      const bottomEdge = viewportTop + viewportHeight - margin;
      const topEdge = Math.max(
        viewportTop + margin,
        Math.min(
          (tabs?.getBoundingClientRect().bottom ?? viewportTop) + margin,
          bottomEdge - heightLimit,
        ),
      );
      // Reversing direction must keep the menu next to its own trigger.
      const aboveBottom = Math.min(anchor.top - gap, bottomEdge);
      const belowTop = Math.max(anchor.bottom + gap, topEdge);
      const aboveSpace = aboveBottom - topEdge;
      const belowSpace = bottomEdge - belowTop;
      const preferAbove = side === "runner" && Boolean(primaryDecks);
      const preferredSpace = preferAbove ? aboveSpace : belowSpace;
      const otherSpace = preferAbove ? belowSpace : aboveSpace;
      const above =
        preferredSpace >= Math.min(150, heightLimit) ||
        preferredSpace >= otherSpace
          ? preferAbove
          : !preferAbove;
      const maxHeight = Math.min(
        heightLimit,
        bottomEdge - topEdge,
        Math.max(filter.offsetHeight + 10, above ? aboveSpace : belowSpace),
      );
      menu.style.maxHeight = `${maxHeight}px`;
      const height = menu.offsetHeight;
      const preferredTop = above ? aboveBottom - height : belowTop;
      menu.style.top = `${Math.max(
        topEdge,
        Math.min(preferredTop, bottomEdge - height),
      )}px`;
    };

    const stopObserving = observeMatchViewport(updatePosition);
    const observer = new ResizeObserver(updatePosition);
    observer.observe(trigger);
    observer.observe(menu);
    if (primaryDecks) observer.observe(primaryDecks);
    if (tabs) observer.observe(tabs);
    return () => {
      stopObserving();
      observer.disconnect();
      if (menu.matches(":popover-open")) menu.hidePopover();
    };
  }, [side, visible]);

  useEffect(() => {
    if (disabled) setOpen(false);
    if (!visible) return;
    const buttons = Array.from(
      menuRef.current!.querySelectorAll("button"),
    ).filter(
      (button) => !button.disabled && button.getClientRects().length > 0,
    );
    if (openedByPointer.current) {
      // Start at the group headings even if a personal deck was selected last.
      buttons[0]?.focus({ preventScroll: true });
      const list = menuRef.current!.querySelector(".deckSlotMenuList");
      if (list) list.scrollTop = 0;
    } else {
      (
        buttons.find(
          (button) => button.getAttribute("aria-pressed") === "true",
        ) ?? buttons[0]
      )?.focus();
    }
    // WebKit can blur a focused option without focusing the tapped button.
    // Wait for an actual outside target so the button can receive its click.
    const dismissOutside = (event: PointerEvent | FocusEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [disabled, visible]);

  return (
    <div
      className="deckSlotControl"
      ref={rootRef}
      onKeyDown={(event) => {
        if (!visible) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
          return;
        }
        if (event.target instanceof HTMLSelectElement) return;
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
        onClick={(event) => {
          openedByPointer.current = event.detail > 0;
          setOpen(!open);
        }}
        onKeyDown={(event) => {
          if (!visible && ["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            openedByPointer.current = false;
            setOpen(true);
          }
        }}
      >
        {selected?.iconId ? (
          <DeckIcon id={selected.iconId} />
        ) : (
          <SelectedIcon size={16} aria-hidden="true" />
        )}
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
        popover="manual"
        role="dialog"
        aria-label={label}
      >
        <div className="deckSlotFilter" ref={filterRef}>
          <label className="deckSlotCompatibility" title={t("showNonMatching")}>
            <input
              type="checkbox"
              aria-label={t("showNonMatching")}
              checked={showNonMatching}
              onChange={(event) => setShowNonMatching(event.target.checked)}
            />
            <span className="deckSlotCompatibilityFull">
              {t("showNonMatching")}
            </span>
            <span className="deckSlotCompatibilityShort">
              {t("showNonMatchingShort")}
            </span>
          </label>
          <span className="deckSlotPurposeFilterBox">
            <select
              className="deckSlotPurposeFilter"
              aria-label={purposeT("filter")}
              value={purposeFilter}
              data-active={purposeFilter !== "all"}
              onChange={(event) =>
                setPurposeFilter(event.target.value as DeckPurposeFilter)
              }
            >
              <option value="all">{purposeT("all")}</option>
              {DECK_PURPOSE_CLASSES.map((key) => (
                <option key={key} value={key}>
                  {purposeT(`classes.${key}`)}
                </option>
              ))}
            </select>
          </span>
        </div>
        <div className="deckSlotMenuList">
          {(["standard", "personal"] as const).map((group) => {
            const GroupIcon = group === "standard" ? Layers : UserRound;
            const options =
              group === "standard" ? standardOptions : personalOptions;
            const visibleOptions = options.filter(
              (option) =>
                (showNonMatching || !option.disabled) &&
                (group === "personal" ||
                  matchesDeckPurpose(option, purposeFilter)),
            );
            const emptyFilter =
              group === "standard" &&
              purposeFilter !== "all" &&
              !visibleOptions.some((option) => !option.random);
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
                  {visibleOptions.map((option) => {
                    const Icon = option.random ? Dices : GroupIcon;
                    return (
                      <button
                        className="deckSlotOption"
                        key={option.value}
                        type="button"
                        data-deck-value={option.value}
                        aria-pressed={option.value === value}
                        aria-description={
                          option.purpose
                            ? purposeLabel(option.purpose, false)
                            : undefined
                        }
                        disabled={option.disabled}
                        title={option.reason}
                        onClick={() => {
                          onSelect(option.value);
                          close();
                        }}
                      >
                        {option.iconId ? (
                          <DeckIcon id={option.iconId} />
                        ) : (
                          <Icon size={16} aria-hidden="true" />
                        )}
                        <span className="deckSlotName">
                          {option.purpose ? (
                            <DeckPurposeInline
                              text={option.label}
                              purpose={purposeLabel(option.purpose, true)}
                            />
                          ) : (
                            option.label
                          )}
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
                  {emptyFilter ? (
                    <p className="deckSlotEmpty" role="status">
                      {purposeT("empty")}
                    </p>
                  ) : visibleOptions.length === 0 ? (
                    <p className="deckSlotEmpty">{t("noPersonalDecks")}</p>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      {selected?.disabled ? (
        <small className="deckSlotProblem" role="status">
          {selected.reason}
        </small>
      ) : null}
    </div>
  );
}

function DeckSlotControlRow({ children }: { children: ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const tooltip = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const tip = tooltip.current;
    if (!tip || !anchor || !anchor.isConnected) return;
    // Read the accessible name after React has committed the current locale.
    tip.textContent = anchor.getAttribute("aria-label");
    tip.showPopover();
    const update = () => {
      const box = anchor.getBoundingClientRect();
      const gap = 8;
      const left = box.left + (box.width - tip.offsetWidth) / 2;
      const top =
        box.bottom + gap + tip.offsetHeight <= window.innerHeight
          ? box.bottom + gap
          : box.top - tip.offsetHeight - gap;
      tip.style.left = `${Math.max(gap, Math.min(left, window.innerWidth - tip.offsetWidth - gap))}px`;
      tip.style.top = `${Math.max(gap, top)}px`;
    };
    const stop = observeMatchViewport(update);
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAnchor(null);
    };
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("keydown", dismiss);
      stop();
      if (tip.matches(":popover-open")) tip.hidePopover();
    };
  }, [anchor, children]);

  return (
    <div
      className="deckSlotControlRow"
      onPointerOver={(event) => {
        if (event.pointerType === "mouse")
          setAnchor(
            event.target instanceof Element
              ? event.target.closest<HTMLButtonElement>(
                  "button[data-deck-help]",
                )
              : null,
          );
      }}
      onPointerLeave={() => setAnchor(null)}
      onFocus={(event) => {
        if (
          event.target instanceof HTMLButtonElement &&
          event.target.matches("[data-deck-help]:focus-visible")
        )
          setAnchor(event.target);
      }}
      onBlur={() => setAnchor(null)}
      onClickCapture={() => setAnchor(null)}
    >
      {children}
      {anchor && (
        <span
          ref={tooltip}
          role="tooltip"
          className="deckSlotTooltip"
          popover="manual"
        />
      )}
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
  const locale = useLocale();
  const validationIssues = useDeckValidationIssues();
  const eligibility = (reports?: DeckFormatReport[]) => {
    const report = reports?.find(
      (entry) => entry.rulesFormatId === rulesFormatId,
    );
    const eligible = Boolean(
      report?.playable && (!requireAiSupported || report.aiPlayable),
    );
    const reasons = report ? validationIssues(report.validation) : [];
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
  const performanceDeckId = selectedStandardDeckId ?? selectedPersonalDeckId;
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
      <DeckSlotControlRow>
        <DeckSlotPicker
          id={selectId}
          label={label}
          side={side}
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
              purpose: standardDeckPurpose(
                snapshot.sourceDeckId,
                snapshot.standardDeckVersion,
              ),
              iconId: deckIconFor(snapshot.sourceDeckId),
              label: t("standard", {
                name: standardDeckName(snapshot.sourceDeckId, locale),
              }),
              ...eligibility(snapshot.formatReports),
            })),
          ]}
          personalOptions={localDecks.map((deck) => ({
            value: `local:${deck.deckId}`,
            iconId: deckIconFor(deck.deckId, deck.iconId),
            label: t("personal", { name: deck.name }),
            ...eligibility(deck.formatReports),
          }))}
        />
        {performanceDeckId ? (
          <DeckPerformanceButton
            slot
            disabled={disabled}
            standard={!!selectedStandardDeckId}
            id={performanceDeckId}
            key={performanceDeckId}
          />
        ) : null}
        {guideControl ? (
          <button
            ref={guideButtonRef}
            className={`button deckGuideButton status-${guideControl.status}`}
            type="button"
            disabled={disabled || guideControl.disabled}
            data-deck-help=""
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
            data-deck-help=""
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
            data-deck-help=""
            aria-label={t("editOnTable")}
            onClick={() => onOpenLocalDeck(selectedPersonalDeckId)}
          >
            <Move size={15} aria-hidden="true" />
            <span className="deckSlotActionText">{t("editOnTable")}</span>
          </button>
        ) : null}
      </DeckSlotControlRow>
      {guideOpen && guideControl?.guide && selectedStandardSnapshot ? (
        <StandardDeckGuideDialog
          side={side}
          guide={guideControl.guide}
          onDismiss={dismissGuide}
        />
      ) : null}
    </div>
  );
}
