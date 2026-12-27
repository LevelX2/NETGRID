"use client";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { SELECTABLE_CARD_SETS, type RulesFormatId } from "@netgrid/shared";
import {
  SEALED_BOOSTER_PROFILES,
  SEALED_VITAL_PROFILES,
  type SealedFeasibility,
  type SealedSessionView,
  type SealedBuildSettings,
} from "@netgrid/decks";
import { runtimeRandomId } from "../../lib/runtime-id";
import { AccountClientError } from "../account/account-client";
import { SealedAccountPreparations } from "./SealedAccountPreparations";
import type { ApiAccountMatchCapacity } from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
import {
  createSealed,
  proposeSealed,
  type SealedProposalView,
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
  capacity,
}: {
  csrf: string;
  accountId: string | undefined;
  allowed: boolean;
  initialSide: "corp" | "runner" | "random";
  swap: boolean;
  format: RulesFormatId;
  onOpen(view: SealedSessionView): void;
  capacity?: ApiAccountMatchCapacity | undefined;
}) {
  const t = useTranslations("Sealed");
  const locale = useLocale() as AppLocale;
  const [products, setProducts] = useState<SealedProducts>({
    "originalset-v1": 10,
  });
  const [vital, setVital] = useState<SealedVitalSelection>("original-vital");
  const [prepareSwap, setPrepareSwap] = useState(swap);
  const [gamesPlanned, setGamesPlanned] = useState(swap ? 2 : 1);
  const [buildMode, setBuildMode] =
    useState<SealedBuildSettings["timing"]>("sync");
  const [buildMinutes, setBuildMinutes] =
    useState<SealedBuildSettings["initialMinutes"]>(30);
  const [allowDeckSwitch, setAllowDeckSwitch] = useState(false);
  const [betweenBuildMinutes, setBetweenBuildMinutes] =
    useState<SealedBuildSettings["betweenMinutes"]>(10);
  const [allowFallback, setAllowFallback] = useState(false);
  const buildSettings: SealedBuildSettings = {
    timing: buildMode,
    initialMinutes: buildMinutes,
    matchFormat:
      gamesPlanned === 1
        ? "rules_match"
        : prepareSwap
          ? "two_game_side_swap"
          : "fixed_pairing_repeat",
    ...(gamesPlanned > 1
      ? { gamesPlanned: gamesPlanned as 2 | 3 | 4 | 5 | 6 }
      : {}),
    deckChange: gamesPlanned > 1 && allowDeckSwitch,
    betweenMinutes: betweenBuildMinutes,
    allowFallback: gamesPlanned > 1 && allowDeckSwitch && allowFallback,
  };
  const [opponent, setOpponent] = useState<"solo" | "pvp">("solo");
  const [proposal, setProposal] = useState<SealedProposalView>();
  const [refreshKey, setRefreshKey] = useState(0);
  const [preview, setPreview] = useState<{
    key: string;
    result: SealedFeasibility;
  }>();
  const [error, setError] = useState<"quotaFull" | "requestFailed">();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const current = useRef(true);

  const recipe = sealedRecipeForSetup(
    products,
    vital,
    initialSide,
    prepareSwap,
  );
  const key = JSON.stringify([recipe, initialSide, opponent, buildSettings]);
  const total = sealedBoosterTotal(products);
  const feasibility = preview?.key === key ? preview.result : undefined;
  const valid = total >= 120 && total <= 240 && format === "unlimited";
  const storageFull = capacity?.storedEncounters
    ? capacity.storedEncounters.used >= capacity.storedEncounters.limit
    : false;
  const canPreview = allowed && Boolean(csrf) && Boolean(accountId) && valid;
  // A proposal contains no allocation. Both actual reservations are checked at acceptance.
  const canPrepare = canPreview && (opponent === "pvp" || !storageFull);
  useEffect(() => {
    current.current = true;
    return () => {
      current.current = false;
    };
  }, [csrf, accountId]);
  async function run(operation: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await operation();
    } catch (e) {
      if (current.current)
        setError(
          e instanceof AccountClientError &&
            (e.code === "encounter_storage_full" ||
              e.code === "encounter_solo_storage_full")
            ? "quotaFull"
            : "requestFailed",
        );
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
    <section
      className="matchStartSection sealedMatchSection"
      aria-label={t("recipeTitle")}
    >
      <h3>{t("recipeTitle")}</h3>
      <p className="meta">{t("preparationOnly")}</p>
      {!csrf ? <p role="status">{t("accountRequired")}</p> : null}
      {!allowed ? <p role="status">{t("soloOnly")}</p> : null}
      {format !== "unlimited" ? <p role="alert">{t("unlimitedOnly")}</p> : null}
      {storageFull ? <p role="alert">{t("quotaFull")}</p> : null}
      <div className="formGrid">
        <label>
          {t("opponentMode")}
          <select
            value={opponent}
            onChange={(event) => {
              setOpponent(event.currentTarget.value === "pvp" ? "pvp" : "solo");
              setProposal(undefined);
            }}
            disabled={busy}
            data-testid="sealed-opponent-mode"
          >
            <option value="solo">{t("soloPreparation")}</option>
            <option value="pvp">{t("pvpPreparation")}</option>
          </select>
        </label>
        <label>
          {t("preparationSides")}
          <select
            data-testid="sealed-preparation-sides"
            value={prepareSwap ? "side-swap" : "fixed"}
            disabled={busy}
            onChange={(event) => {
              const next = event.currentTarget.value === "side-swap";
              setPrepareSwap(next);
              if (next && gamesPlanned === 1) setGamesPlanned(2);
            }}
          >
            <option value="fixed">{t("fixedPreparation")}</option>
            <option value="side-swap">{t("swapPreparation")}</option>
          </select>
        </label>
        <label>
          {t("seriesGames")}
          <select
            data-testid="sealed-series-games"
            value={gamesPlanned}
            disabled={busy}
            onChange={(event) =>
              setGamesPlanned(Number(event.currentTarget.value))
            }
          >
            {[1, 2, 3, 4, 5, 6]
              .filter((n) => n > 1 || !prepareSwap)
              .map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("buildMode")}
          <select
            data-testid="sealed-build-mode"
            value={buildMode}
            disabled={busy}
            onChange={(event) =>
              setBuildMode(
                event.currentTarget.value as SealedBuildSettings["timing"],
              )
            }
          >
            <option value="sync">{t("sync")}</option>
            <option value="async">{t("async")}</option>
          </select>
        </label>
        {buildMode === "sync" ? (
          <label>
            {t("buildMinutes")}
            <select
              data-testid="sealed-build-minutes"
              value={buildMinutes}
              disabled={busy}
              onChange={(event) =>
                setBuildMinutes(
                  Number(
                    event.currentTarget.value,
                  ) as SealedBuildSettings["initialMinutes"],
                )
              }
            >
              {[15, 30, 45, 60, 90].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {gamesPlanned > 1 ? (
          <label>
            {t("deckSwitch")}
            <select
              data-testid="sealed-deck-switch"
              value={allowDeckSwitch ? "switch" : "fixed"}
              disabled={busy}
              onChange={(event) =>
                setAllowDeckSwitch(event.currentTarget.value === "switch")
              }
            >
              <option value="fixed">{t("fixedDecks")}</option>
              <option value="switch">{t("switchDecks")}</option>
            </select>
          </label>
        ) : null}
        {gamesPlanned > 1 && allowDeckSwitch ? (
          <>
            {buildMode === "sync" ? (
              <label>
                {t("betweenMinutes")}
                <select
                  data-testid="sealed-between-minutes"
                  value={betweenBuildMinutes}
                  disabled={busy}
                  onChange={(event) =>
                    setBetweenBuildMinutes(
                      Number(
                        event.currentTarget.value,
                      ) as SealedBuildSettings["betweenMinutes"],
                    )
                  }
                >
                  {[5, 10, 15].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label>
              <input
                type="checkbox"
                checked={allowFallback}
                disabled={busy}
                onChange={(event) =>
                  setAllowFallback(event.currentTarget.checked)
                }
              />
              {t("fallbackAgreement")}
            </label>
          </>
        ) : null}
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
      {error ? <p role="alert">{t(error)}</p> : null}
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
          disabled={!canPreview || busy}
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
              if (opponent === "pvp") {
                const result = await proposeSealed(
                  { requestId, recipe, initialSide, buildSettings },
                  csrf,
                );
                confirmSealedRequest(
                  window.localStorage,
                  pendingKey,
                  requestId,
                );
                if (current.current) {
                  setProposal(result.proposal);
                  setRefreshKey((n) => n + 1);
                }
              } else {
                const result = await createSealed(
                  { requestId, recipe, initialSide, buildSettings },
                  csrf,
                );
                confirmSealedRequest(
                  window.localStorage,
                  pendingKey,
                  requestId,
                );
                if (current.current) onOpen(result.session);
              }
            })
          }
        >
          {t(opponent === "pvp" ? "createInvitation" : "createPreparation")}
        </button>
      </div>
      {proposal?.invitationCode ? (
        <p role="status">
          {t("shareInvitation")}{" "}
          <input
            readOnly
            value={proposal.invitationCode}
            onFocus={(event) => event.currentTarget.select()}
            aria-label={t("invitationCode")}
          />
        </p>
      ) : null}
      <SealedAccountPreparations
        key={accountId ?? "guest"}
        accountId={accountId}
        csrf={csrf}
        onOpen={onOpen}
        refreshKey={refreshKey}
      />
    </section>
  );
}
