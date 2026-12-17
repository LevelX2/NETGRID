import { ChevronDown, ChevronUp, History, Image } from "lucide-react";

export function RailToggle({
  panel,
  collapsed,
  label,
  description,
  onToggle,
}: {
  panel: "preview" | "chronicle";
  collapsed: boolean;
  label: string;
  description?: string | undefined;
  onToggle(): void;
}) {
  const Icon = panel === "preview" ? Image : History;
  const Chevron = collapsed ? ChevronDown : ChevronUp;
  return (
    <button
      type="button"
      className={`railToggle ${panel}Toggle`}
      aria-expanded={!collapsed}
      aria-label={label}
      aria-description={description}
      title={description ? label + " Â· " + description : label}
      onClick={onToggle}
    >
      {collapsed && <Icon aria-hidden size={12} />}
      <Chevron aria-hidden size={16} />
    </button>
  );
}
