"use client";

import {
  BASE_CARD_SET_ID,
  SELECTABLE_CARD_SETS,
  type CardSetMetadata,
} from "@netgrid/shared";
import { Check, ChevronDown } from "lucide-react";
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
  const checked = (setId: string) => selection[setId] === true;
  const selectionCount = sets.filter((set) => checked(set.setId)).length;
  const selectedCount = t("selectedCount", {
    selected: selectionCount,
    total: sets.length,
  });
  const base = sets.find((set) => set.setId === BASE_CARD_SET_ID);
  if (compact && !base) throw new Error("card_set_picker_base_missing");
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
        const locked = compact && checked(set.setId) && selectionCount === 1;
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
            <img
              className="cardSetCover"
              src={`/set-covers/${encodeURIComponent(set.setId)}.webp`}
              alt=""
              width={384}
              height={624}
              loading="lazy"
              decoding="async"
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
          </label>
        );
      })}
    </div>
  );
  return (
    <div className={`cardSetPicker ${variant} ${className}`.trim()}>
      {compact ? (
        <details
          className="cardSetPickerDisclosure"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }}
        >
          <summary>
            <span className="cardSetPickerSummary" aria-live="polite">
              {selectedCount}
            </span>
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <div className="cardSetPickerList">
            {actions}
            {options}
            <p className="cardSetPickerHelp" id={helpId}>
              {t("atLeastOneSet")}
            </p>
          </div>
        </details>
      ) : (
        <>
          <div className="cardSetPickerHeader">
            <span className="cardSetPickerTitle">{t("title")}</span>
            <span className="cardSetPickerCount" aria-live="polite">
              {selectedCount}
            </span>
            {actions}
          </div>
          {options}
        </>
      )}
    </div>
  );
}
