import { listPublicCardViews } from "@netgrid/cards/server";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import {
  bootstrapFixture,
  equivalentChuckLie,
  fatalAttractor,
} from "../../../tests/cards/bootstrap/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Rezkosten", "gedruckte Kosten"],
  ["en", en, "rez cost", "printed cost"],
  ["fr", fr, "coût d’activation", "coût imprimé"],
] as const)(
  "presents exact Black ICE and cost, without face-down instance IDs (%s)",
  (locale, messages, rez, printed) => {
    const f = bootstrapFixture(`bootstrap-chronicle-${locale}`);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const view = getPlayerView(f.state, "runner");
    const rezzedRef = publicInstallationOf(f.state, f.ice.rezzed);
    const hiddenSlot = view.servers.find((server) => server.id === "archives")!.ice[0]!;
    expect(f.state.corp.servers.find((server) => server.id === "archives")!.ice[0]).toBe(f.ice.hidden);
    expect(hiddenSlot.known).toBe(false);
    const offer = view.legalActions.find(
      (a) =>
        a.payload?.targetCardId === rezzedRef &&
        a.payload?.runnerRootTrashDiscardId === f.hand.equal,
    )!;
    expect(
      view.legalActions.some((a) => a.payload?.targetCardId === hiddenSlot.instanceId),
    ).toBe(false);
    expect(JSON.stringify(view.legalActions)).not.toContain(f.ice.hidden);
    const discard = cards[equivalentChuckLie]!.title;
    const target = cards[fatalAttractor]!.title;
    const menu = boardCardActionLabel(view, offer, cards, locale);
    for (const phrase of [discard, target, rez, "1"])
      expect(menu).toContain(phrase);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      idempotencyKey: "bootstrap-chronicle",
    });
    if (!result.ok) throw Error(result.error.code + ": " + result.error.message);
    const after = result.state;
    const replay = replayEvents(f.state, after.eventLog.slice(f.state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    expect(getLegalActions(f.state, "runner").find((a) => a.actionId === offer.actionId)?.payload?.targetCardId).toBe(f.ice.rezzed);
    expect(after.runner.grip).not.toContain(f.hand.equal);
    expect(after.corp.servers.find((s) => s.id === "hq")!.ice).not.toContain(
      f.ice.rezzed,
    );
    expect(after.corp.servers.find((s) => s.id === "archives")!.ice).toContain(
      f.ice.hidden,
    );
    expect(after.cardInstances[f.ice.hidden]!.faceup).toBe(false);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        runnerRootTrashTargetDefinitionId: fatalAttractor,
        runnerRootTrashDiscardDefinitionId: equivalentChuckLie,
        runnerRootTrashDiscardPrice: 1,
        runnerRootTrashThreshold: 1,
        runnerRootTrashResult: "trashed",
      });
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={[event]}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      for (const phrase of [discard, target, rez, printed, "1"])
        expect(plain).toContain(phrase);
      expect(html).not.toContain(f.ice.hidden);
    }
  },
);
