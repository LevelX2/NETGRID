import { expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, Side } from "@netgrid/shared";
import {
  pavitJennyPassageFixture,
  pavitFort,
  pavitRez,
} from "../../../packages/engine/src/test-fixtures/pavit-new-passage";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  boardCardActionLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import { presentation } from "../test-utils/chronicle-run-start";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";

const locales = ["de", "en", "fr"] as const;
const sides = ["corp", "runner"] as const;
const modes = ["simple", "medium", "full"] as const;
const cards = listPublicCardViews();
const secondWindowLabel = { de: "Rezzen", en: "Rez", fr: "Activer" };
const fortLabel = { de: "Remote 1", en: "Remote 1", fr: "Serveur distant 1" };

function eventsAfter(after: GameState, before: GameState, side: Side) {
  return getPlayerView(after, side).publicEvents.filter(
    (e) => e.stateVersionAfter > before.stateVersion,
  );
}

it.each(locales)(
  "Pavit reopens after a real Jenny ICE passage, private replacement or decline (%s)",
  (locale) => {
    const f = pavitJennyPassageFixture();
    const count = pavitFort(f.secondWindow).root.length;
    expect(count).toBe(2);
    expect(f.firstWindow.run?.lastPassedIceId).toBe(f.old);
    expect(f.secondPass.run?.lastPassedIceId).toBe(f.hqIce);
    expect(f.inserted.corp.credits).toBe(f.firstDecline.corp.credits - 1);
    expect(pavitFort(f.inserted).ice).toEqual([f.hqIce, f.old]);
    const native = getPlayerView(f.secondWindow, "corp");
    const numbered = buildMatchPlayerOffer(native);
    const titles = Object.fromEntries(
      cards.map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const firstView = getPlayerView(f.firstWindow, "corp");
    const firstOffer = firstView.legalActions.find(pavitRez(f.p))!;
    expect(firstOffer).toBeDefined();
    for (const view of [native, numbered]) {
      const offer = view.legalActions.find(
        (a) => a.type === "rez_card" && a.source === f.p,
      )!;
      expect(offer).toBeDefined();
      expect(offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(2);
      expect(boardCardActionLabel(view, offer, titles, locale)).toBe(
        boardCardActionLabel(firstView, firstOffer, titles, locale),
      );
      expect(boardCardActionLabel(view, offer, titles, locale)).toBe(
        secondWindowLabel[locale],
      );
    }
    expect(
      getPlayerView(f.secondWindow, "runner").legalActions.some(
        (a) => a.type === "rez_card" && a.source === f.p,
      ),
    ).toBe(false);
    const opened = apply(f.secondWindow, "corp", pavitRez(f.p));
    expect(opened.corp.credits).toBe(f.secondWindow.corp.credits - 2);
    expect(opened.pendingChoice?.side).toBe("corp");
    const privateView = getPlayerView(opened, "corp");
    const publicView = getPlayerView(opened, "runner");
    expect(publicView.pendingChoice).toBeUndefined();
    expect(buildMatchPlayerOffer(publicView).pendingChoice).toBeUndefined();
    const hidden = [f.asset, f.upgrade, f.alternate];
    for (const id of hidden)
      expect(JSON.stringify(publicView)).not.toContain(id);
    for (const view of [privateView, buildMatchPlayerOffer(privateView)]) {
      const choice = view.pendingChoice!;
      expect(choice.minSelections).toBe(count);
      expect(choice.maxSelections).toBe(count);
      expect(new Set(choice.options.map((o) => o.card?.definitionId))).toEqual(
        new Set([594, 606, 588]),
      );
      const labels = choice.options.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, titles, view),
      );
      for (const definition of [594, 606, 588])
        expect(labels.some((l) => l.includes(titles[definition]!.title))).toBe(
          true,
        );
    }
    const done = applyChoices(opened, "corp", [
      `card_${f.asset}`,
      `card_${f.upgrade}`,
    ]);
    expect(pavitFort(done).root).toEqual(
      expect.arrayContaining([f.asset, f.upgrade]),
    );
    expect(pavitFort(done).root).toHaveLength(count);
    expect(pavitFort(done).ice).toEqual([f.hqIce, f.old]);
    expect(done.corp.hq).toEqual(
      expect.arrayContaining([f.p, f.j, f.alternate]),
    );
    expect(done.corp.credits).toBe(opened.corp.credits);
    const alternateDone = applyChoices(opened, "corp", [
      `card_${f.alternate}`,
      `card_${f.upgrade}`,
    ]);
    expect(pavitFort(alternateDone).root).toEqual(
      expect.arrayContaining([f.alternate, f.upgrade]),
    );
    expect(pavitFort(alternateDone).root).toHaveLength(count);
    expect(pavitFort(alternateDone).ice).toEqual([f.hqIce, f.old]);
    expect(alternateDone.corp.credits).toBe(opened.corp.credits);
    const declined = apply(
      f.secondWindow,
      "corp",
      (a) => a.type === "decline_rez",
    );
    expect(declined.cardInstances[f.p]!.rezzed).toBe(false);
    expect(declined.timingPoint).toBe("access.resolve_card");
    expect(declined.corp.credits).toBe(f.secondWindow.corp.credits);
    const aborted = apply(f.secondPass, "runner", (a) => a.type === "jack_out");
    expect(aborted.run).toBeUndefined();
    for (const end of [done, alternateDone, declined, aborted]) {
      const replay = replayEvents(
        f.initial,
        end.eventLog.slice(f.initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(end));
      expect(replay.state.randomDrawRecords).toEqual(end.randomDrawRecords);
      for (const side of sides)
        expect(eventsAfter(replay.state, f.initial, side)).toEqual(
          eventsAfter(end, f.initial, side),
        );
    }
    for (const side of sides) {
      const ui = presentation(cards, locale, side);
      const inserted = eventsAfter(f.inserted, f.firstDecline, side);
      const pass = eventsAfter(f.secondPass, f.inserted, side);
      const rez = eventsAfter(opened, f.secondWindow, side);
      const exchange = eventsAfter(done, opened, side);
      const alternateExchange = eventsAfter(alternateDone, opened, side);
      const noRez = eventsAfter(declined, f.secondWindow, side);
      const jackOut = eventsAfter(aborted, f.secondPass, side);
      expect(inserted).toHaveLength(1);
      console.log(
        JSON.stringify({
          locale,
          side,
          inserted: inserted[0],
          pass: pass[0],
          rez: rez[0],
          exchange: exchange[0],
          noRez: noRez[0],
          jackOut: jackOut[0],
          passRender: ui.render(pass, "full"),
          passDirect: ui.show(pass[0]!),
        }),
      );
      expect(inserted[0]!.publicPayload).toMatchObject({
        sourceDefinitionId: 571,
        installCostPaid: 1,
        serverId: "r1",
        runPhase: "approach_ice",
        hiddenZoneAction: "successful_run_install_approach",
      });
      expect(pass).toHaveLength(1);
      expect(pass[0]!.publicPayload.passedIcePosition).toBe(1);
      expect(rez).toHaveLength(1);
      expect(rez[0]!.publicPayload).toMatchObject({
        sourceDefinitionId: 127,
        removedCardCount: count,
        orderedFortRebuildChoiceOpened: true,
        rezCostPaid: 2,
        serverId: "r1",
      });
      expect(exchange).toHaveLength(1);
      expect(alternateExchange).toEqual(exchange);
      expect(exchange[0]!.publicPayload).toMatchObject({
        sourceDefinitionId: 127,
        removedCardCount: count,
        installedRootCount: count,
        orderedFortRebuildChoiceOpened: false,
        serverId: "r1",
      });
      const pay = ui.translate("details.fortRebuildRez", {
        source: titles[127]!.title,
        credits: 2,
      });
      const choice = ui.translate("details.fortRebuildChoice", {
        count,
        server: fortLabel[locale],
      });
      const result = ui.translate("details.fortRebuildResult", {
        source: titles[127]!.title,
        count,
        server: fortLabel[locale],
      });
      expect(ui.show(rez[0]!).title).toContain(pay);
      expect(ui.show(rez[0]!).title).toContain(choice);
      expect(ui.show(exchange[0]!).title).toContain(result);
      for (const e of [...inserted, ...pass, ...rez, ...exchange]) {
        for (const id of [...hidden, f.hqIce])
          expect(JSON.stringify(e)).not.toContain(JSON.stringify(id));
        for (const def of [594, 606, 588, 449])
          expect(publicChronicleCardDefinitionIds(e)).not.toContain(def);
      }
      expect(noRez[0]!.publicPayload).toMatchObject({
        runRootRezPass: true,
        runPhase: "access",
        runBecameSuccessful: true,
      });
      expect(jackOut[0]!.publicPayload).toMatchObject({
        jackOutBeforeAccess: true,
        serverId: "r1",
      });
      for (const e of [...noRez, ...jackOut]) {
        expect(e.publicPayload.orderedFortRebuildChoiceOpened).toBeUndefined();
        expect(e.publicPayload.rezCostPaid).toBeUndefined();
      }
      expect(ui.show(pass[0]!).description).toContain(
        ui.translate("details.passedIce", { number: 1 }),
      );
      for (const mode of modes) {
        const openingText = ui.render(rez, mode),
          resultText = ui.render(exchange, mode);
        // Existing ordinary decline_rez suppression in the panel is not the
        // rule-window owner. The direct localized result above proves passage.
        expect(openingText).toContain(pay);
        expect(openingText).toContain(choice);
        expect(resultText).toContain(result);
        expect((openingText + resultText).split(pay)).toHaveLength(2);
        for (const secret of [594, 606, 588, 449])
          for (const msg of [openingText, resultText])
            expect(msg).not.toContain(titles[secret]!.title);
        for (const id of [...hidden, f.hqIce])
          expect(
            ui.renderMarkup([...inserted, ...pass, ...rez, ...exchange], mode),
          ).not.toContain(id);
        expect(ui.render(noRez, mode)).not.toContain(titles[127]!.title);
        expect(ui.render(jackOut, mode)).not.toContain(titles[127]!.title);
      }
    }
  },
);
