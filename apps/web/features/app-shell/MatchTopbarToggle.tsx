import { ChevronDown, ChevronUp } from "lucide-react";
import { useTranslations } from "use-intl/react";

export function MatchTopbarToggle({
  hidden,
  badge,
  onToggle,
}: {
  hidden: boolean;
  badge?: import("react").ReactNode;
  onToggle(): void;
}) {
  const t = useTranslations("AppShell.topbar");
  const label = t(hidden ? "showTopbar" : "hideTopbar");
  const Chevron = hidden ? ChevronDown : ChevronUp;
  return (
    <button
      type="button"
      className="matchTopbarToggle"
      aria-controls="match-topbar"
      aria-expanded={!hidden}
      aria-label={label}
      title={label}
      onClick={onToggle}
    >
      <Chevron aria-hidden size={16} />
      {badge}
    </button>
  );
}
