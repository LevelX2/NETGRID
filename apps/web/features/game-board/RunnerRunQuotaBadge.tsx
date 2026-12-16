import { Gauge } from "lucide-react";
import type { VisibleRunnerRunQuota } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";

export function RunnerRunQuotaBadge({
  status,
}: {
  status: VisibleRunnerRunQuota | undefined;
}) {
  const t = useTranslations("Board.resources");
  if (!status) return null;
  const label = t("runnerRunQuota", {
    runs: status.runsThisTurn,
    markers: status.markers,
  });
  return (
    <span
      className="resourceStripMetric quiet"
      role="group"
      aria-label={label}
      title={label}
    >
      <Gauge size={13} aria-hidden="true" />
      <strong aria-hidden="true">
        {status.runsThisTurn}/{status.markers}
      </strong>
    </span>
  );
}
