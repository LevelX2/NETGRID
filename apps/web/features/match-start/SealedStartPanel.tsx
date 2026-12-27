"use client";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { SELECTABLE_CARD_SETS, type RulesFormatId } from "@netgrid/shared";
import {
  SEALED_BOOSTER_PROFILES,
  SEALED_VITAL_PROFILES,
  type SealedFeasibility,
  type SealedSessionView,
  type SealedSessionSummary,
} from "@netgrid/decks";
import { runtimeRandomId } from "../../lib/runtime-id";
import type { AppLocale } from "../../i18n/locale";
import {
  createSealed,
  listSealed,
  loadSealed,
  previewSealed,
} from "./sealed-client";
import {
  sealedBoosterTotal,
  sealedPendingRequestKey,
  readOrCreateSealedRequest,
  confirmSealedRequest,
  sealedRecipeForSetup,
  type SealedProducts,
  type SealedVitalSelection,
} from "./sealed-ui-model";

export function SealedStartPanel({
  csrf,
  accountId,
  allowed,
  initialSide,
  swap,
  format,
  onOpen,
}: {
  csrf: string;
  accountId: string | undefined;
  allowed: boolean;
  initialSide: "corp" | "runner" | "random";
  swap: boolean;
  format: RulesFormatId;
  onOpen(view: SealedSessionView): void;
}) {
  const t = useTranslations("Sealed");
  const locale = useLocale() as AppLocale;
  const [products, setProducts] = useState<SealedProducts>({
    "originalset-v1": 10,
  });
  const [vital, setVital] = useState<SealedVitalSelection>("original-vital");
  const [prepareSwap, setPrepareSwap] = useState(swap);
  const [sessions, setSessions] = useState<SealedSessionSummary[]>([]);
  const [preview, setPreview] = useState<{
    key: string;
    result: SealedFeasibility;
  }>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const current = useRef(true);

  const recipe = sealedRecipeForSetup(
    products,
    vital,
    initialSide,
    prepareSwap,
  );
  const key = JSON.stringify([recipe, initialSide]);
  const total = sealedBoosterTotal(products);
  const feasibility = preview?.key === key ? preview.result : undefined;
  const valid = total >= 120 && total <= 240 && format === "unlimited";
  const canPrepare = allowed && Boolean(csrf) && Boolean(accountId) && valid;
  useEffect(() => {
    current.current = true;
    const controller = new AbortController();
    if (csrf && accountId)
      void listSealed(fetch, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) setSessions(result.sessions);
        })
        .catch(() => {
          if (!controller.signal.aborted) setError(true);
        });
    return () => {
      current.current = false;
      controller.abort();
    };
  }, [csrf, accountId]);
  async function run(operation: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(false);
    try {
      await operation();
    } catch {
      if (current.current) setError(true);
    } finally {
      locked.current = false;
      if (current.current) setBusy(false);
    }
  }
  const setName = (id: string) =>
    SELECTABLE_CARD_SETS.find((set) => set.setId === id)?.displayNames[
      locale
    ] ?? id;
  return (
    <section className="matchStartSection" aria-label={t("recipeTitle")}>
      <h3>{t("recipeTitle")}</h3>
      <p className="meta">{t("preparationOnly")}</p>
      {!csrf ? <p role="status">{t("accountRequired")}</p> : null}
      {!allowed ? <p role="status">{t("soloOnly")}</p> : null}
      {format !== "unlimited" ? <p role="alert">{t("unlimitedOnly")}</p> : null}
      <div className="formGrid">
        <label>
          {t("preparationSides")}
          <select
            data-testid="sealed-preparation-sides"
            value={prepareSwap ? "side-swap" : "fixed"}
            disabled={busy}
            onChange={(event) =>
              setPrepareSwap(event.currentTarget.value === "side-swap")
            }
          >
            <option value="fixed">{t("fixedPreparation")}</option>
            <option value="side-swap">{t("swapPreparation")}</option>
          </select>
        </label>
        {SEALED_BOOSTER_PROFILES.map((profile) => (
          <label key={profile.setId}>
            <span>
              {setName(profile.setId)} ·{" "}
              {t("cardsPerBooster", { count: profile.cardsPerPack })}
            </span>
            <input
              type="number"
              min="0"
              max={Math.floor(240 / profile.cardsPerPack)}
              step="1"
              data-testid={`sealed-booster-${profile.setId}`}
              value={products[profile.setId] ?? 0}
              disabled={busy}
              onChange={(event) => {
                const count = event.currentTarget.valueAsNumber;
                setProducts((previous) => ({
                  ...previous,
                  [profile.setId]:
                    Number.isSafeInteger(count) && count >= 0
                      ? Math.min(count, Math.floor(240 / profile.cardsPerPack))
                      : 0,
                }));
              }}
            />
          </label>
        ))}
        <label>
          {t("vitalPack")}
          <select
            value={vital}
            disabled={busy}
            data-testid="sealed-vital-profile"
            onChange={(event) =>
              setVital(event.currentTarget.value as SealedVitalSelection)
            }
          >
            <option value="none">{t("noVital")}</option>
            {SEALED_VITAL_PROFILES.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {t(
                  profile.id === "original-vital"
                    ? "originalVital"
                    : "extendedVital",
                )}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p aria-live="polite" data-testid="sealed-card-count">
        {t("boosterTotal", { count: total, extra: vital === "none" ? 0 : 14 })}
      </p>
      {total < 120 || total > 240 ? <p role="alert">{t("cardRange")}</p> : null}
      {vital !== "none" ? (
        <p className="meta">{t("vitalRoles")}</p>
      ) : (
        <p className="meta">{t("noVitalRisk")}</p>
      )}
      <p className="meta">{t("recommendedMix")}</p>
      {error ? <p role="alert">{t("requestFailed")}</p> : null}
      {feasibility ? (
        <div role="status" data-testid="sealed-feasibility">
          <strong>
            {t(
              feasibility.status === "impossible"
                ? "impossible"
                : feasibility.status === "with-risk"
                  ? "risk"
                  : "secured",
            )}
          </strong>
          <p>
            {t("agendaBounds", {
              required: feasibility.minimumAgendaPointsPerCorpDeck,
              lower: feasibility.individualAgendaLowerBound,
              upper: feasibility.individualAgendaUpperBound,
              combined: feasibility.combinedAgendaUpperBound,
            })}
          </p>
          {feasibility.issues.map((issue, index) => (
            <p key={index}>
              {t(
                issue.code === "agenda_impossible"
                  ? "agendaImpossible"
                  : issue.code === "agenda_risk"
                    ? "agendaRisk"
                    : issue.code === "required_side_cards"
                      ? "sideCardsInsufficient"
                      : "boundIssue",
                {
                  bound: issue.bound,
                  required: issue.required,
                },
              )}
            </p>
          ))}
          <p>{t("deckQuality")}</p>
        </div>
      ) : null}
      <div className="deckActions">
        <button
          type="button"
          className="button"
          disabled={!canPrepare || busy}
          onClick={() =>
            void run(async () => {
              const result = await previewSealed(recipe, csrf);
              if (current.current)
                setPreview({ key, result: result.feasibility });
            })
          }
        >
          {t("preview")}
        </button>
        <button
          type="button"
          className="button primary"
          disabled={
            !canPrepare ||
            busy ||
            !feasibility ||
            feasibility.status === "impossible"
          }
          data-testid="sealed-create"
          onClick={() =>
            void run(async () => {
              if (!accountId) return;
              const pendingKey = sealedPendingRequestKey(accountId, key);
              const requestId = readOrCreateSealedRequest(
                window.localStorage,
                pendingKey,
                runtimeRandomId,
              );
              const result = await createSealed(
                { requestId, recipe, initialSide },
                csrf,
              );
              confirmSealedRequest(window.localStorage, pendingKey, requestId);
              if (current.current) onOpen(result.session);
            })
          }
        >
          {t("createPreparation")}
        </button>
      </div>
      {sessions.length > 0 ? (
        <section aria-label={t("savedPreparations")}>
          <h4>{t("savedPreparations")}</h4>
          {sessions.map((session) => (
            <div key={session.sessionId}>
              <button
                type="button"
                className="button wide"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const result = await loadSealed(session.sessionId);
                    if (current.current) onOpen(result.session);
                  })
                }
              >
                {t("reopen", {
                  date: new Intl.DateTimeFormat(locale, {
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(session.createdAt)),
                  side: t(session.initialSide),
                  status: t(
                    session.status === "registered" ? "registered" : "building",
                  ),
                })}
              </button>
            </div>
          ))}
        </section>
      ) : null}
    </section>
  );
}
