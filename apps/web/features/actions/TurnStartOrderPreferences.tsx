"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Side, VisibleCard } from "@netgrid/shared";
import { useLocale } from "use-intl/react";
import type {
  LegalAction,
  PlayerView,
  SelectionId,
} from "../../lib/presented-player-view";
import { actionPresentationText } from "../../i18n/action-presentation";
import {
  automaticTurnStartOrderSelection,
  parseTurnStartOrderPreferences,
  turnStartOrderStorageKey,
  type TurnStartOrderPreference,
  type TurnStartOrderPreferences,
} from "./turn-start-order";

export type TurnStartOrderSettings = {
  side: Side | undefined;
  preferences: TurnStartOrderPreferences;
  ready: boolean;
  error: boolean;
  setPreference(sourceId: string, preference: TurnStartOrderPreference): void;
  reset(): void;
};

// Replay/catalog surfaces deliberately have no live preference controller.
export const TurnStartOrderPreferencesContext =
  createContext<TurnStartOrderSettings | null>(null);

export function useTurnStartOrderPreferences(
  matchId: string | undefined,
  side: Side | undefined,
): TurnStartOrderSettings {
  const key =
    matchId && side ? turnStartOrderStorageKey(matchId, side) : undefined;
  const [stored, setStored] = useState<{
    key: string | undefined;
    preferences: TurnStartOrderPreferences;
    error: boolean;
  }>();
  useEffect(() => {
    if (!key) return;
    const load = () => {
      try {
        setStored({
          key,
          preferences: parseTurnStartOrderPreferences(
            window.localStorage.getItem(key),
          ),
          error: false,
        });
      } catch {
        // Fail closed: no automatic submission; show an error and an explicit reset.
        setStored({ key, preferences: {}, error: true });
      }
    };
    load();
    const sync = (event: StorageEvent) => {
      if (
        event.storageArea === window.localStorage &&
        (event.key === key || event.key === null)
      )
        load();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);
  const current = stored?.key === key ? stored : undefined;
  const write = useCallback(
    (preferences: TurnStartOrderPreferences) => {
      if (!key) return;
      try {
        if (Object.keys(preferences).length === 0)
          window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, JSON.stringify(preferences));
        setStored({ key, preferences, error: false });
      } catch {
        setStored({ key, preferences, error: true });
      }
    },
    [key],
  );
  return {
    side,
    preferences: current?.preferences ?? {},
    ready: Boolean(key && current && !current.error),
    error: Boolean(current?.error),
    setPreference(sourceId, preference) {
      if (!current || current.error) return;
      const next = { ...current.preferences };
      if (preference === "ask") delete next[sourceId];
      else next[sourceId] = preference;
      write(next);
    },
    reset() {
      write({});
    },
  };
}

export function useAutomaticTurnStartOrder({
  matchId,
  view,
  settings,
  disabled,
  submit,
}: {
  matchId: string | undefined;
  view: PlayerView | undefined;
  settings: TurnStartOrderSettings;
  disabled: boolean;
  submit(
    action: LegalAction,
    choiceId: SelectionId,
    ids: SelectionId[],
  ): boolean;
}) {
  const submitted = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!matchId || !view || disabled || !settings.ready || !settings.side)
      return;
    const selection = automaticTurnStartOrderSelection(
      view,
      settings.side,
      settings.preferences,
    );
    if (!selection) return;
    const key = `${matchId}:${view.side}:${view.stateVersion}:${selection.action.actionId}:${selection.choiceId}:${selection.optionId}`;
    if (submitted.current === key) return;
    if (submit(selection.action, selection.choiceId, [selection.optionId]))
      submitted.current = key;
  }, [matchId, view, settings, disabled, submit]);
}

export function useCardTurnStartOrderSettings(card: VisibleCard | undefined) {
  const settings = useContext(TurnStartOrderPreferencesContext);
  return settings?.side &&
    card?.known &&
    card.turnStartOrderSide === settings.side
    ? settings
    : null;
}

export function TurnStartOrderPreferenceControls({
  sourceId,
  menu = false,
  disabled = false,
}: {
  sourceId: string;
  menu?: boolean;
  disabled?: boolean;
}) {
  const settings = useContext(TurnStartOrderPreferencesContext);
  const locale = useLocale();
  if (!settings) return null;
  const preference = settings.preferences[sourceId] ?? "ask";
  return (
    <div
      className={`turnStartOrderPreferences${menu ? " inCardMenu" : ""}`}
      role="group"
      aria-label={actionPresentationText(
        locale,
        "turnStartOrderPreferenceTitle",
      )}
    >
      {menu ? (
        <p className="meta">
          {actionPresentationText(locale, "turnStartOrderPreferenceTitle")}
        </p>
      ) : null}
      {(["first", "any", "ask", "last"] as const).map((value) => (
        <button
          type="button"
          key={value}
          className={`button${menu ? " cardActionButton" : ""}${preference === value ? " primary" : ""}`}
          role={menu ? "menuitemradio" : undefined}
          aria-checked={menu ? preference === value : undefined}
          aria-pressed={menu ? undefined : preference === value}
          disabled={disabled || !settings.ready}
          data-testid={`turn-start-order-${value}`}
          onClick={() => settings.setPreference(sourceId, value)}
        >
          {actionPresentationText(
            locale,
            value === "first"
              ? "turnStartOrderFirst"
              : value === "any"
                ? "turnStartOrderAny"
                : value === "last"
                  ? "turnStartOrderLast"
                  : "turnStartOrderAsk",
          )}
        </button>
      ))}
    </div>
  );
}

export function TurnStartOrderStorageError({
  settings,
}: {
  settings: TurnStartOrderSettings;
}) {
  const locale = useLocale();
  if (!settings.error) return null;
  return (
    <div className="section" role="alert">
      <p>{actionPresentationText(locale, "turnStartOrderStorageError")}</p>
      <button className="button" type="button" onClick={settings.reset}>
        {actionPresentationText(locale, "turnStartOrderReset")}
      </button>
    </div>
  );
}
