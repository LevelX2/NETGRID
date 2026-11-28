import type { AccessProgress } from "@netgrid/shared";
import { Check, Layers, Puzzle } from "lucide-react";
import { useTranslations } from "use-intl/react";

export function AccessProgressSummary({
  progress,
}: {
  progress: AccessProgress;
}) {
  const t = useTranslations("Actions.access.progress");
  const groups = [
    {
      key: "server_cards",
      label: t(`source.${progress.serverCardOrigin}`),
      current: progress.serverCardsAccessed,
      total: progress.serverCardsTotal,
      Icon: Layers,
    },
    {
      key: "installed_upgrades",
      label: t("source.installed_upgrades"),
      current: progress.installedUpgradesAccessed,
      total: progress.installedUpgradesTotal,
      Icon: Puzzle,
    },
  ];
  return (
    <div className="accessProgressSummary" role="list" aria-label={t("label")}>
      {groups
        .filter((group) => group.total > 0)
        .map((group) => {
          const active = progress.currentAccessGroup === group.key;
          const completed = !active && group.current === group.total;
          return (
            <div
              key={group.key}
              role="listitem"
              className={`accessProgressGroup${active ? " is-active" : ""}${completed ? " is-completed" : ""}`}
              aria-current={active ? "step" : undefined}
            >
              <group.Icon size={17} aria-hidden="true" />
              <span className="accessProgressLabel">
                {group.label}
                {active ? (
                  <span className="srOnly"> · {t("active")}</span>
                ) : null}
              </span>
              <span className="accessProgressTrack" aria-hidden="true">
                <span
                  style={{ width: `${(group.current / group.total) * 100}%` }}
                />
              </span>
              <span className="accessProgressCount">
                {t("count", { current: group.current, total: group.total })}
                {completed ? (
                  <Check size={15} aria-label={t("completed")} />
                ) : null}
              </span>
            </div>
          );
        })}
    </div>
  );
}
