import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import {
  BetaPlayerAccess,
  betaAiMatchesFull,
  betaSecondsRemaining,
  recordsMenuActivity,
  type BetaArea,
  type BetaStatus,
} from "./BetaPlayerAccess";

const status: BetaStatus = {
  state: "waiting",
  occupied: 20,
  limit: 20,
  position: 1,
  serverTime: 1000,
  admissionOpen: true,
  newMatchesOpen: true,
  maintenance: "off",
};

function present(
  state: Partial<BetaStatus>,
  options: {
    enabled?: boolean;
    area?: BetaArea;
    now?: number;
    lost?: boolean;
  } = {},
) {
  return renderToStaticMarkup(
    <IntlProvider locale="de" messages={de}>
      <BetaPlayerAccess
        area={options.area ?? "menu"}
        access={{
          enabled: options.enabled ?? true,
          status: { ...status, ...state },
          estimatedServerTime: options.now ?? status.serverTime,
          error: false,
          pending: false,
          initiallyLost: options.lost ?? false,
          seatBlocked: true,
          newMatchBlocked: true,
          aiVsAiOpen: true,
          aiMatchesFull: false,
          send: vi.fn(),
        }}
      />
    </IntlProvider>,
  );
}

function acceptButton(markup: string) {
  function text(node: DefaultTreeAdapterTypes.Node): string {
    if ("value" in node) return node.value;
    return "childNodes" in node ? node.childNodes.map(text).join("") : "";
  }
  function find(node: DefaultTreeAdapterTypes.Node): DefaultTreeAdapterTypes.Element | undefined {
    if ("tagName" in node && node.tagName === "button" &&
        text(node).trim() === de.BetaPlayerAccess.accept) return node;
    if ("childNodes" in node)
      for (const child of node.childNodes) {
        const match = find(child);
        if (match) return match;
      }
    return undefined;
  }
  const button = find(parseFragment(markup));
  expect(button).toBeDefined();
  return button!;
}

describe("beta access presentation", () => {
  it("reports full AI matches only for a set and reached limit", () => {
    expect(betaAiMatchesFull(undefined)).toBe(false);
    expect(betaAiMatchesFull({})).toBe(false);
    expect(betaAiMatchesFull({ aiMatchLimit: null, aiMatchesInUse: 9 })).toBe(
      false,
    );
    expect(betaAiMatchesFull({ aiMatchLimit: 10, aiMatchesInUse: 9 })).toBe(
      false,
    );
    expect(betaAiMatchesFull({ aiMatchLimit: 10, aiMatchesInUse: 10 })).toBe(
      true,
    );
    expect(betaAiMatchesFull({ aiMatchLimit: 0, aiMatchesInUse: 0 })).toBe(
      true,
    );
  });

  it("does not render a beta access block on LAN", () => {
    expect(present({}, { enabled: false })).toBe("");
  });

  it("displays one's queue position and an exit, without identities", () => {
    const markup = present({});
    expect(markup).toContain("20 von 20");
    expect(markup).toContain("Platz 1");
    expect(markup).toContain(de.BetaPlayerAccess.hosting);
    expect(markup).toContain('href="https://github.com/LevelX2/NETGRID/wiki/Installation"');
    expect(present({ state: "offered" })).not.toContain(de.BetaPlayerAccess.hosting);
    expect(markup).toContain("Du bist als Nächstes dran.");
    expect(present({ position: 2 })).toContain("Noch ein Spieler vor dir");
    expect(present({ queuePosition: 4 })).toContain("Noch 3 Spieler vor dir");
    expect(markup).toContain("Warteliste verlassen");
    expect(markup).not.toContain("Angebot ablehnen");
  });

  it("only offers immediate entry for unreserved free slots", () => {
    const outside = { state: "outside", used: 18, offered: 1 } as const;
    expect(present(outside)).toContain("Ein Platz frei");
    const full = present({ ...outside, offered: 2 });
    expect(full).toContain("Alle Plätze belegt");
    expect(full).toContain("Zur Warteliste");
    expect(present({ ...outside, admissionOpen: false })).not.toContain(
      "Ein Platz frei",
    );
  });

  it("displays a live offer and disables the expired acceptance", () => {
    const offered = {
      state: "offered",
      offerId: "opaque",
      offerExpiresAt: 91000,
    } as const;
    expect(present(offered)).toContain("90 Sekunden");
    const near = present(offered, { now: 90001 });
    expect(near).toContain("1 Sekunde");
    expect(acceptButton(near).attrs.some((attr) => attr.name === "disabled")).toBe(false);
    const expired = present(offered, { now: 91000 });
    expect(acceptButton(expired).attrs.some((attr) => attr.name === "disabled")).toBe(true);
    expect(expired).toContain("Angebot ablehnen");
    expect(expired).not.toContain("opaque");
  });

  it("keeps menu confirmation separate from AI game actions", () => {
    const seated = {
      state: "seated",
      warningAt: 5000,
      expiresAt: 100000,
    } as const;
    expect(present(seated, { now: 4999 })).toBe("");
    expect(present(seated, { now: 5000 })).toContain("Ich bin noch da");
    expect(present(seated, { area: "ai", now: 5000 })).toContain(
      "Spiele eine Aktion",
    );
    expect(present(seated, { area: "ai", now: 5000 })).not.toContain(
      "Ich bin noch da",
    );
    expect(
      present({ state: "outside" }, { area: "decks", lost: true }),
    ).toContain("Deckentwurf bleibt geöffnet");
  });

  it("only credits real menu input, not synthetic actions or background events", () => {
    const event = { type: "keydown", isTrusted: true };
    expect(recordsMenuActivity("decks", event)).toBe(true);
    expect(recordsMenuActivity("collection", { ...event, type: "wheel" })).toBe(
      true,
    );
    expect(
      recordsMenuActivity("collection", { ...event, type: "touchmove" }),
    ).toBe(true);
    expect(
      recordsMenuActivity("collection", { ...event, type: "scroll" }),
    ).toBe(false);
    expect(recordsMenuActivity("decks", { ...event, isTrusted: false })).toBe(
      false,
    );
    expect(recordsMenuActivity("menu", { ...event, repeat: true })).toBe(false);
    expect(
      recordsMenuActivity("menu", { ...event, type: "visibilitychange" }),
    ).toBe(false);
    expect(recordsMenuActivity("ai", event)).toBe(false);
    expect(recordsMenuActivity("human", event)).toBe(false);
    expect(betaSecondsRemaining(4, 5000)).toBe(0);
  });

  it("has the same beta keys in German, English and French", () => {
    expect(Object.keys(en.BetaPlayerAccess).sort()).toEqual(
      Object.keys(de.BetaPlayerAccess).sort(),
    );
    expect(Object.keys(fr.BetaPlayerAccess).sort()).toEqual(
      Object.keys(de.BetaPlayerAccess).sort(),
    );
  });
});
