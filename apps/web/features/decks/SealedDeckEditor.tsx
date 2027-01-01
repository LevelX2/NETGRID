"use client";
import {
  useEffect,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { useLocale, useTranslations } from "use-intl/react";
import {
  exportDeck,
  importDeck,
  type DeckValidationResult,
  type SealedSessionView,
  type SealedDraftInput,
} from "@netgrid/decks";
import { SealedBuildControls } from "../match-start/SealedBuildControls";
import { SealedPlayControls } from "../match-start/SealedPlayControls";
import type { CorpAiVariant, CardDefinitionId, Side } from "@netgrid/shared";
import { DeckSwitchDialog } from "./DeckWorkspaceNavigation";
import { resolveWorkspaceSwitch } from "./deck-workspace-switch";
import { sealedCopyErrorKey } from "./sealed-editor-feedback";
import { sealedEmptyDraftName } from "./sealed-empty-draft-name";
import { SealedEditorStatus } from "./SealedEditorStatus";
import { sealedRegistrationDeficits } from "./sealed-registration-status";
import { DeckValidationSummary } from "./DeckValidationSummary";
import type { DeckValidationResponse } from "./deck-api-types";
import { sealedStartErrorKey } from "../match-start/sealed-play-model";
import { DeckEditorPanel } from "./DeckEditorPanel";
import {
  initialDeckLibraryFilters,
  type DeckLibraryFilters,
} from "./deck-library-filters";
import {
  deckFingerprint,
  type DeckEditorMode,
  type EditableDeck,
} from "./deck-table-model";
import type {
  CatalogDeckCard,
  CatalogLoadStatus,
} from "../catalog/catalog-types";
import { AccountClientError } from "../account/account-client";
import {
  createSealedDraft,
  withdrawSealedProposal,
  deleteSealedDraft,
  loadSealed,
  registerSealedDraft,
  saveSealedDraft,
  updateSealedBuild,
} from "../match-start/sealed-client";
import {
  deckFitsSealedPool,
  sealedCardOrigins,
  sealedDraftInput,
  sealedEditorDeck,
} from "../match-start/sealed-ui-model";

export type SealedEditorWorkspaceState = {
  mode: DeckEditorMode;
  filters: DeckLibraryFilters;
  selectedId: string;
};
export type SealedEditorHandle = {
  name: string;
  dirty: boolean;
  busy: boolean;
  timed: boolean;
  save(): Promise<boolean>;
  discard(): boolean;
};

export function SealedDeckEditor({
  initial,
  navigation,
  workspaceState,
  onWorkspaceChange,
  editorRef,
  csrf,
  playableCards,
  cardDetailsById,
  catalogStatus,
  onRetryCatalog,
  onCopyToPersonal,
  onSessionChange,
  onHistoryFeedback,
  onClosed,
  onDirtyChange,
  getReadyId,
  play,
}: {
  initial: SealedSessionView;
  navigation?: ReactNode;
  workspaceState?: SealedEditorWorkspaceState | undefined;
  onWorkspaceChange?(state: SealedEditorWorkspaceState): void;
  editorRef?: Ref<SealedEditorHandle>;
  csrf: string;
  playableCards: CatalogDeckCard[];
  cardDetailsById: Record<string, CatalogDeckCard>;
  catalogStatus: CatalogLoadStatus;
  onRetryCatalog(): void;
  onCopyToPersonal:
    | ((deck: EditableDeck) => Promise<EditableDeck | null>)
    | undefined;
  onSessionChange?(session: SealedSessionView): void;
  onHistoryFeedback?(kind: "error" | "resolved" | "information" | "success", cause: string, text?: string): void;
  onClosed?(outcome: "cancelled" | "withdrawn" | "closed"): void;
  onDirtyChange?(dirty: boolean): void;
  getReadyId?(id: string): string | undefined;
  play?: {
    initialCorpBot: CorpAiVariant;
    blocked: boolean;
    blockedReason?: string | undefined;
    busy: boolean;
    onStart(
      view: SealedSessionView,
      variant: CorpAiVariant,
      onError: (code: string) => void,
    ): void;
  };
}) {
  const t = useTranslations("Sealed");
  const historyFeedback = useCallback((kind: "error" | "resolved" | "information" | "success", operation: string, text?: string) => onHistoryFeedback?.(kind, `sealed:${initial.sessionId}:${operation}`, text), [onHistoryFeedback, initial.sessionId]);
  const locale = useLocale();
  const [view, setView] = useState(initial);
  const [mode, setMode] = useState<DeckEditorMode>(
    workspaceState?.mode ?? "list",
  );
  const [filters, setFilters] = useState(
    workspaceState?.filters ?? initialDeckLibraryFilters(),
  );
  const [selectedId, setSelectedId] = useState(
    workspaceState?.selectedId === ""
      ? ""
      : (initial.drafts.find(
          (draft) =>
            draft.draftId === workspaceState?.selectedId &&
            (!initial.build?.nextSide ||
              draft.deck.side === initial.build.nextSide),
        )?.draftId ??
          initial.drafts.find(
            (draft) =>
              !initial.build?.nextSide ||
              draft.deck.side === initial.build.nextSide,
          )?.draftId ??
          ""),
  );
  useEffect(() => {
    onWorkspaceChange?.({ mode, filters, selectedId });
  }, [mode, filters, selectedId, onWorkspaceChange]);
  const [edited, setEdited] = useState<EditableDeck>();
  const [busy, setBusy] = useState(false);
  const [draftSwitch, setDraftSwitch] = useState<string>();
  const [switchBusy, setSwitchBusy] = useState(false);
  const switchLock = useRef(false);
  const [closed, setClosed] = useState(false);
  const [refreshError, setRefreshError] = useState<
    "requestFailed" | "startRegistrationInvalid"
  >();
  const [notice, setNotice] = useState<
    | "startRegistrationInvalid"
    | "requestFailed"
    | "poolExceeded"
    | "draftUnsaved"
    | "draftSaved"
    | "copied"
    | "invalidImport"
    | "invalidDeck"
    | "registrationLocked"
    | "versionConflict"
    | "startLiveUnavailable"
    | "beginWaiting"
    | "consentRecorded"
    | "buildExpired"
    | "refreshConfirmed"
    | "refreshFailed"
    | "copyLibraryFull"
    | "cancelRequested"
  >();
  const [startError, setStartError] =
    useState<ReturnType<typeof sealedStartErrorKey>>();
  const [validationResult, setValidationResult] = useState<{
    key: string;
    validation: DeckValidationResult;
  }>();
  const [text, setText] = useState("");
  const [exportText, setExportText] = useState("");
  const pending = useRef(false);
  const refreshEpoch = useRef(0);
  const build = view.build;
  const phaseSides =
    build?.phase === "between" && build.nextSide
      ? [build.nextSide]
      : view.requiredSides;
  const fixedRoundReady =
    build?.phase === "between" && !build.settings.deckChange && build.ownReady;
  const editingAllowed =
    !build ||
    (build.poolVisible &&
      build.state === "building" &&
      (build.phase === "initial" || build.settings.deckChange));
  const origins = useMemo(() => sealedCardOrigins(view), [view]);
  const ownCards = useMemo(
    () =>
      playableCards.filter(
        (card) => (origins[card.catalogCardId]?.quantity ?? 0) > 0,
      ),
    [playableCards, origins],
  );
  const ownDetails = useMemo(
    () =>
      Object.fromEntries(
        ownCards.map((card) => [
          card.catalogCardId,
          cardDetailsById[card.catalogCardId] ?? card,
        ]),
      ),
    [ownCards, cardDetailsById],
  );
  const selectedRecord = view.drafts.find(
    (record) =>
      record.draftId === selectedId && phaseSides.includes(record.deck.side),
  );
  const selectedSaved = selectedRecord
    ? sealedEditorDeck(selectedRecord.deck)
    : null;
  const selected = edited ?? selectedSaved;
  const dirty = Boolean(
    edited &&
    (!selectedRecord ||
      deckFingerprint(edited) !==
        deckFingerprint(sealedEditorDeck(selectedRecord.deck))),
  );
  useEffect(() => {
    if (!dirty && selectedId && !selectedRecord) {
      const next = view.drafts.find((record) =>
        phaseSides.includes(record.deck.side),
      );
      if (!next) setSelectedId("");
      else if (next.draftId !== selectedId) {
        setSelectedId(next.draftId);
        setFilters((previous) => ({ ...previous, deckSide: next.deck.side }));
      }
    }
  }, [dirty, selectedRecord, view, selectedId]);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    function preventLoss(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", preventLoss);
    return () => window.removeEventListener("beforeunload", preventLoss);
  }, [dirty]);
  // Read-only refresh discovers mutual state and expired server deadlines; never starts a match.
  useEffect(() => {
    if (
      !view.build ||
      closed ||
      dirty ||
      busy ||
      view.build.state === "cancelled"
    )
      return;
    let active = true;
    let requesting = false;
    const timer = window.setInterval(async () => {
      if (
        pending.current ||
        requesting ||
        document.visibilityState !== "visible"
      )
        return;
      requesting = true;
      const generation = refreshEpoch.current;
      try {
        const result = await loadSealed(view.sessionId);
        if (active && generation === refreshEpoch.current && !pending.current) {
          setView(result.session);
          setEdited(undefined);
          if (result.session.build?.state === "cancelled") {
            setClosed(true);
            onClosed?.("cancelled");
            return;
          }
          setRefreshError(undefined);
          historyFeedback("resolved", "refresh");
          if (result.session.build?.state !== "waiting")
            setNotice((prev) => (prev === "beginWaiting" ? undefined : prev));
          onSessionChange?.(result.session);
        }
      } catch (error) {
        if (!active || generation !== refreshEpoch.current || pending.current)
          return;
        if (
          error instanceof AccountClientError &&
          error.code === "encounter_expired"
        ) {
          setClosed(true);
          onClosed?.("closed");
        } else {
          const key = error instanceof AccountClientError &&
              error.code === "sealed_registration_invalid"
              ? "startRegistrationInvalid"
              : "requestFailed";
          setRefreshError(key);
          historyFeedback("error", "refresh", t(key));
        }
      } finally {
        requesting = false;
      }
    }, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [view.sessionId, view.build?.state, closed, busy, dirty, onSessionChange, historyFeedback, t]);
  const fit = (deck: Pick<EditableDeck, "cards" | "side">) =>
    deckFitsSealedPool(deck, origins, phaseSides, ownDetails);
  const registered =
    selectedRecord &&
    view.registrations.find((reg) => reg.side === selectedRecord.deck.side);
  const selectedRegistered = Boolean(
    registered &&
    registered.draftId === selectedRecord?.draftId &&
    registered.draftVersion === selectedRecord?.version,
  );
  const selectedReadOnly =
    !editingAllowed || Boolean(build && selectedRegistered);
  const deficits = sealedRegistrationDeficits(
    selected,
    ownDetails,
    view.recipe.rulesFormatId,
  );
  const ownershipBlocked = Boolean(
    selected && catalogStatus === "ready" && !fit(selected),
  );
  const validationKey =
    selectedRecord && !dirty
      ? `${view.sessionId}/${selectedRecord.draftId}/${selectedRecord.version}`
      : undefined;
  const validation =
    validationKey && validationResult?.key === validationKey
      ? validationResult.validation
      : null;
  const locallyInvalid = Boolean(
    deficits.missingCards ||
    deficits.missingAgenda ||
    ownershipBlocked ||
    (!dirty && selectedRecord?.deck.validationStatus === "invalid") ||
    (validation && !validation.ok),
  );
  const registerDisabled =
    !editingAllowed ||
    busy ||
    !selectedRecord ||
    dirty ||
    Boolean(registered) ||
    locallyInvalid ||
    !phaseSides.includes(selectedRecord?.deck.side ?? view.initialSide);
  // Read only the saved own draft through the existing validator; version-bound response cannot affect another pool/draft.
  useEffect(() => {
    if (
      !validationKey ||
      !selectedRecord ||
      selectedRecord.deck.validationStatus !== "invalid" ||
      deficits.missingCards ||
      deficits.missingAgenda ||
      ownershipBlocked
    )
      return;
    const abort = new AbortController();
    void fetch("/api/decks/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: abort.signal,
      body: JSON.stringify({
        deck: selectedRecord.deck,
        matchCardPool: view.matchCardPool,
        rulesFormatId: view.recipe.rulesFormatId,
        snapshot: false,
      }),
    })
      .then(async (response) =>
        response.ok
          ? (response.json() as Promise<DeckValidationResponse>)
          : null,
      )
      .then((result) => {
        if (!abort.signal.aborted && result && !result.error)
          setValidationResult({
            key: validationKey,
            validation: result.validation,
          });
      })
      .catch(() => undefined);
    return () => abort.abort();
  }, [
    validationKey,
    deficits.missingCards,
    deficits.missingAgenda,
    ownershipBlocked,
  ]);
  function updateDeck(deck: EditableDeck) {
    if (busy || selectedReadOnly) return;
    if (!fit(deck)) {
      setNotice("poolExceeded");
      return;
    }
    refreshEpoch.current++;
    setEdited(deck);
    setNotice(undefined);
    setStartError(undefined);
    setExportText("");
  }
  function updateQuantity(cardId: CardDefinitionId, quantity: number) {
    if (!selected || !Number.isSafeInteger(quantity)) return;
    const { tableLayout: _layout, ...deck } = selected;
    updateDeck({
      ...deck,
      cards: [
        ...deck.cards.filter((card) => card.cardId !== cardId),
        ...(quantity > 0 ? [{ cardId, quantity }] : []),
      ],
    });
  }
  function selectDraft(id: string) {
    if (busy || id === selectedId) return;
    if (dirty) {
      setDraftSwitch(id);
      return;
    }
    finishDraftSelection(id);
  }
  function finishDraftSelection(id: string) {
    setSelectedId(id);
    setEdited(undefined);
    setNotice(undefined);
    setStartError(undefined);
    setExportText("");
  }
  async function mutate(
    operation: string,
    action: () => Promise<
      { session: SealedSessionView; awaitingPeer?: true } | { withdrawn: true }
    >,
    after?: (session: SealedSessionView) => void,
    success?: typeof notice,
  ) {
    if (pending.current) return false;
    refreshEpoch.current++;
    pending.current = true;
    setBusy(true);
    setNotice(undefined);
    setStartError(undefined);
    try {
      const result = await action();
      historyFeedback("resolved", operation);
      if ("withdrawn" in result) {
        setClosed(true);
        onClosed?.("withdrawn");
        return true;
      }
      setView(result.session);
      setRefreshError(undefined);
      historyFeedback("resolved", "refresh");
      if (result.session.build?.state === "cancelled") {
        setClosed(true);
        onClosed?.("cancelled");
        return true;
      }
      onSessionChange?.(result.session);
      setEdited(undefined);
      after?.(result.session);
      const feedback = result.awaitingPeer ? "beginWaiting" : success;
      setNotice(feedback);
      if (feedback) historyFeedback(feedback === "draftSaved" || feedback === "copied" || feedback === "refreshConfirmed" ? "success" : "information", operation, t(feedback));
      return true;
    } catch (error) {
      if (
        error instanceof AccountClientError &&
        error.code === "encounter_expired"
      ) {
        setClosed(true);
        onClosed?.("closed");
        return false;
      }
      if (
        error instanceof AccountClientError &&
        error.code === "sealed_registration_invalid"
      ) {
        setNotice("startRegistrationInvalid");
        historyFeedback("error", operation, t("startRegistrationInvalid"));
        return false;
      }
      const key = error instanceof AccountClientError &&
          [
            "sealed_quantity_exceeded",
            "sealed_card_not_owned",
            "sealed_card_wrong_side",
            "sealed_side_not_required",
            "sealed_card_invalid",
            "sealed_printing_not_owned",
          ].includes(error.code)
          ? "poolExceeded"
          : error instanceof AccountClientError &&
              error.code === "sealed_build_expired"
            ? "buildExpired"
            : error instanceof AccountClientError &&
                error.code === "sealed_deck_invalid"
              ? "invalidDeck"
              : error instanceof AccountClientError &&
                  error.code === "sealed_registration_locked"
                ? "registrationLocked"
                : error instanceof AccountClientError &&
                    error.code === "sealed_version_conflict"
                  ? "versionConflict"
                  : "requestFailed";
      setNotice(key);
      historyFeedback("error", operation, t(key));
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function newDraft(input: SealedDraftInput) {
    if (!editingAllowed) return;
    if (!fit(input)) {
      setNotice("poolExceeded");
      return;
    }
    const prior = new Set(view.drafts.map((record) => record.draftId));
    void mutate(
      `create:${input.side}`,
      () => createSealedDraft(view.sessionId, input, csrf),
      (session) => {
        setSelectedId(
          session.drafts.find((record) => !prior.has(record.draftId))
            ?.draftId ?? "",
        );
        setFilters((previous) => ({ ...previous, deckSide: input.side }));
      },
      "draftSaved",
    );
  }
  async function save(): Promise<boolean> {
    if (selectedReadOnly || !selected || !selectedRecord) return false;
    if (!fit(selected)) {
      setNotice("poolExceeded");
      return false;
    }
    return mutate(
      `save:${selectedRecord.draftId}`,
      () =>
        saveSealedDraft(
          view.sessionId,
          selectedRecord.draftId,
          sealedDraftInput(selected),
          selectedRecord.version,
          csrf,
        ),
      undefined,
      "draftSaved",
    );
  }
  async function resolveDraftSelection(choice: "save" | "discard" | "stay") {
    if (switchLock.current || draftSwitch === undefined) return;
    if (choice === "stay") {
      setDraftSwitch(undefined);
      return;
    }
    const destination = draftSwitch;
    switchLock.current = true;
    setSwitchBusy(true);
    try {
      await resolveWorkspaceSwitch(
        {
          save,
          discard: () => {
            setEdited(undefined);
            setNotice(undefined);
            return true;
          },
          switchTo: () => finishDraftSelection(destination),
        },
        choice,
        () => true,
      );
      setDraftSwitch(undefined);
    } finally {
      switchLock.current = false;
      setSwitchBusy(false);
    }
  }
  useImperativeHandle(editorRef, () => ({
    name: selected?.name ?? t("privatePool"),
    dirty,
    busy,
    timed: Boolean(build?.deadlineAt && build.state === "building"),
    save,
    discard: () => {
      if (pending.current) return false;
      setEdited(undefined);
      setNotice(undefined);
      setExportText("");
      return true;
    },
  }));
  async function refreshManually() {
    if (pending.current || dirty) return;
    const generation = ++refreshEpoch.current;
    pending.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      const result = await loadSealed(view.sessionId);
      if (generation !== refreshEpoch.current) return;
      if (result.session.build?.state === "cancelled") {
        setClosed(true);
        onClosed?.("cancelled");
        return;
      }
      setView(result.session);
      setEdited(undefined);
      setRefreshError(undefined);
      onSessionChange?.(result.session);
      setNotice("refreshConfirmed");
      historyFeedback("resolved", "refresh");
      historyFeedback("success", "refresh", t("refreshConfirmed"));
    } catch (error) {
      if (generation !== refreshEpoch.current) return;
      if (
        error instanceof AccountClientError &&
        error.code === "encounter_expired"
      ) {
        setClosed(true);
        onClosed?.("closed");
      } else { setNotice("refreshFailed"); historyFeedback("error", "refresh", t("refreshFailed")); }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function register() {
    if (registerDisabled || !selectedRecord) return;
    void mutate(`register:${selectedRecord.draftId}`, () =>
      registerSealedDraft(
        view.sessionId,
        selectedRecord.draftId,
        selectedRecord.version,
        csrf,
      ),
    );
  }
  function copyToPersonal() {
    if (!onCopyToPersonal || !selectedSaved || busy || pending.current || dirty)
      return;
    refreshEpoch.current++;
    pending.current = true;
    setBusy(true);
    setNotice(undefined);
    void onCopyToPersonal(selectedSaved)
      .then((saved) => {
        if (saved) { setNotice("copied"); historyFeedback("resolved", `copy:${selectedSaved.deckId}`); historyFeedback("success", `copy:${selectedSaved.deckId}`, t("copied")); }
      })
      .catch((error: unknown) => { const key = sealedCopyErrorKey(error); setNotice(key); historyFeedback("error", `copy:${selectedSaved.deckId}`, t(key)); })
      .finally(() => {
        pending.current = false;
        setBusy(false);
      });
  }
  if (
    closed ||
    (view.matchId && (build?.phase !== "between" || build.consumed))
  )
    return (
      <section className="sealedEditorWorkspace" aria-label={t("privatePool")}>
        {navigation}
        <h2>{t("privatePool")}</h2>
        <p role="status">
          {t(closed ? "preparationClosed" : "startAlreadyCreated")}
        </p>
      </section>
    );
  const buildControls = build ? (
    <SealedBuildControls
      view={view}
      compact
      busy={busy || dirty}
      onRefresh={() => void refreshManually()}
      onAction={(input) => {
        if (input.action === "cancel" && view.invitationPending) {
          void mutate("withdraw", () => withdrawSealedProposal(view.sessionId, csrf));
          return;
        }
        const readyId =
          view.pvp && input.action === "begin"
            ? getReadyId?.(build.previousMatchId ?? view.sessionId)
            : undefined;
        if (view.pvp && input.action === "begin" && !readyId) {
          setNotice("startLiveUnavailable");
          return;
        }
        void mutate(
          `build:${input.action}`,
          async () => {
            const result = await updateSealedBuild(
              view.sessionId,
              { ...input, ...(readyId ? { readyId } : {}) },
              csrf,
            );
            return result;
          },
          undefined,
          input.action === "cancel" && view.pvp
            ? "cancelRequested"
            : input.action === "postpone" || input.action === "extend"
              ? "consentRecorded"
              : undefined,
        );
      }}
    />
  ) : null;
  const visibleNotice = onHistoryFeedback && (notice === "draftSaved" || notice === "copied" || notice === "refreshConfirmed")
    ? undefined : notice;
  if (build && (!build.poolVisible || build.state === "cancelled"))
    return (
      <section className="sealedEditorWorkspace" aria-label={t("privatePool")}>
        <SealedEditorStatus
          view={view}
          selected={null}
          cardDetailsById={ownDetails}
          navigation={navigation}
        >
          {buildControls}
          {refreshError ? <p role="alert">{t(refreshError)}</p> : null}
          {visibleNotice ? (
            <p
              role={
                visibleNotice === "refreshConfirmed" ||
                visibleNotice === "cancelRequested" ||
                visibleNotice === "beginWaiting"
                  ? "status"
                  : "alert"
              }
            >
              {t(visibleNotice)}
            </p>
          ) : null}
        </SealedEditorStatus>
      </section>
    );
  const actionFeedback = (
    <>
      {visibleNotice ? (
        <p
          className={visibleNotice === "draftSaved" ? "sealedDraftSaved" : undefined}
          role={
            (
              [
                "draftSaved",
                "copied",
                "consentRecorded",
                "beginWaiting",
                "refreshConfirmed",
                "cancelRequested",
              ] as const
            ).some((key) => key === visibleNotice)
              ? "status"
              : "alert"
          }
        >
          {t(
            visibleNotice === "versionConflict" && dirty
              ? "versionConflictDirty"
              : visibleNotice,
          )}
        </p>
      ) : null}
      {refreshError ? <p role="alert">{t(refreshError)}</p> : null}
      {startError ? <p role="alert">{t(startError)}</p> : null}
    </>
  );
  const registrationActions = (
    <div className="sealedRegistrationActions">
      <button
        type="button"
        className="button primary"
        disabled={registerDisabled}
        onClick={register}
        data-testid="sealed-register"
        aria-describedby="sealed-register-reason"
      >
        {t("registerDeck")}
      </button>
      <div id="sealed-register-reason" role="status">
        {registered
          ? t("registeredDraftVersion", {
              name:
                view.drafts.find(
                  (record) => record.draftId === registered.draftId,
                )?.deck.name ?? "—",
              version: registered.draftVersion,
            })
          : !editingAllowed && build
            ? t(`statusState.${build.state}`)
            : !selectedRecord
              ? t("chooseDraftToRegister")
              : dirty
                ? t("draftUnsaved")
                : ownershipBlocked
                  ? t("poolExceeded")
                  : null}
        {deficits.missingCards ? (
          <span>
            {t("registerMissingCards", { count: deficits.missingCards })}
          </span>
        ) : null}
        {deficits.missingAgenda ? (
          <span>
            {t("registerMissingAgenda", { count: deficits.missingAgenda })}
          </span>
        ) : null}
        {locallyInvalid &&
        !deficits.missingCards &&
        !deficits.missingAgenda &&
        !ownershipBlocked ? (
          <span>{t("invalidDeck")}</span>
        ) : null}
        {validation && !validation.ok ? (
          <details>
            <summary>{t("validationDetails")}</summary>
            <DeckValidationSummary validation={validation} snapshot={null} />
          </details>
        ) : null}
      </div>
    </div>
  );
  const playControls =
    play && !view.invitationPending ? (
      <SealedPlayControls
        view={view}
        compact
        initialCorpBot={play.initialCorpBot}
        blocked={play.blocked || dirty}
        blockedReason={
          dirty
            ? t("draftUnsaved")
            : play.blocked
              ? (play.blockedReason ?? t("startAccessBlocked"))
              : undefined
        }
        busy={busy || play.busy}
        onStart={(variant) => {
          setStartError(undefined);
          play.onStart(view, variant, (code) =>
            { const key = sealedStartErrorKey(code); setStartError(key); historyFeedback("error", "start", t(key)); },
          );
        }}
      />
    ) : null;
  return (
    <section className="sealedEditorWorkspace" aria-label={t("privatePool")}>
      <SealedEditorStatus
        view={view}
        selected={fixedRoundReady ? null : selected}
        cardDetailsById={ownDetails}
        navigation={navigation}
        mode={
          fixedRoundReady
            ? "waiting"
            : editingAllowed && view.status !== "registered"
              ? "building"
              : "review"
        }
        readyToRegister={!registerDisabled}
        draftDirty={dirty}
        actions={fixedRoundReady ? null : registrationActions}
        feedback={
          <>
            {actionFeedback}
            {view.diagnostics.missingRequiredDeck ? (
              <p role="alert">{t("missingDeck")}</p>
            ) : null}
          </>
        }
      >
        <div className="sealedControlGroups">
          {buildControls}
          <header className="matchStartSection sealedEditorHeader">
            <details className="sealedPoolDetails">
              <summary>{t("privatePool")}</summary>
              {view.pvp && !view.invitationPending ? (
                <p role="status">
                  {t(view.opponentReady ? "peerReady" : "peerBuilding")}
                </p>
              ) : null}
              <p>
                {t("poolTotals", {
                  runner: view.diagnostics.runnerCards,
                  corp: view.diagnostics.corpCards,
                  points: view.diagnostics.agendaPoints,
                })}
              </p>
              <p>
                {t("reviewedBreakers", {
                  wall: view.diagnostics.reviewedBreakerCopies.wall,
                  gate: view.diagnostics.reviewedBreakerCopies["code-gate"],
                  sentry: view.diagnostics.reviewedBreakerCopies.sentry,
                })}
              </p>
              <p className="meta">{t("privateDraftHelp")}</p>
            </details>
            {fixedRoundReady ? <p>{t("fixedDecks")}</p> : null}
            <p>
              {t("registeredSides", {
                count: fixedRoundReady
                  ? view.requiredSides.length
                  : view.registrations.length,
                total: view.requiredSides.length,
              })}{" "}
              ·{" "}
              {view.requiredSides
                .map((side) => {
                  const reg = view.registrations.find((r) => r.side === side);
                  const name =
                    reg &&
                    view.drafts.find((d) => d.draftId === reg.draftId)?.deck
                      .name;
                  if (reg && name && reg !== registered) {
                    return `${t(side)} · ${t("registeredDraftVersion", { name, version: reg.draftVersion })}`;
                  }
                  return `${t(side)}: ${t(fixedRoundReady || reg ? "registered" : "building")}`;
                })
                .join(" · ")}
            </p>
            <div className="deckActions">
              {!build ? (
                <button
                  type="button"
                  className="button"
                  disabled={busy || dirty}
                  onClick={() => void refreshManually()}
                >
                  {t("refresh")}
                </button>
              ) : null}
              <button
                type="button"
                className="button"
                disabled={!onCopyToPersonal || busy || !selectedSaved || dirty}
                onClick={copyToPersonal}
                aria-describedby="sealed-copy-help"
              >
                {t("copyToPersonal")}
              </button>
              <p id="sealed-copy-help" className="meta">
                {selectedSaved && !dirty
                  ? t("copySavedDraftHelp", { name: selectedSaved.name })
                  : t("copyChooseSavedDraft")}
              </p>
              {build?.deadlineAt &&
              editingAllowed &&
              selectedRecord &&
              phaseSides.includes(selectedRecord.deck.side) ? (
                <button
                  type="button"
                  className="button"
                  disabled={busy || dirty || Boolean(registered)}
                  onClick={() =>
                    void mutate(`select:${selectedRecord.draftId}`, () =>
                      updateSealedBuild(
                        view.sessionId,
                        {
                          action: "select",
                          draftId: selectedRecord.draftId,
                          expectedVersion: selectedRecord.version,
                        },
                        csrf,
                      ),
                    )
                  }
                >
                  {t("selectExpiryDraft")}
                </button>
              ) : null}
              {build &&
              editingAllowed &&
              registered &&
              selectedRecord &&
              phaseSides.includes(selectedRecord.deck.side) ? (
                <button
                  type="button"
                  className="button"
                  disabled={busy || dirty}
                  onClick={() =>
                    void mutate(`unregister:${selectedRecord.deck.side}`, () =>
                      updateSealedBuild(
                        view.sessionId,
                        {
                          action: "unregister",
                          side: selectedRecord.deck.side,
                        },
                        csrf,
                      ),
                    )
                  }
                >
                  {t("unregisterDeck")}
                </button>
              ) : null}
              {dirty ? (
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => {
                    setEdited(undefined);
                    setNotice(undefined);
                    setStartError(undefined);
                  }}
                >
                  {t("discardChanges")}
                </button>
              ) : null}
            </div>
            {build?.deadlineAt && build.state === "building"
              ? build.selectedDrafts.map((chosen) => (
                  <p key={chosen.side}>
                    {t("expiryDraftSelected", {
                      side: t(chosen.side),
                      name:
                        view.drafts.find(
                          (draft) => draft.draftId === chosen.draftId,
                        )?.deck.name ?? "—",
                    })}
                  </p>
                ))
              : null}
          </header>
        </div>
        {playControls}
      </SealedEditorStatus>
      {draftSwitch !== undefined ? (
        <DeckSwitchDialog
          name={selected?.name ?? t("privatePool")}
          timed={Boolean(build?.deadlineAt && build.state === "building")}
          busy={switchBusy}
          onResolve={(choice) => void resolveDraftSelection(choice)}
        />
      ) : null}
      {build?.poolVisible !== false && !fixedRoundReady ? (
        <DeckEditorPanel
          mode={mode}
          onModeChange={setMode}
          filters={filters}
          onFiltersChange={setFilters}
          localDecks={view.drafts
            .filter((record) => phaseSides.includes(record.deck.side))
            .map((record) =>
              record.draftId === selectedId && edited
                ? edited
                : sealedEditorDeck(record.deck),
            )}
          selectedDeck={selected}
          selectedDeckDirty={dirty}
          storagePath={t("privatePool")}
          validation={validation}
          validatedSnapshot={null}
          playableCards={
            selected
              ? ownCards.filter((card) => card.side === selected.side)
              : ownCards
          }
          cardDetailsById={ownDetails}
          catalogStatus={catalogStatus}
          onRetryCatalog={onRetryCatalog}
          importText={text}
          exportText={exportText}
          onCreateEmpty={(side) => {
            if (dirty) {
              setNotice("draftUnsaved");
              return;
            }
            newDraft({
              name: sealedEmptyDraftName(view, side, t(side), locale),
              side,
              cards: [],
            });
          }}
          onSelectDeck={selectDraft}
          onUpdateDeck={updateDeck}
          onSave={save}
          onUpdateQuantity={updateQuantity}
          onDuplicate={() => {
            if (selected && !dirty && editingAllowed)
              newDraft({
                ...sealedDraftInput(selected),
                name: t("copyName", { name: selected.name }),
              });
          }}
          onDelete={() => {
            if (
              selectedRecord &&
              editingAllowed &&
              registered?.draftId !== selectedRecord.draftId &&
              !dirty &&
              phaseSides.includes(selectedRecord.deck.side)
            )
              void mutate(
                `delete:${selectedRecord.draftId}`,
                () =>
                  deleteSealedDraft(
                    view.sessionId,
                    selectedRecord.draftId,
                    csrf,
                  ),
                (session) =>
                  setSelectedId(
                    session.drafts.find((draft) =>
                      phaseSides.includes(draft.deck.side),
                    )?.draftId ?? "",
                  ),
              );
          }}
          onValidate={register}
          onUseForMatch={register}
          onExport={() => selected && setExportText(exportDeck(selected))}
          onImportText={setText}
          onImport={() => {
            if (dirty) {
              setNotice("draftUnsaved");
              return;
            }
            const parsed = importDeck(text);
            if (!parsed.ok) {
              setNotice("invalidImport");
              return;
            }
            newDraft(sealedDraftInput(parsed.deck));
          }}
          saveBusy={busy}
          libraryReady={editingAllowed && !busy && catalogStatus === "ready"}
          useForMatchLabel={t("registerDeck")}
          sealedContext={{
            requiredSides: phaseSides,
            origins,
            readOnly: selectedReadOnly,
            registerDisabled,
            deleteDisabled:
              busy ||
              dirty ||
              view.registrations.some((reg) => reg.draftId === selectedId),
          }}
        />
      ) : null}
    </section>
  );
}
