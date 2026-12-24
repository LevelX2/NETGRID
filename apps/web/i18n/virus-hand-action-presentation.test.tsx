import { markupElementTexts } from "../test-utils/markup";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import {
  apply,
  assertReplay,
  choose,
  fixture,
  offer,
} from "../../../tests/maintenance-window/system-housekeeping/fixture";
import {
  actionButtonLabel,
  boardCardActionLabel,
  cardActionModePresentation,
  contextualCardActionLabel,
} from "../app/action-board-ui";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import type { LegalAction } from "../lib/presented-player-view";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { cardSpec as operation } from "../../../packages/cards/src/specs/maintenance-window/mw_c32_system-housekeeping.card-spec";

const draws = operation.engine.corpUtility.drawCount;
const price = operation.engine.characteristics.playCost.credits;

describe("virus/hand operation action presentation", () => {
  it.each([
    ["de", `Ziehe ${draws} Karten`, "Bereinigen: Korp", de],
    ["en", `Draw ${draws} cards`, "Purge: Corp", en],
    ["fr", `Piocher ${draws} cartes`, "Purger : Corpo", fr],
  ] as const)(
    "names both modes in %s, including untruncated detail tooltips",
    (locale, drawLabel, purgeLabel, messages) => {
      const f = fixture();
      const view = buildMatchPlayerOffer(getPlayerView(f.state, "corp"));
      const actions = view.legalActions.filter((a) => a.source === f.source);
      const before = structuredClone(actions);
      const draw = actions.find(
        (a) => a.payload?.virusHandMode === "draw_bottom",
      )!;
      const purge = actions.find(
        (a) => a.payload?.virusLocationKind === "corp",
      )!;
      expect(cardActionModePresentation(draw, undefined, locale)?.label).toBe(
        drawLabel,
      );
      expect(cardActionModePresentation(purge, undefined, locale)?.label).toBe(
        purgeLabel,
      );
      for (const action of [draw, purge]) {
        const expected = action === draw ? drawLabel : purgeLabel;
        expect(actionButtonLabel(action, undefined, locale)).toBe(expected);
        expect(contextualCardActionLabel(action, undefined, locale)).toBe(
          expected,
        );
        expect(boardCardActionLabel(view, action, undefined, locale)).toBe(
          expected,
        );
      }
      const markup = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages}
          timeZone="Europe/Berlin"
        >
          <CardActionsPopover
            actions={actions}
            anchorRef={{ current: null }}
            disabled={false}
            actionLabelForAction={(a) =>
              contextualCardActionLabel(a, undefined, locale)
            }
            onAction={vi.fn()}
          />
        </IntlProvider>,
      );
      const labels = markupElementTexts(markup, "button", { name: "role", value: "menuitem" });
      expect(labels.some(label => label.includes(drawLabel))).toBe(true);
      expect(labels.some(label => label.includes(purgeLabel))).toBe(true);
      expect(markup).toContain("data-tooltip=");
      expect(markup.match(/role="menuitem"/g)).toHaveLength(actions.length);
      expect(actions).toEqual(before);
    },
  );

  it("distinguishes same-name ICE by fort and position and uses localized card names", () => {
    const f = fixture();
    const second = Object.keys(f.state.cardInstances).find(
      (id) => id !== f.ice && f.state.cardInstances[id]!.definitionId === 658,
    )!;
    f.state.corp.rd = f.state.corp.rd.filter((id) => id !== second);
    f.state.corp.hq = [
      ...f.state.corp.hq.filter((id) => id !== second),
      second,
    ];
    f.state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
    const state = apply(
      f.state,
      offer(
        f.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === second &&
          a.payload?.serverId === "rd",
      ),
    );
    const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    const actions = view.legalActions.filter(
      (a) => a.source === f.source && a.payload?.virusLocationKind === "ice",
    );
    const presentations = actions.map(
      (a) => cardActionModePresentation(a, { 658: { title: "Drehtor" } })!,
    );
    const names = presentations.map((p) => p.label);
    expect(new Set(names).size).toBe(actions.length);
    expect(names).toEqual(
      expect.arrayContaining([
        expect.stringContaining("Bereinigen: HQ · ICE"),
        expect.stringContaining("Bereinigen: F&E · ICE"),
      ]),
    );
    expect(presentations.every((p) => p.tooltip.includes("Drehtor"))).toBe(
      true,
    );
    expect(
      actions.every(
        (a) => a.costs[0]?.clicks === 1 && a.costs[0]?.credits === price,
      ),
    ).toBe(true);
  });

  it("shows the printed draw count when a normal draw replacement adds visibility", () => {
    const f = fixture(true);
    const action = getLegalActions(f.state, "corp").find(
      (a) =>
        a.source === f.source && a.payload?.virusHandMode === "draw_bottom",
    )!;
    expect(action.payload?.corpZoneTransitionProjectionGrossDrawCount).toBe(
      draws + 1,
    );
    expect(cardActionModePresentation(action)!.label).toBe(
      `Ziehe ${draws} Karten`,
    );
  });

  it("draws the printed amount and requires bottoming one whole-HQ card", () => {
    const f = fixture();
    const before = structuredClone(f.state);
    const view = buildMatchPlayerOffer(getPlayerView(before, "corp"));
    const offers = view.legalActions.filter(
      (a) =>
        a.source === f.source && a.payload?.virusHandMode === "draw_bottom",
    );
    expect(offers).toHaveLength(1);
    const offered = offers[0]!;
    expect(cardActionModePresentation(offered)?.label).toBe(
      `Ziehe ${draws} Karten`,
    );
    const played = applyMatchActionOffer(before, {
      matchId: before.matchId,
      side: "corp",
      actionId: offered.actionId,
      clientKnownStateVersion: before.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "systempflege-draw-ui",
    });
    expect(played.ok).toBe(true);
    if (!played.ok) throw new Error(played.error.code);
    let state = played.state;
    expect(state.corp.credits).toBe(before.corp.credits - price);
    expect(state.corp.hq).toEqual([
      ...before.corp.hq.filter((id) => id !== f.source),
      ...before.corp.rd.slice(0, draws),
    ]);
    expect(state.pendingChoice?.minSelections).toBe(1);
    expect(state.pendingChoice?.maxSelections).toBe(1);
    expect(state.pendingChoice?.options.map((o) => o.value)).toEqual(
      state.corp.hq,
    );
    const target = before.corp.rd[draws - 1]!;
    state = choose(state, target);
    expect(state.corp.rd).toEqual([...before.corp.rd.slice(draws), target]);
    expect(state.corp.hq).toHaveLength(before.corp.hq.length - 1 + draws - 1);
    expect(state.pendingChoice).toBeUndefined();
    assertReplay(before, state);
  });

  it("keeps the one-card purge entry distinct and diagnoses missing presentation facts", () => {
    const f = fixture();
    const action = getLegalActions(f.state, "corp").find(
      (a) => a.source === f.source && a.payload?.virusLocationKind === "corp",
    )!;
    const state = apply(f.state, action);
    expect(state.corp.rd).toHaveLength(f.state.corp.rd.length - 1);
    expect(state.corp.hq).toHaveLength(f.state.corp.hq.length);
    expect(state.pendingChoice).toBeUndefined();
    const malformed = structuredClone(action);
    delete malformed.payload!.virusHandPresentationDrawCount;
    expect(() => cardActionModePresentation(malformed)).toThrow(
      "invalid_draw_count",
    );
  });

  it("renders a long generic card menu as separate directly selectable actions", () => {
    const f = fixture();
    const base = getLegalActions(f.state, "corp").find(
      (a) => a.source === f.source,
    )!;
    const actions: LegalAction[] = Array.from({ length: 35 }, (_, i) => ({
      ...base,
      actionId: `generic-menu-${i}`,
      payload: { cardId: f.source },
    }));
    const markup = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="Europe/Berlin">
        <CardActionsPopover
          actions={actions}
          anchorRef={{ current: null }}
          disabled={false}
          actionLabelForAction={(a) => `Aktion ${a.actionId}`}
          onAction={vi.fn()}
        />
      </IntlProvider>,
    );
    expect(markup.match(/role="menuitem"/g)).toHaveLength(35);
    expect(markup).toContain("Aktion generic-menu-34");
  });
});
