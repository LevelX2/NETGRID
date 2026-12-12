import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  installRunnerProgramForTest,
  MECHANIC_SMOKE_DECKS,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  actionConsumesClick,
  runAwareActionButtonLabel,
  splitLegalActions,
} from "../../app/action-board-ui";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import { LegalActionsPanel } from "./LegalActionsPanel";

const noop = () => {};

function panel(view: PlayerView) {
  const { primaryActions, contextualActions } = splitLegalActions(
    view.legalActions,
  );
  return renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="Europe/Berlin">
      <LegalActionsPanel
        cardPreview={{
          cardDetailsById: {},
          cardDetailRequests: {
            failedDetailIds: new Set(),
            requestCardDetail: noop,
          },
          displayMode: "placeholder",
          onFocusCard: noop,
        }}
        view={view}
        primaryActions={primaryActions}
        contextualActions={[]}
        selectedContext={null}
        hasHiddenContextActions={contextualActions.length > 0}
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
    </IntlProvider>,
  );
}

describe("Viral Pipeline in the action panel", () => {
  it.each([0, 4])(
    "offers the same conversion as the Rig at %i clicks",
    (clicks) => {
      const { corp, runner } = MECHANIC_SMOKE_DECKS.globalModifiers;
      const state = toRunnerTurn(
        createGameAfterSetup({
          seed: "pipeline-action-panel",
          corpDeck: corp,
          runnerDeck: {
            ...runner,
            cards: [{ id: 157, quantity: 1 }, ...runner.cards],
          },
        }),
      );
      const source = installRunnerProgramForTest(state, 157);
      state.runner.clicks = clicks;
      const partial = { hq: { socket_hq: 1 }, rd: { socket_rd: 1 } };
      state.purgeableRunnerVirusCounters = { servers: partial };
      expect(panel(getPlayerView(state, "runner"))).not.toContain(
        "Pipe-Counter erzeugen",
      );
      state.purgeableRunnerVirusCounters.servers = {
        ...partial,
        archives: { socket_archives: 1 },
      };
      const native = getPlayerView(state, "runner");
      const offered = buildMatchPlayerOffer(native);
      for (const view of [native, offered]) {
        const { primaryActions, contextualActions } = splitLegalActions(
          view.legalActions,
        );
        const conversion = contextualActions.find((a) => a.source === source)!;
        expect(primaryActions.filter((a) => a.source === source)).toEqual([
          conversion,
        ]);
        expect(primaryActions.indexOf(conversion)).toBeLessThan(
          primaryActions.findIndex((a) => a.type === "end_turn"),
        );
        expect(actionConsumesClick(conversion)).toBe(false);
        expect(panel(view)).toContain("Pipe-Counter erzeugen");
        expect(runAwareActionButtonLabel(view, conversion, {}, "en")).toBe(
          "Create a Pipe counter",
        );
        expect(runAwareActionButtonLabel(view, conversion, {}, "fr")).toBe(
          "Créer un pion Pipe",
        );
        const duringRun = {
          ...conversion,
          timingPoint: "run.approach_ice" as const,
        };
        expect(splitLegalActions([duringRun])).toEqual({
          primaryActions: [],
          contextualActions: [duringRun],
        });
      }
      const result = applyMatchActionOffer(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: offered.legalActions.find((a) => a.source === source)!
          .actionId,
        clientKnownStateVersion: state.stateVersion,
        clientKnownMatchVersion: state.stateVersion,
        idempotencyKey: "pipeline-conversion",
      });
      if (!result.ok) throw Error(result.error.message);
      expect(result.state.runner.clicks).toBe(clicks);
      expect(result.state.purgeableRunnerVirusCounters).toEqual({
        corp: { pipe: 1 },
      });
      expect(panel(getPlayerView(result.state, "runner"))).not.toContain(
        "Pipe-Counter erzeugen",
      );
    },
  );
});
