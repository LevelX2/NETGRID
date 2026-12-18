"use client";
import { useLocale, useTranslations } from "use-intl/react";
import { Play } from "lucide-react";
import type { PublicMatchEntry } from "../../lib/client-api";
import { formatAppDateTime } from "../../i18n/format";
import {
  filterAndSortPublicMatches,
  publicMatchParticipants,
} from "./public-games-model";

export function ContinueGames({
  matches: entries,
  ownedIds,
  pending,
  onResume,
  onAll,
  error,
  loading,
}: {
  matches: PublicMatchEntry[];
  ownedIds: ReadonlySet<string>;
  pending: string | null;
  onResume(entry: PublicMatchEntry): void;
  onAll?: (() => void) | undefined;
  error?: string | undefined;
  loading: boolean;
}) {
  const matches = filterAndSortPublicMatches(
    entries.filter((e) => ownedIds.has(e.matchId)),
    "active",
  );
  const t = useTranslations("Games.public");
  const recent = useTranslations("Games.recent");
  const locale = useLocale();
  if (onAll && !matches.length && !error) return null;
  return (
    <section className="continueGames">
      <h3>{recent(onAll ? "latest" : "running")}</h3>
      {error ? (
        <p role="status">{error}</p>
      ) : !matches.length ? (
        <p>{recent(loading ? "loading" : "noneActive")}</p>
      ) : (
        (onAll ? matches.slice(0, 1) : matches).map((entry) => (
          <div key={entry.matchId} className="continueGame">
            <div>
              <strong>
                {publicMatchParticipants(entry)
                  .map((p) => p.displayName + " (" + t(`side.${p.side}`) + ")")
                  .join(" · ")}
              </strong>
              <div>
                {t(`matchMode.${entry.matchMode}`)} ·{" "}
                {t("updated", {
                  date: formatAppDateTime(entry.updatedAt, locale, {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })}
              </div>
            </div>
            <button
              type="button"
              className="button primary"
              disabled={pending !== null}
              onClick={() => onResume(entry)}
            >
              <Play size={16} aria-hidden="true" />
              {t(pending === entry.matchId ? "rejoining" : "rejoin")}
            </button>
          </div>
        ))
      )}
      {onAll && (
        <button className="button subtle" type="button" onClick={onAll}>
          {recent("allMine")}
        </button>
      )}
    </section>
  );
}
