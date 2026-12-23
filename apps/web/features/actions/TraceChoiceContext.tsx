"use client";

import { readChoiceBindings } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import type { PlayerView } from "../../lib/presented-player-view";

export function traceForChoice(view: PlayerView): PlayerView["trace"] {
  const { trace, pendingChoice: choice } = view;
  if (
    !trace ||
    !choice ||
    readChoiceBindings(choice.source, "trace")?.traceId !== trace.traceId
  )
    return undefined;
  if (choice.sourceCardDefinitionId !== trace.sourceDefinitionId)
    throw Error("trace_choice_context_source_missing");
  return trace;
}

export function TraceChoiceContext({
  trace,
}: {
  trace: NonNullable<PlayerView["trace"]>;
}) {
  const t = useTranslations("Actions.traceContext");
  const modern = trace.profile === "modern_open";
  return (
    <aside
      className="traceChoiceContext"
      data-testid="trace-choice-context"
      aria-label={t("title")}
    >
      <div className="traceChoiceHeadline">
        <strong>
          {t(modern ? "printedBase" : "limit", {
            amount: modern ? trace.printedTrace : trace.effectiveTraceLimit,
          })}
        </strong>
        <span>{t(`profile.${trace.profile}`)}</span>
      </div>
      <p className="meta">{t(`help.${trace.profile}`)}</p>
      {trace.baseStrengthBonus !== undefined &&
      trace.baseStrengthBonus !== 0 ? (
        <p>{t("bonus", { amount: trace.baseStrengthBonus })}</p>
      ) : null}
      {trace.corpStrength !== undefined ? (
        <p data-testid="trace-corp-strength">
          {t("corpStrength", { amount: trace.corpStrength })}
        </p>
      ) : null}
      {trace.runnerLink !== undefined ? (
        <p>{t("runnerLink", { amount: trace.runnerLink })}</p>
      ) : null}
    </aside>
  );
}
