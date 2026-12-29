import { useTranslations } from "use-intl/react";
import { Bot, FastForward, Pause, Play, StepForward } from "lucide-react";
import type { ApiSidePayload } from "@netgrid/shared";

import type { AiAdvancePhase } from "../actions/useAiPacing";
import type { AiPacingMode } from "../settings/settings-model";

type ClientPayload = ApiSidePayload;

export function AiPacingControls({
  presentation,
  phase = "idle",
  mode,
  connection,
  observerMode = false,
  onAdvance,
  onMode,
}: {
  presentation: ClientPayload["aiTurnPresentation"] | undefined;
  phase?: AiAdvancePhase;
  mode: AiPacingMode;
  connection: "offline" | "connecting" | "online";
  observerMode?: boolean;
  onAdvance(): void;
  onMode?(mode: AiPacingMode): void;
}) {
  const t = useTranslations("Settings.aiPacing");
  if (!presentation?.canAdvanceAi) return null;
  const advanceControl =
    phase === "thinking" ? (
      <div
        className="aiStepButton aiThinking"
        role="status"
        data-testid="ai-thinking"
      >
        <span className="aiThinkingLed" aria-hidden="true" />
        {t("thinking")}
      </div>
    ) : (
      <button
        className="aiStepButton"
        data-testid="ai-advance"
        onClick={onAdvance}
        disabled={phase !== "idle" || connection !== "online"}
        type="button"
      >
        {observerMode ? <StepForward size={14} /> : <Bot size={14} />}
        {t(observerMode ? "manual" : "resumeAi")}
      </button>
    );
  if (!observerMode) return advanceControl;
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
      {advanceControl}
    </section>
  );
}
