import { useTranslations } from "use-intl/react";
import { Bot, FastForward, Pause, Play, StepForward } from "lucide-react";
import type { ApiSidePayload } from "@netgrid/shared";

import type { AiPacingMode } from "../settings/settings-model";

type ClientPayload = ApiSidePayload;

export function AiPacingControls({
  presentation,
  mode,
  connection,
  observerMode = false,
  onAdvance,
  onMode,
}: {
  presentation: ClientPayload["aiTurnPresentation"] | undefined;
  mode: AiPacingMode;
  connection: "offline" | "connecting" | "online";
  observerMode?: boolean;
  onAdvance(): void;
  onMode?(mode: AiPacingMode): void;
}) {
  const t = useTranslations("Settings.aiPacing");
  if (!presentation?.canAdvanceAi) return null;
  const advanceButton = (
    <button
      className="aiStepButton"
      data-testid="ai-advance"
      onClick={onAdvance}
      disabled={connection !== "online"}
      type="button"
    >
      {observerMode ? <StepForward size={14} /> : <Bot size={14} />}
      {t(observerMode ? "manual" : mode === "manual" ? "aiStep" : "resumeAi")}
    </button>
  );
  if (!observerMode) return advanceButton;
  return (
    <section className="section aiPacingPanel" data-testid="ai-pacing">
      <div className="sectionTitleLine">
        <h2>{t("simulationControls")}</h2>
        <Bot size={16} />
      </div>
      <p className="aiPacingHint">{t(`hint.${mode}`)}</p>
      {onMode ? (
        <div
          className="aiPacingModeButtons"
          role="group"
          aria-label={t("simulationSpeed")}
        >
          <button
            className={`button ${mode === "manual" ? "active" : ""}`}
            onClick={() => onMode("manual")}
            type="button"
          >
            <Pause size={14} /> {t("pause")}
          </button>
          <button
            className={`button ${mode === "paced" ? "active" : ""}`}
            onClick={() => onMode("paced")}
            type="button"
          >
            <Play size={14} /> {t("resume")}
          </button>
          <button
            className={`button ${mode === "fast" ? "active" : ""}`}
            onClick={() => onMode("fast")}
            type="button"
          >
            <FastForward size={14} /> {t("fast")}
          </button>
        </div>
      ) : null}
      {advanceButton}
    </section>
  );
}
