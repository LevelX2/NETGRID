import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { displayDeckName } from "../../i18n/standard-deck-names";
import { BAD_PUBLICITY_LOSS_THRESHOLD } from "@netgrid/shared";
import {
  adviceSelections,
  type AdviceContext,
  type AdviceSelection,
  type AdviceResult,
  type RouteSupport,
} from "./first-blood-selection";

export function DeckAdvice(context: AdviceContext) {
  return (
    <>
      {adviceSelections(context).map((selection) => (
        <SelectedAdvice key={selection.key} selection={selection} />
      ))}
    </>
  );
}

// Every change of seat, rules, controller, or list remounts this component.
// Even A → B → A must start with an empty result.
function SelectedAdvice({ selection }: { selection: AdviceSelection }) {
  const [result, setResult] = useState<AdviceResult>();
  const { body } = selection;
  useEffect(() => {
    const request = new AbortController();
    void loadAdvice(body, request.signal, setResult);
    return () => request.abort();
  }, [body]);
  return result ? <AdviceText selection={selection} result={result} /> : null;
}

export async function loadAdvice(
  body: string,
  signal: AbortSignal,
  show: (result: AdviceResult) => void,
  fetcher: typeof fetch = fetch,
) {
  try {
    const response = await fetcher("/api/decks/strategy-profile/advice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal,
      cache: "no-store",
    });
    const result: AdviceResult = response.ok
      ? await response.json()
      : { status: "unavailable" };
    if (!signal.aborted) show(result);
  } catch {
    if (!signal.aborted) show({ status: "unavailable" });
  }
}

export function AdviceText({
  selection,
  result,
}: {
  selection: AdviceSelection;
  result: AdviceResult;
}) {
  const t = useTranslations("Decks.advice");
  const plan = useTranslations("Decks.purpose.plan");
  const goals = useTranslations("Decks.purpose.plan.goals");
  const methods = useTranslations("Decks.purpose.plan.methods");
  const { request, conditional, pair } = selection;
  const deckName = displayDeckName(
    selection.deckName,
    request.list.source === "snapshot" ? request.list.id : undefined,
    useLocale(),
  );
  const name = t(request.variant);
  const title = conditional
    ? t("ifAssigned", { name })
    : pair
      ? t("pair", { name, pair })
      : name;
  const heading = (
    <strong>
      {title} · {deckName}
    </strong>
  );
  if (result.status !== "ready")
    return (
      <p className="matchStartNote" role="status">
        {heading} · {t("unavailable")}
      </p>
    );

  const levels = new Set(result.support.map(({ level }) => level));
  const summary = levels.size > 1 ? "mixed" : (result.support[0]?.level ?? "unverified");
  const needsAttention = (item: RouteSupport) =>
    item.level === "unsupported" || item.level === "partial" ||
    result.warnings.some((warning) => !warning.secondary && warning.method === item.method);
  const explanations = result.support.filter((item) => !needsAttention(item));
  const limitations = result.support.filter(needsAttention);
  const secondary = result.warnings.filter((w) => w.secondary);
  const overview = (
    <>
      {heading} · {t("technical")} · {t("strategy")} ({t(summary)})
    </>
  );
  const route = ({ goal, method, level, scope }: RouteSupport) => {
    return (
      <div key={method} className="deckAdviceRoute" data-support={level}>
        <strong className="deckAdviceLevel">{t(level)}</strong>
        {" · "}
        {goal === "bad_publicity"
          ? goals(goal, { points: BAD_PUBLICITY_LOSS_THRESHOLD })
          : goals(goal)}
        {" · "}
        {methods(method)}
        {level === "supported" && <p>{t("supportedExplanation")}</p>}
        {level === "partial" && <p>{t("limited")}</p>}
        {level === "unsupported" && <p>{t("blocked")}</p>}
        {level === "unverified" && goal === "bad_publicity" && (
          <p>
            {t(
              scope === "immediateHit"
                ? "immediateHitUnknown"
                : "publicityUnknown",
            )}
          </p>
        )}
        {scope === "immediateHit" && (
          <details>
            <summary>{t("evidence")}</summary>
            <p>{t("immediateHit")}</p>
            <p>{t("immediateHitScope")}</p>
          </details>
        )}
        {result.warnings
          .filter((w) => !w.secondary && w.method === method)
          .map((w) => (
            <p key={w.reason}>{t(w.reason)}</p>
          ))}
      </div>
    );
  };
  return (
    <div className="deckAdvice" role="status">
      {explanations.length || !result.support.length || result.plan.conditional ? (
        <details>
          <summary>{overview}</summary>
          {result.plan.conditional && (
            <p>
              {plan(result.support.length > 1 ? "conditionalChoices" : "conditional")}
            </p>
          )}
          {explanations.map(route)}
          {!result.support.length && (
            <div className="deckAdviceRoute" data-support="unverified">
              {plan("open")}
              <p>{t("unknown")}</p>
            </div>
          )}
        </details>
      ) : (
        <div>{overview}</div>
      )}
      {limitations.map(route)}
      {secondary.map((w) => (
        <p key={w.method + w.reason}>
          <strong>{t("secondary")} · {methods(w.method)}</strong> {t(w.reason)}
        </p>
      ))}
    </div>
  );
}
