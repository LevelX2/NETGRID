"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { createPortal } from "react-dom";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import type { SelectionId } from "../../lib/presented-player-view";

export function useChoiceInspection(choiceId: SelectionId, title: string) {
  const t = useTranslations("Actions.cardChoice");
  const [inspecting, setInspecting] = useState<SelectionId | null>(null);
  const minimized = inspecting === choiceId;
  const minimize = useRef<HTMLButtonElement>(null);
  const resume = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!minimized) {
      setInspecting(null);
      minimize.current?.focus({ preventScroll: true });
      return;
    }
    resume.current?.focus({ preventScroll: true });
    // Keep scrolling, dragging and card previews available. Keyboard and
    // touch activation of buttons also produce a click.
    const guard = (event: Event) => {
      const target = event.target;
      if (
        target instanceof Element &&
        (resume.current?.contains(target) ||
          target.closest("[data-choice-inspection], .cardTooltip") ||
          // A card face pins its preview. Its separate action marker
          // would immediately submit a single action on double click.
          (event.type === "dblclick" && target.closest("button.card")))
      )
        return;
      event.preventDefault();
      event.stopPropagation();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setInspecting(null);
    };
    document.addEventListener("click", guard, true);
    document.addEventListener("dblclick", guard, true);
    document.addEventListener("submit", guard, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("click", guard, true);
      document.removeEventListener("dblclick", guard, true);
      document.removeEventListener("submit", guard, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [choiceId, minimized]);

  return {
    minimized,
    controls: (
      <>
        <button
          ref={minimize}
          type="button"
          className="button choiceMinimize"
          aria-label={t("inspectBoard")}
          title={t("inspectBoard")}
          onClick={() => setInspecting(choiceId)}
        >
          <ChevronDown size={20} aria-hidden="true" />
        </button>
        {minimized &&
          createPortal(
            <button
              ref={resume}
              type="button"
              className="button choiceResume"
              onClick={() => setInspecting(null)}
            >
              <ChevronUp size={18} aria-hidden="true" />
              <strong>{t("resumeChoice")}</strong>
              <span>{title}</span>
            </button>,
            document.body,
          )}
      </>
    ),
  };
}
