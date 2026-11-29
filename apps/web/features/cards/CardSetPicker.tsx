"use client";

import {
  BASE_CARD_SET_ID,
  SELECTABLE_CARD_SETS,
  type CardSetMetadata,
} from "@netgrid/shared";
import { Check, ChevronDown, LockKeyhole } from "lucide-react";
import { useId } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type { AppLocale } from "../../i18n/locale";

export function CardSetPicker({
  selection,
  counts,
  variant = "direct",
  sets = SELECTABLE_CARD_SETS,
  testIdPrefix,
  className = "",
  onSelectionChange,
}: {
  selection: Readonly<Record<string, boolean>>;
  counts?: Readonly<Record<string, number>>;
  variant?: "direct" | "compact";
  sets?: readonly CardSetMetadata[];
  testIdPrefix: string;
  className?: string;
  onSelectionChange(selection: Record<string, boolean>): void;
}) {
  const t = useTranslations("CardSets");
  const locale = useLocale() as AppLocale;
  const helpId = useId();
  const compact = variant === "compact";
  const checked = (setId: string) =>
    (compact && setId === BASE_CARD_SET_ID) || selection[setId] === true;
  const selectedCount = sets.filter((set) => checked(set.setId)).length;
  const base = sets.find((set) => set.setId === BASE_CARD_SET_ID);
  if (compact && !base) throw new Error("card_set_picker_base_missing");
  const summary =
    compact && base
      ? selectedCount === 1
        ? base.displayNames[locale]
        : t("baseAndAddons", {
            base: base.displayNames[locale],
            count: selectedCount - 1,
          })
      : t("title");
  const selectAll = (enabled: boolean) =>
    onSelectionChange(
      Object.fromEntries(
        sets.map((set) => [
          set.setId,
          enabled || (compact && set.setId === BASE_CARD_SET_ID),
        ]),
      ),
    );
  const actions = (
    <div className="cardSetPickerActions">
      <button type="button" onClick={() => selectAll(true)}>
        {t("all")}
      </button>
      <button type="button" onClick={() => selectAll(false)}>
        {t(compact ? "baseOnly" : "none")}
      </button>
    </div>
  );
  const options = (
    <div className="cardSetPickerOptions" role="group" aria-label={t("title")}>
      {sets.map((set) => {
        const locked = compact && set.setId === BASE_CARD_SET_ID;
        const count = counts?.[set.setId];
        const disabled = locked || count === 0;
        return (
          <label
            key={set.setId}
            className={`cardSetOption${checked(set.setId) ? " checked" : ""}${disabled && !locked ? " unavailable" : ""}${locked ? " locked" : ""}`}
          >
            <input
              type="checkbox"
              checked={checked(set.setId)}
              disabled={disabled}
              aria-describedby={locked ? helpId : undefined}
              data-testid={`${testIdPrefix}-${set.setId}`}
              onChange={(event) =>
                onSelectionChange({
                  ...selection,
                  [set.setId]: event.target.checked,
                })
              }
            />
            <span className="cardSetOptionCheck" aria-hidden="true">
              {checked(set.setId) ? <Check size={14} /> : null}
            </span>
            <span className="cardSetOptionName">
              {set.displayNames[locale]}
            </span>
            {count !== undefined ? (
              <span className="cardSetOptionCount">{count}</span>
            ) : null}
            {locked ? (
              <LockKeyhole
                className="cardSetOptionLock"
                size={14}
                aria-hidden="true"
              />
            ) : null}
          </label>
        );
      })}
    </div>
  );
  const countLabel = (
    <span className="cardSetPickerCount" aria-live="polite">
      {t("selectedCount", { selected: selectedCount, total: sets.length })}
    </span>
  );
  return (
    <div className={`cardSetPicker ${variant} ${className}`.trim()}>
      {compact ? (
        <>
          <details
            className="cardSetPickerDisclosure"
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }}
          >
            <summary>
              <span className="cardSetPickerSummary">{summary}</span>
              {countLabel}
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="cardSetPickerList">
              {actions}
              {options}
            </div>
          </details>
          <p className="cardSetPickerHelp" id={helpId}>
            {t("alwaysIncluded", { base: base!.displayNames[locale] })}
          </p>
        </>
      ) : (
        <>
          <div className="cardSetPickerHeader">
            <span className="cardSetPickerTitle">{t("title")}</span>
            {countLabel}
            {actions}
          </div>
          {options}
        </>
      )}
    </div>
  );
}
