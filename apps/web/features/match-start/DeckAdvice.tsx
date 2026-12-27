import { useEffect, useState } from "react";
import { useTranslations } from "use-intl/react";
import { DeckPlanRows } from "../decks/DeckPlanRows";
import {
  adviceSelections,
  type AdviceContext,
  type AdviceSelection,
  type AdviceResult,
  type DeckWarning,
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
  const methods = useTranslations("Decks.purpose.plan.methods");
  const { request, conditional, pair } = selection;
  if (result.status === "ready" && !result.warnings.length) return null;
  const name = t(request.variant);
  const title = conditional
    ? t("ifAssigned", { name })
    : pair
      ? t("pair", { name, pair })
      : name;
  if (result.status !== "ready")
    return (
      <p className="matchStartNote">
        {title} · {t("unavailable")}
      </p>
    );
  const message = (w: DeckWarning) => (
    <p key={w.method + w.reason}>
      <strong>
        {title} · {methods(w.method)}
      </strong>{" "}
      {t(w.reason)}
    </p>
  );
  const primary = result.warnings.filter((w) => !w.secondary);
  const secondary = result.warnings.filter((w) => w.secondary);
  return (
    <div className="deckAdvice" role="status">
      {primary.map(message)}
      {primary.length > 0 &&
        result.plan.goals.reduce((n, g) => n + g.methods.length, 0) > 1 && (
          <dl className="standardDeckGuidePurpose">
            <DeckPlanRows plan={result.plan} />
          </dl>
        )}
      {secondary.length > 0 && (
        <details>
          <summary>
            {title} · {t("secondary")}
          </summary>
          {secondary.map(message)}
        </details>
      )}
    </div>
  );
}
