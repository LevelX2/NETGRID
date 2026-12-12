import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoices,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fieldCardChoiceInfo,
  shouldUseFieldCardChoice,
} from "../../app/action-board-ui";
import { APP_LOCALES } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { FieldCardChoicePanel } from "./ChoicePanels";

function installAfterCancel(
  rulesFormatId: "revised_constructed" | "unlimited",
) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "pipeline-in-fifth-afreet",
      rulesFormatId,
      runnerDeck: {
        ...runner,
        cards: [
          { id: 213, quantity: 5 },
          { id: 245, quantity: 1 },
          { id: 157, quantity: 2 },
          { id: 281, quantity: 2 },
          { id: 287, quantity: 2 },
          ...runner.cards,
        ],
      },
      corpDeck: corp,
    }),
  );
  state.runner.clicks = 15;
  state.runner.credits = 60;
  const install = (definitionId: number, host?: string) => {
    const id = moveRunnerCardCopyToGrip(state, definitionId);
    state = apply(
      state,
      "runner",
      (a) =>
        a.source === id &&
        a.type === "install_card" &&
        a.payload?.hostOnCardId === host &&
        !a.payload?.runnerProgramTrashBeforeInstall,
    );
    return id;
  };
  const first = install(213);
  const guest = install(287, first);
  install(287, first);
  install(281);
  install(281);
  const second = install(213, first);
  const third = install(213, second);
  const existing = install(157, third);
  const fourth = install(213, third);
  const imp = install(245, fourth);
  const fifth = install(213, imp);
  const fresh = moveRunnerCardCopyToGrip(state, 157);
  const pending = apply(
    state,
    "runner",
    (a) =>
      a.source === fresh &&
      a.payload?.hostOnCardId === first &&
      a.payload.runnerProgramTrashBeforeInstall === true,
  );
  const pendingView = buildMatchPlayerOffer(getPlayerView(pending, "runner"));
  const replacement = pendingView.pendingChoice!;
  const option = replacement.options.find((o) => o.value === guest)!;
  const cards = { 213: { title: "Afreet" }, 157: { title: "Viral Pipeline" } };
  expect(
    fieldCardChoiceInfo(replacement, [option.id], "de", cards, pendingView),
  ).toMatchObject({
    canClear: true,
    canSubmit: true,
  });
  expect(
    fieldCardChoiceInfo(replacement, [], "de", cards, pendingView),
  ).toMatchObject({
    canClear: false,
    submitLabel: "Nicht installieren",
  });
  const cancelled = applyChoices(pending, "runner", []);
  expect(cancelled.pendingChoice).toBeUndefined();
  expect(cancelled.runner).toEqual(state.runner);
  const offered = buildMatchPlayerOffer(getPlayerView(cancelled, "runner"));
  const direct = offered.legalActions.find(
    (a) =>
      a.source === fresh &&
      a.payload?.hostOnCardId === fifth &&
      a.payload.runnerInstallPaymentSourceAmounts === "2,1",
  )!;
  expect(direct.payload?.runnerProgramTrashBeforeInstall).toBeUndefined();
  const result = applyMatchActionOffer(cancelled, {
    matchId: state.matchId,
    side: "runner",
    actionId: direct.actionId,
    clientKnownStateVersion: cancelled.stateVersion,
    clientKnownMatchVersion: cancelled.stateVersion,
    idempotencyKey: "pipeline-fifth",
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.memoryUsed).toBe(3);
  expect(result.state.cardInstances[existing]?.hostedOn).toBe(third);
  expect(result.state.cardInstances[fresh]?.hostedOn).toBe(fifth);
  return { before: state, after: result.state, existing, fresh };
}

describe("Viral Pipeline after cancelling replacement on Afreet #1", () => {
  it("allows both copies without a follow-up in Unlimited", () => {
    expect(installAfterCancel("unlimited").after.pendingChoice).toBeUndefined();
  });
  const { before, after, existing, fresh } = installAfterCancel(
    "revised_constructed",
  );
  it.each([true, false])(
    "keeps the selected copy in Revised (new %s)",
    (keepNew) => {
      const view = buildMatchPlayerOffer(getPlayerView(after, "runner"));
      const choice = view.pendingChoice!;
      expect(choice.source).toBe("rules.unique_cleanup");
      expect(choice.programInstallMemory).toBeUndefined();
      expect(getPlayerView(after, "corp").pendingChoice).toBeUndefined();
      const keep = keepNew ? fresh : existing;
      const result = applyMatchActionOffer(after, {
        matchId: after.matchId,
        side: "runner",
        actionId: view.legalActions.find((a) => a.type === "resolve_choice")!
          .actionId,
        clientKnownStateVersion: after.stateVersion,
        clientKnownMatchVersion: after.stateVersion,
        idempotencyKey: "pipeline-keep",
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [choice.options.find((o) => o.value === keep)!.id],
        },
      });
      if (!result.ok) throw Error(result.error.message);
      expect(result.state.runner.rig.programs).toContain(keep);
      expect(result.state.runner.heap).toContain(keepNew ? existing : fresh);
      expect(result.state.pendingChoice).toBeUndefined();
      const replay = replayEvents(
        before,
        result.state.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(result.state));
    },
  );
  it.each(APP_LOCALES)(
    "offers both direct hosts and confirms keeping in %s",
    (locale) => {
      const native = getPlayerView(after, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        expect(shouldUseFieldCardChoice(choice, view)).toBe(true);
        const selected = choice.options.find((o) => o.value === fresh)!.id;
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={{ de, en, fr }[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider
              value={{
                213: { title: "Afreet", displayTitle: "Afrit" },
                157: { title: "Viral Pipeline", displayTitle: "Virenpipeline" },
              }}
            >
              <FieldCardChoicePanel
                view={view}
                choice={choice}
                action={
                  view.legalActions.find((a) => a.type === "resolve_choice")!
                }
                selected={[selected]}
                disabled={false}
                highlighted={false}
                onClear={() => {}}
                onToggle={() => {}}
                onChoiceOptions={() => {}}
              />
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        expect(html).toContain("Virenpipeline");
        expect(html).toContain("Revised Constructed");
        expect(html).toMatch(
          /aria-pressed="false"[^>]*>[^<]*#1 · Afrit #3<\/button>/,
        );
        expect(html).toMatch(
          /aria-pressed="true"[^>]*>(?:(?!<\/button>).)*#2 · Afrit #5<\/button>/,
        );
        expect(html).toContain(
          {
            de: "Vorhandene Kopie",
            en: "Existing copy",
            fr: "Exemplaire existant",
          }[locale],
        );
        expect(html).toContain(
          { de: "Neue Kopie", en: "New copy", fr: "Nouvel exemplaire" }[locale],
        );
        expect(html).toContain(
          {
            de: "Markierte Kopie behalten",
            en: "Keep selected copy",
            fr: "Conserver l’exemplaire sélectionné",
          }[locale],
        );
      }
    },
  );
});
