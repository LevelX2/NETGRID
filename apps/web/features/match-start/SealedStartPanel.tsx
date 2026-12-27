"use client";
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Link2,
  Minus,
  Package,
  Plus,
  ScanLine,
  ArrowRight,
} from "lucide-react";
import { MatchStartChoice } from "./MatchStartChoiceSections";
import { CardSetCover } from "../cards/CardSetCover";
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
  const choices = useTranslations("MatchStart.choices");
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
  const checkDetails = feasibility ? (
    <>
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
    </>
  ) : null;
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
  return (
    <section className="sealedSetup" aria-label={t("recipeTitle")}>
      {!csrf ? <p role="status">{t("accountRequired")}</p> : null}
      {!allowed ? <p role="status">{t("soloOnly")}</p> : null}
      {format !== "unlimited" ? <p role="alert">{t("unlimitedOnly")}</p> : null}
      {storageFull ? <p role="alert">{t("quotaFull")}</p> : null}
      <section
        className="matchStartSection"
        aria-label={choices("playModeTitle")}
      >
        <p className="eyebrow">{choices("playModeTitle")}</p>
        <div
          className="matchStartChoices sealedPair"
          data-testid="sealed-opponent-mode"
        >
          {(["pvp", "solo"] as const).map((mode) => {
            const Icon = mode === "solo" ? Bot : Link2;
            return (
              <MatchStartChoice
                key={mode}
                description={t(
                  mode === "solo" ? "botBuildHelp" : "pvpStartHelp",
                )}
                disabled={busy}
                testId={`sealed-opponent-${mode}`}
                selected={opponent === mode}
                onSelect={() => {
                  if (opponent === mode) return;
                  setOpponent(mode);
                  setProposal(undefined);
                }}
              >
                <Icon size={16} aria-hidden="true" />
                {t(mode === "solo" ? "soloPreparation" : "pvpPreparation")}
              </MatchStartChoice>
            );
          })}
        </div>
      </section>
      <section
        className="matchStartSection"
        aria-label={choices("formatTitle")}
      >
        <p className="eyebrow">{choices("formatTitle")}</p>
        <div className="matchStartFormatRow">
          <div
            className="matchStartChoices"
            data-testid="sealed-preparation-sides"
          >
            <MatchStartChoice
              disabled={busy}
              selected={!prepareSwap}
              testId="sealed-fixed"
              description={t("fixedHint")}
              onSelect={() => setPrepareSwap(false)}
            >
              {choices("format.fixed_pairing_repeat.title")}
            </MatchStartChoice>
            <MatchStartChoice
              disabled={busy}
              selected={prepareSwap}
              testId="sealed-side-swap"
              description={t("bothSidesHint")}
              onSelect={() => {
                setPrepareSwap(true);
                if (gamesPlanned === 1) setGamesPlanned(2);
              }}
            >
              {choices("format.two_game_side_swap.title")}
            </MatchStartChoice>
          </div>
          <select
            className="matchStartSeriesLength"
            aria-label={t("seriesGames")}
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
                  {choices("gameCount", { count: n })}
                </option>
              ))}
          </select>
        </div>
        {prepareSwap ? (
          <p className="matchStartNote matchStartSeriesHelp">
            {t("bothSidesHint")}
          </p>
        ) : null}
      </section>
      <div className="sealedTiming">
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
            {t("initialTime")}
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
                  {t("minuteValue", { count: n })}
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
              <option value="fixed">{t("keepDecks")}</option>
              <option value="switch">{t("changeDecks")}</option>
            </select>
          </label>
        ) : null}
        {gamesPlanned > 1 && allowDeckSwitch ? (
          <>
            {buildMode === "sync" ? (
              <label>
                {t("betweenTime")}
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
                      {t("minuteValue", { count: n })}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="sealedFallback">
              <input
                type="checkbox"
                checked={allowFallback}
                disabled={busy}
                onChange={(event) =>
                  setAllowFallback(event.currentTarget.checked)
                }
              />
              <span>{t("fallbackAgreement")}</span>
            </label>
          </>
        ) : null}
      </div>
      <section className="sealedProducts" aria-label={t("poolTitle")}>
        <div className="sealedPoolHeading">
          <h3>
            <Package size={18} aria-hidden="true" />
            {t("poolTitle")}
          </h3>
          <p aria-live="polite" data-testid="sealed-card-count">
            {t("boosterTotal", {
              count: total,
              extra: vital === "none" ? 0 : 14,
            })}
          </p>
        </div>
        <div className="sealedPacks">
          {SEALED_BOOSTER_PROFILES.map((profile) => {
            const set = SELECTABLE_CARD_SETS.find(
              (item) => item.setId === profile.setId,
            );
            if (!set)
              throw new Error(
                `Missing metadata for Sealed set ${profile.setId}`,
              );
            const name = set.displayNames[locale];
            const amount = products[profile.setId] ?? 0;
            const max = Math.floor(240 / profile.cardsPerPack);
            const id = `sealed-booster-${profile.setId}`;
            function changeAmount(count: number) {
              setProducts((previous) => ({
                ...previous,
                [profile.setId]:
                  Number.isSafeInteger(count) && count >= 0
                    ? Math.min(count, max)
                    : 0,
              }));
            }
            return (
              <div
                className="sealedPack"
                key={profile.setId}
                data-selected={amount > 0}
              >
                <label htmlFor={id}>
                  <CardSetCover set={set} />
                  <strong>{name}</strong>
                  <small>
                    {t("packSize", { count: profile.cardsPerPack })}
                  </small>
                </label>
                <div className="sealedStepper">
                  <button
                    type="button"
                    aria-label={t("lessBooster", { set: name })}
                    disabled={busy || amount === 0}
                    onClick={() => changeAmount(amount - 1)}
                  >
                    <Minus size={15} aria-hidden="true" />
                  </button>
                  <input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max={max}
                    step="1"
                    data-testid={id}
                    value={amount}
                    disabled={busy}
                    onChange={(event) =>
                      changeAmount(event.currentTarget.valueAsNumber)
                    }
                  />
                  <button
                    type="button"
                    aria-label={t("moreBooster", { set: name })}
                    disabled={busy || amount >= max}
                    onClick={() => changeAmount(amount + 1)}
                  >
                    <Plus size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="sealedVital">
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
                      : "extendedVitalShort",
                  )}
                </option>
              ))}
            </select>
          </label>
          <div className="sealedVitalInfo">
            <p className="meta">
              {vital === "extended-vital" ? (
                <strong>{t("extendedVital")} · </strong>
              ) : null}
              {t(vital === "none" ? "boostersOnly" : "vitalRoles")}
            </p>
            <details className="sealedPoolHelp">
              <summary>{t("poolHelp")}</summary>
              <p>{t("preparationOnly")}</p>
              <p>{t("recommendedMix")}</p>
            </details>
          </div>
        </div>
      </section>
      {total < 120 || total > 240 ? <p role="alert">{t("cardRange")}</p> : null}
      {error ? <p role="alert">{t(error)}</p> : null}
      {feasibility ? (
        <div
          className="sealedResult"
          role="status"
          data-status={feasibility.status}
          data-testid="sealed-feasibility"
        >
          {feasibility.status === "agenda-secured" ? (
            <details>
              <summary>
                <span>{t("secured")}</span> · {t("checkDetails")}
              </summary>
              {checkDetails}
            </details>
          ) : (
            <>
              <strong>
                {t(feasibility.status === "impossible" ? "impossible" : "risk")}
              </strong>
              {checkDetails}
            </>
          )}
        </div>
      ) : null}
      <div className="sealedStartActions">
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
          <ScanLine size={16} aria-hidden="true" />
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
          <ArrowRight size={18} aria-hidden="true" />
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
