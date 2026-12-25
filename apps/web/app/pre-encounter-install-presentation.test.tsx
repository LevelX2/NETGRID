import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { listPublicCardViews } from "@netgrid/cards/server";
import { applyAction, buildMatchPlayerOffer, getPlayerView, getLegalActions, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  hotPlugFixture,
  openHotPlug,
} from "../../../tests/cards/hot-plug-bay/fixture";
import {
  apply,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { LegalActionsPanel } from "../features/actions/LegalActionsPanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import type { PlayerView } from "../lib/presented-player-view";
import {
  runAwareActionButtonLabel,
  runWindowActionButtonLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const cards = Object.fromEntries(
  listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
);
const messages = { de, en, fr };
const noop = () => {};

function renderPanel(view: PlayerView, locale: "de" | "en" | "fr") {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={cards}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage: "en",
            showSetBadges: false,
          }}
        >
          <LegalActionsPanel
            cardPreview={{
              cardDetailsById: {},
              cardDetailRequests: { failedDetailIds: new Set(), requestCardDetail: () => {} },
              displayMode: "placeholder",
              onFocusCard: () => {},
            }}
            view={view}
            primaryActions={view.legalActions}
            contextualActions={[]}
            selectedContext={null}
            hasHiddenContextActions={false}
            actionCapacities={{ corp: 3, runner: 4 }}
            priorityWindowHoldEnabled={false}
            disabled={false}
            selectedDiscardOptionIds={[]}
            selectedFieldCardChoiceOptionIds={[]}
            onAction={noop}
            onChoiceOption={noop}
            onChoiceOptions={noop}
            onDiscardChoiceToggle={noop}
            onFieldCardChoiceClear={noop}
            onPriorityWindowHoldEnabled={noop}
            enrichCard={(card) => card}
            connection="online"
            onClearContext={noop}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe("pre-encounter program installation presentation", () => {
  for (const hosted of [false, true])
    it.each(["de", "en", "fr"] as const)(
      `localizes native and numbered source/program names in %s, host=${hosted}`,
      (locale) => {
        const fixture = hotPlugFixture(false, "Hunter", false, "Troublemaker");
        let hostId: string | undefined;
        if (hosted) {
          hostId = moveRunnerCardToGrip(fixture.state, 245);
          fixture.state = apply(
            fixture.state,
            "runner",
            (action) =>
              action.type === "install_card" &&
              action.payload?.cardId === hostId,
          );
        }
        const f = openHotPlug(fixture);
        const native = getPlayerView(f.state, "runner");
        expect(f.state.run?.preEncounterInstallWindow?.iceId).toBe(f.ice);
        const iceRef = publicInstallationOf(f.state, f.ice);
        const sourceName = testCardTitle(650, locale);
        const programName = testCardTitle(687, locale);
        for (const view of [native, buildMatchPlayerOffer(native)]) {
          const before = structuredClone(view);
          const actions = view.legalActions.filter(
            (action) =>
              action.type === "install_card" &&
              action.payload?.cardId === f.program,
          );
          expect(actions.length).toBeGreaterThanOrEqual(hosted ? 2 : 1);
          expect(
            actions.some(
              (action) =>
                action.payload?.runnerProgramTrashBeforeInstall === true,
            ),
          ).toBe(hosted);
          if (hosted)
            expect(
              actions.some((action) => action.payload?.hostOnCardId === hostId),
            ).toBe(true);
          for (const action of actions) {
            expect(action.payload?.preEncounterInstallSourceId).toBe(f.bay);
            expect(action.payload?.iceId).toBe(iceRef);
            const label = runAwareActionButtonLabel(
              view,
              action,
              cards,
              locale,
            );
            expect(label).toContain(sourceName);
            expect(label).toContain(programName);
            expect(
              runWindowActionButtonLabel(view, action, cards, locale),
            ).toBe(label);
            if (action.payload?.runnerProgramTrashBeforeInstall === true)
              expect(label).toContain(
                {
                  de: "Programmtrash",
                  en: "program replacement",
                  fr: "programmes",
                }[locale],
              );
            if (typeof action.payload?.hostOnCardId === "string") {
              const host = view.own.rig!.find(
                (card) => card.instanceId === action.payload!.hostOnCardId,
              )!;
              const name = cards[host.definitionId!]!;
              expect(label).toContain(
                name.localizations?.[locale]?.title ?? name.title,
              );
            }
            if (locale === "de")
              expect(label).not.toMatch(/Hot-Plug Bay|Troublemaker/);
          }
          const html = renderPanel(view, locale);
          expect(html).toContain("Hot-Plug Bay");
          expect(html).toContain("Troublemaker");
          expect(html).not.toMatch(/Wechselschacht|Störenfried/);
          const missing = {
            ...view,
            own: {
              ...view.own,
              rig: view.own.rig!.filter((card) => card.instanceId !== f.bay),
            },
          };
          expect(() =>
            runAwareActionButtonLabel(missing, actions[0]!, cards, locale),
          ).toThrow("card_action_pre_encounter_install_source_missing");
          expect(view).toEqual(before);
        }
        expect(f.state.run?.preEncounterInstallWindow?.iceId).toBe(f.ice);
        expect(f.state.timingPoint).toBe("run.approach_ice");
        const selected = getLegalActions(f.state, "runner").find((action) =>
          action.type === "install_card" && action.payload?.cardId === f.program &&
          !action.payload?.runnerProgramTrashBeforeInstall &&
          action.payload?.hostOnCardId === hostId
        )!;
        const installed = apply(f.state, "runner", (action) => action.actionId === selected.actionId);
        expect(installed.runner.rig.programs).toContain(f.program);
        expect(installed.cardInstances[f.program]!.hostedOn).toBe(hostId);
        expect(installed.cardInstances[f.bay]!.maintenance).toBe(true);
        expect(installed.runner.clicks).toBe(f.state.runner.clicks);
        expect(installed.run?.runId).toBe(f.state.run?.runId);
        const closed = apply(f.state, "runner", (action) => action.payload?.preEncounterInstallContinue === true);
        expect(closed.run?.encounteredIceId).toBe(f.ice);
        expect(closed.run?.preEncounterInstallWindow).toBeUndefined();
        expect(closed.runner.grip).toContain(f.program);
        const beforeHash = hashState(closed);
        const stale = applyAction(closed, { matchId: closed.matchId, side: "runner", actionId: selected.actionId, clientKnownStateVersion: closed.stateVersion });
        expect(stale.ok).toBe(false);
        expect(hashState(closed)).toBe(beforeHash);
      },
    );
});
