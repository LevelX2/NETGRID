import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  visibleBreakerEncounterQuote,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { markupElementTexts } from "../../test-utils/markup";
import {
  trioFixture,
  enterTrioEncounter,
  useTrioAction,
} from "../../../../tests/cards/breaker-trio/fixture";
import type { GameState, Side } from "@netgrid/shared";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import { enrichVisibleCard } from "./card-view-model";
import { CardView } from "./CardView";
import { RunnerRigStrip } from "../game-board/RunnerBoardStrips";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const definition = listPublicCardViews().find(
  (c) => c.cardDefinitionId === 664,
)!;
const details = {
  664: {
    catalogCardId: 664,
    title: definition.title,
    side: "runner" as const,
    type: "program",
    subtypes: [...definition.subtypes],
    text: definition.rulesText,
    setId: "maintenance_window",
    setName: "Maintenance Window",
    collectorNumber: "MW-R05",
    numeric: { strength: 2 },
  },
};

function strengthBadge(markup: string) {
  return markupElementTexts(markup, "span", { name: "data-testid", value: "strength-modifier-badge" });
}
function displayed(state: GameState, breaker: string, side: Side) {
  const view = getPlayerView(state, side);
  const rig = side === "runner" ? view.own.rig! : view.opponent.rig!;
  const ref = side === "runner" ? breaker : publicInstallationOf(state, breaker);
  const card = rig.find((c) => c.instanceId === ref)!;
  expect(card).toMatchObject({ known: true, definitionId: 664 });
  if (side === "corp") expect(ref).not.toBe(breaker);
  return { view, card, shown: enrichVisibleCard(card, details, view) };
}

it.each(["de", "en", "fr"] as const)(
  "shows Deep Bore's current positional strength bonus in %s",
  (locale) => {
    const f = trioFixture([664], "Wall of Static", 3);
    const breaker = f.ids[0]!;
    let state = f.state;
    for (const outside of [0, 1, 2]) {
      const before = hashState(state);
      for (const side of ["runner", "corp"] as const) {
        const { view, card, shown } = displayed(state, breaker, side);
        const ice = view.run!.encounteredIce!;
        const quote = visibleBreakerEncounterQuote({
          breakerDefinitionId: 664,
          breakerInstanceId: card.instanceId,
          breakerStrength: card.strength!,
          iceDefinitionId: ice.definitionId!,
          iceInstanceId: ice.instanceId,
          iceSubtypes: ice.subtypes!,
          iceGeometry: ice.effectiveRunQuote!.iceGeometry,
        });
        expect(quote?.effectiveStrength).toBe(2 + outside);
        const offered = buildMatchPlayerOffer(view);
        const offeredRig =
          side === "runner" ? offered.own.rig : offered.opponent.rig;
        expect(
          offeredRig?.find((c) => c.instanceId === card.instanceId)
            ?.currentBreakerEncounter,
        ).toMatchObject({ iceInstanceId: ice.instanceId, strength: 2 + outside });
        expect(shown.strength).toBe(quote!.effectiveStrength);
        expect(shown.strengthModifier).toBe(outside || undefined);
        const again = enrichVisibleCard(shown, details, view);
        expect(again.instanceId).toBe(card.instanceId);
        expect(again.strength).toBe(shown.strength);
        expect(again.strengthModifier).toBe(shown.strengthModifier);
        if (side === "corp" && outside) {
          const rig = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <RunnerRigStrip
                view={view}
                cardDetailsById={details}
                displayMode="text-card"
                selectedContext={null}
                contextualActions={[]}
                actionDisabled={false}
                onFocus={() => {}}
                onActionContext={() => {}}
                onAction={() => {}}
              />
            </IntlProvider>,
          );
          expect(rig).toContain('data-testid="strength-modifier-badge"');
          expect(strengthBadge(rig)).toContainEqual(expect.stringContaining(`+${outside}`));
        }
        for (const displayMode of [
          "text-card",
          "placeholder",
          "compact",
        ] as const) {
          const render = (preview = false) =>
            renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <CardView
                  card={shown}
                  displayMode={displayMode}
                  preview={preview}
                />
              </IntlProvider>,
            );
          if (outside) {
            expect(render()).toContain('data-testid="strength-modifier-badge"');
            expect(strengthBadge(render())).toEqual([expect.stringContaining(`+${outside}`)]);
          } else
            expect(render()).not.toContain(
              'data-testid="strength-modifier-badge"',
            );
          expect(render(true)).not.toContain(
            'data-testid="strength-modifier-badge"',
          );
        }
      }
      expect(hashState(state)).toBe(before);
      state = useTrioAction(
        state,
        (a) => a.type === "pump_breaker" && a.source === breaker,
      );
      expect(displayed(state, breaker, "runner").shown.strength).toBe(
        5 + outside,
      );
      expect(displayed(state, breaker, "runner").shown.strengthModifier).toBe(
        3 + outside,
      );
      state = useTrioAction(
        state,
        (a) => a.type === "break_subroutine" && a.source === breaker,
      );
      state = useTrioAction(state, (a) => a.type === "continue_run");
      expect(displayed(state, breaker, "runner").shown.strength).toBe(2);
      expect(
        displayed(state, breaker, "runner").shown.strengthModifier,
      ).toBeUndefined();
      if (outside < 2) state = enterTrioEncounter(state);
    }
  },
);

it("does not give Deep Bore a positional bonus against a code gate or outside an encounter", () => {
  const f = trioFixture([664, 665], "Quandary", 2);
  const breaker = f.ids[0]!;
  const masterKey = f.ids[1]!;
  expect(displayed(f.installedState, breaker, "runner").shown.strength).toBe(2);
  let state = useTrioAction(
    f.state,
    (a) => a.type === "pump_breaker" && a.source === masterKey,
  );
  state = useTrioAction(
    state,
    (a) => a.type === "break_subroutine" && a.source === masterKey,
  );
  state = useTrioAction(state, (a) => a.type === "continue_run");
  state = enterTrioEncounter(state);
  expect(
    getPlayerView(state, "runner").run!.encounteredIce!.effectiveRunQuote!
      .iceGeometry,
  ).toMatchObject({ kind: "installed", outerIceCount: 1 });
  expect(displayed(state, breaker, "runner").shown.strength).toBe(2);
  expect(
    displayed(state, breaker, "runner").shown.strengthModifier,
  ).toBeUndefined();
});

it("renders the projected value and rejects missing or foreign ICE bindings", () => {
  const f = trioFixture([664], "Wall of Static", 2);
  const { view, card } = displayed(f.state, f.ids[0]!, "runner");
  delete view.run!.encounteredIce!.effectiveRunQuote!.iceGeometry;
  expect(enrichVisibleCard(card, details, view).strength).toBe(
    card.currentBreakerEncounter!.strength,
  );
  card.currentBreakerEncounter!.iceInstanceId = "different-ice";
  expect(() => enrichVisibleCard(card, details, view)).toThrow(
    "breaker_display_encounter_strength_quote_invalid",
  );
  delete card.currentBreakerEncounter;
  expect(() => enrichVisibleCard(card, details, view)).toThrow(
    "breaker_display_encounter_strength_quote_invalid",
  );
});
