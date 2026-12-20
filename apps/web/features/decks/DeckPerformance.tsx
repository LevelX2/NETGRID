"use client";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "use-intl/react";
import {
  ChartColumn,
  Bot,
  UserRound,
  ChevronDown,
  X,
  Coins,
  ChevronsRight,
  Timer,
  Activity,
  Target,
  ChartNoAxesColumn,
  RotateCw,
} from "lucide-react";
import type {
  DeckPerformanceProfile as Profile,
  DeckPerformanceResponse,
} from "@netgrid/shared";
import { formatPerformanceReading } from "../results/deck-performance-presentation";
import { accountRequest } from "../account/account-client";
import type { StandardDeck } from "../account/account-deck-client";
import { useModalFocus } from "../app-shell/useModalFocus";
import { deckFingerprint, type EditableDeck } from "./deck-table-model";

type Library = {
  standards: StandardDeck[];
  personal: EditableDeck[];
  saved: Record<string, string>;
  account: boolean;
  session: string | undefined;
};
export const DeckPerformanceContext = createContext<Library | null>(null);

export function DeckPerformanceButton({
  id,
  standard = false,
  slot = false,
  disabled = false,
}: {
  id: string;
  standard?: boolean;
  slot?: boolean;
  disabled?: boolean;
}) {
  const library = useContext(DeckPerformanceContext);
  const t = useTranslations("Decks.performance");
  const [host, setHost] = useState<HTMLElement | null>(null);
  const deck = standard
    ? library?.standards.find((d) => d.standardDeckId === id)
    : library?.personal.find((d) => d.deckId === id);
  if (!library || !deck) return null;
  const close = () => setHost(null);
  return (
    <>
      <button
        className={
          slot ? "button deckGuideButton" : "button deckPerformanceButton"
        }
        type="button"
        data-deck-performance=""
        aria-haspopup="dialog"
        disabled={disabled}
        title={slot ? undefined : t("title")}
        data-deck-help={slot ? "" : undefined}
        aria-label={t("open", { deck: deck.name })}
        onClick={(e) => {
          e.currentTarget.focus();
          setHost(
            e.currentTarget.closest<HTMLElement>("[data-theme]") ??
              document.body,
          );
        }}
      >
        <ChartColumn size={15} aria-hidden="true" />
        <span className={slot ? "deckSlotActionText" : undefined}>
          {t("title")}
        </span>
      </button>
      {host &&
        createPortal(
          <PerformanceDialog
            key={JSON.stringify([library.session, standard, id])}
            deck={deck}
            library={library}
            onDismiss={close}
          />,
          host,
        )}
    </>
  );
}

function PerformanceDialog({
  deck,
  library,
  onDismiss,
}: {
  deck: StandardDeck | EditableDeck;
  library: Library;
  onDismiss(): void;
}) {
  const t = useTranslations("Decks.performance");
  const standard = "standardDeckId" in deck;
  const unsaved =
    !standard &&
    library.account &&
    library.saved[deck.deckId] !== deckFingerprint(deck);
  const body = standard
    ? { source: "standard", deckId: deck.standardDeckId, version: deck.version }
    : library.account
      ? { source: "account", deckId: deck.deckId, version: deck.deckVersion }
      : {
          source: "local",
          deckId: deck.deckId,
          side: deck.side,
          identityCardId: deck.identityCardId,
          cards: deck.cards,
        };
  const query = JSON.stringify(body);
  return (
    <DeckPerformanceFrame
      side={deck.side}
      name={deck.name}
      subtitle={
        <>
          {standard ? t("standard") : t("own")} · {t(deck.side)} ·{" "}
          {standard ? "v" + deck.version : t("current")}
        </>
      }
      onDismiss={onDismiss}
    >
      {unsaved ? (
        <div className="performanceNotice" role="status">
          {t("unsaved")}
        </div>
      ) : (
        <PerformanceLoad key={query} query={query} />
      )}
    </DeckPerformanceFrame>
  );
}

