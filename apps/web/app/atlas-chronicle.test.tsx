import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  main,
  start,
  overload,
  choose,
  apply,
  offer,
} from "../../../tests/maintenance-window/atlas/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { choiceOptionPresentationLabel } from "./action-board-ui";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import {
  putCorpRootInRemote,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

const messages = { de, en, fr };
const presentations = { 699: { title: "Atlas" }, 652: { title: "Switchyard" } };
it.each(["de", "en", "fr"] as const)(
  "renders real offer, overload, decline and maintenance in %s for both sides",
  (locale) => {
    const f = start(main({ hidden: true }));
    const paid = overload(f.state);
    const declined = choose(f.state, "pass");
    const mixedFixture = main({ targets: 1 });
    const switchyard = putCorpRootInRemote(mixedFixture.state, 652);
    removeFromAllZones(mixedFixture.state, switchyard);
    mixedFixture.state.corp.servers
      .find((s) => s.id === mixedFixture.fort)!
      .root.push(switchyard);
    Object.assign(mixedFixture.state.cardInstances[switchyard]!, {
      zone: { side: "corp", zone: "serverRoot", serverId: mixedFixture.fort },
      rezzed: true,
      faceup: true,
    });
    const otherIce = putCorpIceOnServer(mixedFixture.state, "hq", 622);
    Object.assign(mixedFixture.state.cardInstances[otherIce]!, {
      rezzed: true,
      faceup: true,
    });
    const mixed = choose(start(mixedFixture).state, "pass");
    const repair = main();
    repair.state.cardInstances[repair.sources[0]!]!.maintenance = true;
    const repaired = apply(
      repair.state,
      offer(
        repair.state,
        "corp",
        (a) => a.type === "repair_card" && a.source === repair.sources[0],
      ),
    );
    const choice = getPlayerView(f.state, "corp").pendingChoice!;
    const option = choice.options.find((o) =>
      o.id.startsWith("ice_strength_"),
    )!;
    const label = choiceOptionPresentationLabel(
      choice,
      option,
      locale,
      presentations,
    );
    expect(label).toContain("Atlas");
    expect(label).toContain("+3");
    expect(label).not.toContain("ice_strength_");
    const duplicate = start(main({ copies: 2, targets: 1 }));
    const nativeView = getPlayerView(duplicate.state, "corp");
    const numberedView = buildMatchPlayerOffer(nativeView);
    for (const view of [nativeView, numberedView]) {
      const duplicateChoice = view.pendingChoice!;
      const offers = duplicateChoice.options.filter(
        (candidate) => candidate.metadata?.sourceDefinitionId === 699,
      );
      expect(offers).toHaveLength(2);
      for (const [index, source] of duplicate.sources.entries()) {
        const candidate = offers.find(
          (entry) => entry.metadata?.sourceCardInstanceId === source,
        )!;
        expect(candidate).toBeDefined();
        expect(candidate.metadata?.targetServerId).toBe(duplicate.fort);
        const label = choiceOptionPresentationLabel(
          duplicateChoice,
          candidate,
          locale,
          presentations,
        );
        expect(label).toContain(`ICE ${index + 2}`);
        expect(label).toContain("Atlas");
        expect(label).toContain("+3");
      }
    }
    const selected = overload(duplicate.state, duplicate.sources[1]);
    expect(selected.cardInstances[duplicate.sources[1]!]!.maintenance).toBe(
      true,
    );
    expect(selected.cardInstances[duplicate.sources[0]!]!.maintenance).not.toBe(
      true,
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    for (const [kind, state] of [
      ["offered", f.state],
      ["paid", paid],
      ["declined", declined],
      ["both_declined", mixed],
      ["repaired", repaired],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(publicChronicleCardDefinitionIds(event)).toContain(699);
        expect(publicChronicleCardDefinitionIds(event)).not.toContain(491);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html, kind + ":" + side).toContain("Atlas");
        expect(html).not.toContain(f.targets[0]!);
        if (kind === "paid") {
          expect(item.title).toContain("+3");
          expect(item.title).toMatch(/1, 2/);
          expect(item.title).toMatch(
            /keine aktiven Subroutinen|no active subroutines|plus de routines actives/,
          );
        }
        if (kind === "declined" || kind === "both_declined")
          expect(item.title).toMatch(/verzichtet|declined|renoncé/);
        if (kind === "both_declined") {
          expect(item.title).toContain("Switchyard");
          expect(item.title).toMatch(
            /Verschiebekosten|movement cost|coût de déplacement/,
          );
          expect(html).toContain("Switchyard");
        }
        if (kind === "repaired")
          expect(item.title).toMatch(/Wartung|Maintenance|maintenance/);
      }
    }
  },
);
