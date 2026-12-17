import { Dices } from "lucide-react";
import { useTranslations } from "use-intl/react";

export function RunnerCyberPsychosisBadge({ markers }: { markers: number | undefined }) {
  const t = useTranslations("Board.resources");
  if (!markers) return null;
  const label = t("cyberPsychosis", { markers });
  return (
    <span className="resourceStripMetric quiet" role="group" aria-label={label} title={label}>
      <Dices size={13} aria-hidden="true" />
      <strong aria-hidden="true">{markers}</strong>
    </span>
  );
}
