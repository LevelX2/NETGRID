import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type ApiReplayAnalysisFrame,
  type PublicGameEvent,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";

import en from "../../messages/en.json";
import { markupAttributes, markupElementTexts } from "../../test-utils/markup";
import { CardTooltipSettingsContext } from "../cards/card-display-settings";
import type { CatalogCardDetail } from "../catalog/catalog-types";
import { useMatchWindows } from "../match-rail/useMatchWindows";
import { defaultLayout } from "../match-rail/layout";
import { DEFAULT_REPLAY_BOARD_SETTINGS } from "./replay-board-settings";
import { ReplayBoard } from "./ReplayBoard";

import { chronicleCardTooltipContentMode } from "../chronicle/chronicle-card-tooltip-model";
import { publicChronicleCardDefinitionIds } from "../chronicle/chronicle-public-card-ids";

const SYSTEMATIC_LAYOFFS = 516;
const replayPageSource = readFileSync(
  new URL("../../app/replays/page.tsx", import.meta.url),
  "utf8",
);
const catalogDetailsSource = readFileSync(
  new URL("../catalog/useCatalogDetails.ts", import.meta.url),
  "utf8",
);
const ownerDocument = { body: {} };
const portals: Array<{ children: ReactNode; target: unknown }> = [];
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: ReactNode, target: unknown, key?: string) => {
    if (key === "inline") return children;
    portals.push({ children, target });
    return null;
  },
}));
vi.mock("../cards/useCardTooltipHover", () => ({
  useCardTooltipHover: (trigger: { current: unknown }) => {
    trigger.current = { ownerDocument };
    return { visible: true, open: vi.fn(), close: vi.fn(), leave: vi.fn() };
  },
}));

const card: CatalogCardDetail = {
  catalogCardId: SYSTEMATIC_LAYOFFS,
  engineCardId: SYSTEMATIC_LAYOFFS,
  title: "Systematic Layoffs",
  side: "corp",
  type: "operation",
  subtypes: [],
  faction: "neutral_demo",
  setId: "originalset-v1",
  setName: "Original Set",
  collectorNumber: "test-516",
  text: "Synthetic rules from the loaded replay card detail.",
  numeric: {},
  statuses: {
    imported: true,
    validated: true,
    catalog_ready: true,
    implemented: true,
    engine_supported: true,
    playable: true,
    human_playable: true,
    ai_supported: false,
    deck_legal: true,
    format_legal: true,
    blocked: false,
  },
  blockReasons: [],
};

