import { UnfoldHorizontal, UnfoldVertical } from "lucide-react";
import { useTranslations } from "use-intl/react";

import { useBoardLayout } from "./BoardLayout";

/** Switches between the two arrangements of the board with one click. */
export function BoardViewToggle() {
  const t = useTranslations("Board.layout");
  const { boardView = "tall", setBoardView, phone } = useBoardLayout();
  if (phone || !setBoardView) return null;
  const next = boardView === "wide" ? "tall" : "wide";
  const Icon = next === "wide" ? UnfoldHorizontal : UnfoldVertical;
  const label = t(`viewSwitch.${next}`);
  return (
    <button
      type="button"
      className="matchTopbarToggle boardViewToggle"
      aria-label={label}
      title={label}
      onClick={() => setBoardView(next)}
    >
      <Icon aria-hidden size={18} />
    </button>
  );
}