export function DeckPerformanceFrame({
  side,
  name,
  subtitle,
  onDismiss,
  children,
  result = false,
}: {
  side: "corp" | "runner";
  name: string;
  subtitle: ReactNode;
  onDismiss(): void;
  children: ReactNode;
  result?: boolean;
}) {
  const t = useTranslations("Decks.performance");
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const title = useId();
  useModalFocus({ dialogRef, initialFocusRef: closeRef, onDismiss });
  return (
    <div
      className={`performanceOverlay ${side}${result ? " resultDeckPerformance" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title}
    >
      <button
        className="performanceBackdrop"
        aria-label={t("close")}
        aria-hidden={result || undefined}
        type="button"
        tabIndex={-1}
        onClick={onDismiss}
      />
      <section className="performancePanel" ref={dialogRef} tabIndex={-1}>
        <header className="performanceHeader">
          <svg
            className="performanceMark"
            viewBox="0 0 52 60"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path
              d="M5 8h24l7 7v36H5z"
              fill="currentColor"
              fillOpacity=".08"
              transform="rotate(-10 20 30)"
              opacity=".55"
            />
            <path d="M12 5h25l7 7v39H12z" fill="var(--panel)" />
            <path d="M17 7h24l8 8v39H17z" fill="var(--panel)" />
            <path
              d="M17 7h24l8 8v39H17z"
              fill="currentColor"
              fillOpacity=".12"
            />
            <path
              d="M41 8v7h7M22 14h6m-6 34h21M23 39l7-9 5 4 8-12M38 22h5v5"
              strokeWidth="2.1"
            />
          </svg>
          <div>
            <strong>{t("title")}</strong>
            <h2 id={title}>{name}</h2>
            <span>{subtitle}</span>
          </div>
          <button
            className="button iconOnly"
            type="button"
            aria-label={t("close")}
            ref={closeRef}
            onClick={onDismiss}
          >
            <X size={18} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

function PerformanceLoad({ query }: { query: string }) {
  const t = useTranslations("Decks.performance");
  const [attempt, retry] = useState(0);
  const [data, setData] = useState<Profile[] | "error" | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    void accountRequest<DeckPerformanceResponse>(
      fetch,
      "/api/decks/performance",
      { method: "POST", body: query, cache: "no-store", signal: abort.signal },
    )
      .then(({ profiles }) => {
        if (abort.signal.aborted) return;
        // Never present one comparison group as the result for all games.
        if (
          !Array.isArray(profiles) ||
          profiles.some(
            (p) => p.controller !== "ai" && p.controller !== "human",
          ) ||
          new Set(profiles.map((p) => p.controller)).size !== profiles.length
        ) {
          setData("error");
          return;
        }
        setData(profiles);
      })
      .catch(() => {
        if (!abort.signal.aborted) setData("error");
      });
    return () => abort.abort();
  }, [attempt, query]);
  if (data === null)
    return (
      <div className="performanceNotice" role="status">
        {t("loading")}
      </div>
    );
  if (data === "error")
    return (
      <div className="performanceNotice" role="alert">
        {t("error")}
        <button
          className="button"
          type="button"
          onClick={() => {
            setData(null);
            retry((n) => n + 1);
          }}
        >
          <RotateCw size={15} />
          {t("retry")}
        </button>
      </div>
    );
  return <DeckPerformanceReadings profiles={data} />;
}

export const deckPerformanceMeasures = [
  ["economy", Coins],
  ["throughput", ChevronsRight],
  ["tempo", Timer],
  ["flow", Activity],
  ["effectiveness", Target],
] as const;
export function DeckPerformanceReadings({ profiles }: { profiles: Profile[] }) {
  const t = useTranslations("Decks.performance");
  const [pilot, setPilot] = useState<Profile["controller"]>(
    profiles[0]?.controller ?? "ai",
  );
  const p = profiles.find((row) => row.controller === pilot);
  return (
    <>
      <div className="performanceStrip">
        <div aria-live="polite" aria-atomic="true">
          <strong>{t("games", { count: p?.games ?? 0 })}</strong>
          {p ? <small>{t("opponents", { count: p.opponents })}</small> : null}
        </div>
        <div
          className="performanceSwitch"
          role="group"
          aria-label={t("controller")}
        >
          {(["ai", "human"] as const).map((type) => (
            <button
              type="button"
              key={type}
              aria-pressed={type === pilot}
              onClick={() => setPilot(type)}
            >
              {type === "ai" ? <Bot size={16} /> : <UserRound size={16} />}
              {t(type)}
            </button>
          ))}
        </div>
      </div>
      {p ? (
        <DeckPerformanceProfileReadings key={p.controller} profile={p} />
      ) : (
        <div className="performanceNotice" role="status">
          <ChartNoAxesColumn size={25} />
          <b>{t("empty")}</b>
          {t(pilot === "ai" ? "noAi" : "noHuman")}
        </div>
      )}
    </>
  );
}

export function DeckPerformanceProfileReadings({
  profile: p,
  explainMissing = false,
}: {
  profile: Profile;
  explainMissing?: boolean;
}) {
  const t = useTranslations("Decks.performance");
  const locale = useLocale();
  const [detail, setDetail] = useState<string | null>(null);
  return (
    <>
      <div className="performanceReadings">
        {deckPerformanceMeasures.map(([key, Icon]) => {
          const value = p[key];
          const missing =
            key === "economy"
              ? p.missingEconomy
              : key === "flow"
                ? p.missingFlow
                : 0;
          const note = missing
            ? t("coverage", { valid: p.games - missing, total: p.games })
            : key === "tempo" && p.neverStarted
              ? t("never", { count: p.neverStarted })
              : null;
          const number =
            value === null
              ? null
              : formatPerformanceReading(locale, key, value);
          return (
            <div className="performanceMeasure" key={key}>
              <button
                type="button"
                aria-expanded={detail === key}
                onClick={() => setDetail(detail === key ? null : key)}
              >
                <span className="performanceSymbol">
                  <Icon size={18} />
                </span>
                <span>
                  <b>{t(`${key}.name`)}</b>
                  <small>{t(`${key}.unit`)}</small>
                </span>
                <span className="performanceValue">
                  {number === null ? (
                    <span aria-label={t("unavailable")}>—</span>
                  ) : key === "tempo" ? (
                    t("turn", { value: number })
                  ) : key === "flow" ? (
                    number + " %"
                  ) : (
                    number
                  )}
                  {note && <small>{note}</small>}
                  {explainMissing && value === null && (
                    <small>
                      {t(
                        key === "tempo"
                          ? "result.noMedian"
                          : "result.noComparableValue",
                      )}
                    </small>
                  )}
                </span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {detail === key ? <p>{t(`${key}.help`)}</p> : null}
            </div>
          );
        })}
      </div>
      {p.games < 5 && (
        <small className="performanceSampleHint">{t("smallSample")}</small>
      )}
    </>
  );
}