function renderReplay(
  events: PublicGameEvent[],
  details: Record<string, CatalogCardDetail>,
) {
  const state = createGameAfterSetup({
    seed: "public-replay-chronicle-card-detail",
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const frame: ApiReplayAnalysisFrame = {
    index: 0,
    stateVersion: state.stateVersion,
    stateHash: hashState(state),
    stateHashVerified: true,
    activeSide: state.activeSide,
    phase: state.phase,
    timingPoint: state.timingPoint,
    playerViews: {
      corp: getPlayerView(state, "corp"),
      runner: getPlayerView(state, "runner"),
    },
  };
  const inContext = (children: ReactNode) =>
    createElement(IntlProvider, {
      locale: "en",
      messages: en,
      timeZone: "UTC",
      children: createElement(
        CardTooltipSettingsContext.Provider,
        { value: { language: "en", mode: "simple", hoverOpenDelayMs: 300 } },
        children,
      ),
    });
  portals.length = 0;
  function Fixture() {
    const rail = useMatchWindows(
      "example",
      false,
      "black",
      defaultLayout,
      () => true,
      () => {},
    );
    return createElement(ReplayBoard, {
      rail: { ...rail, host: {} as HTMLElement },
      matchId: "example",
      openHands: true,
      mode: "human_vs_human",
      playerBars: true,
      inlineRun: false,
      topbar: null,
      topbarHeight: 0,
      notices: null,
      chronicleWidth: "wide",
      gameplay: { handPlacement: "desktop", resourceStripMode: "auto" },
      settings: {
        ...DEFAULT_REPLAY_BOARD_SETTINGS,
        chronicleDetailMode: "full",
      },
      frame,
      perspective: "runner",
      displayNames: {},
      publicEvents: events,
      cardPresentationsById: {
        [card.catalogCardId]: { title: card.title },
      },
      cardPresentationStatus: "ready",
      cardDetailsById: details,
    });
  }
  const board = renderToStaticMarkup(inContext(createElement(Fixture)));
  return {
    board,
    tooltips: portals.map(({ children, target }) => ({
      target,
      markup: renderToStaticMarkup(inContext(children)),
    })),
  };
}

describe("replay chronicle card tooltips", () => {
  it("loads only definition identities present in the public replay payload", () => {
    const event = replayEvent({
      sourceDefinitionId: SYSTEMATIC_LAYOFFS,
      targetCardDefinitionIds: "11040,11041",
      resolvedEffects: [
        { sourceDefinitionId: 11042 },
        { hiddenTargetCardId: "private_instance_must_not_be_loaded" },
      ],
    });

    expect(publicChronicleCardDefinitionIds(event)).toEqual([
      SYSTEMATIC_LAYOFFS,
      11040,
      11041,
      11042,
    ]);
  });

  it("wires the replay page's public catalogue requests to the replay board", () => {
    expect(replayPageSource).toContain(
      "const publicEvents = replay?.publicEvents;",
    );
    expect(replayPageSource).toContain(
      "(publicEvents ?? []).flatMap(publicChronicleCardDefinitionIds)",
    );
    expect(replayPageSource).toContain("useCatalogDetails(detailCardIds)");
    expect(catalogDetailsSource).toContain(
      "`/api/cards/catalog/${encodeURIComponent(cardId)}`",
    );
    expect(replayPageSource).toContain("cardDetailsById={cardDetailsById}");
  });

  it("links the public replay card to its loaded detail in the trigger document", () => {
    const event = replayEvent({ sourceDefinitionId: SYSTEMATIC_LAYOFFS });
    const details = { [card.catalogCardId]: card };
    const { board, tooltips } = renderReplay([event], details);
    const linked = markupAttributes(board, "button", "aria-describedby").filter(
      (id) => id.startsWith("chronicle-card-tooltip-516-"),
    );
    expect(linked).toHaveLength(1);
    expect(markupAttributes(board, "button", "title")).not.toContain(
      card.title,
    );
    expect(board).not.toContain('role="tooltip"');
    expect(tooltips).toHaveLength(1);
    expect(tooltips[0]!.target).toBe(ownerDocument.body);
    expect(markupAttributes(tooltips[0]!.markup, "span", "id")).toContain(
      linked[0],
    );
    expect(
      markupElementTexts(tooltips[0]!.markup, "span", {
        name: "role",
        value: "tooltip",
      }),
    ).toEqual([expect.stringContaining(card.text)]);

    const unloaded = renderReplay([event], {});
    expect(unloaded.tooltips).toEqual([]);
    expect(markupAttributes(unloaded.board, "button", "title")).toContain(
      card.title,
    );
  });

  it("does not create a tooltip for a redacted replay card, even with cached details", () => {
    const event: PublicGameEvent = {
      ...replayEvent({}),
      type: "install_card",
      publicPayload: {
        actor: "corp",
        actionType: "install_card",
        hiddenZoneBarrier: true,
        redactedKind: "installed_card",
        cardDefinitionId: card.catalogCardId,
        title: card.title,
      },
    };
    const { board, tooltips } = renderReplay([event], {
      [card.catalogCardId]: card,
    });
    expect(board).not.toContain(card.title);
    expect(board).not.toContain("chronicle-card-tooltip-516-");
    expect(tooltips).toEqual([]);
  });

  it("keeps image mode on the card image and both text modes on card text", () => {
    expect(chronicleCardTooltipContentMode("image", true, true)).toBe("image");
    expect(chronicleCardTooltipContentMode("simple", true, true)).toBe("text");
    expect(chronicleCardTooltipContentMode("enhanced", true, true)).toBe(
      "text",
    );
    expect(chronicleCardTooltipContentMode("image", false, true)).toBe("text");
  });
});

function replayEvent(payload: Record<string, unknown>): PublicGameEvent {
  return {
    eventId: 100,
    type: "play_operation",
    stateVersionBefore: 4,
    stateVersionAfter: 5,
    publicPayload: {
      actor: "corp",
      actionType: "play_operation",
      label: "Korp spielt eine Operation.",
      ...payload,
    },
  };
}
