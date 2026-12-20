"use client";
import { useLocale, useTranslations } from "use-intl/react";
import { Play } from "lucide-react";
import type { ApiAccountActiveMatch } from "@netgrid/shared";
import { formatAppDateTime } from "../../i18n/format";

export function ContinueGames({
  matches,
  pending,
  onResume,
  onAll,
  error,
  loading,
}: {
  matches: ApiAccountActiveMatch[];
  pending: string | null;
  onResume(entry: ApiAccountActiveMatch): void;
  onAll?: (() => void) | undefined;
  error?: string | undefined;
  loading: boolean;
}) {
  const access = useTranslations("MatchStart.access");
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
                {(["runner", "corp"] as const)
                  .map((side) => {
                    const name = entry.participantNames[side]?.trim();
                    const label = t(`side.${side}`);
                    return name ? `${name} (${label})` : label;
                  })
                  .join(" · ")}
              </strong>
              <div>
                {!entry.isPublic && `${access("private")} · `}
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
