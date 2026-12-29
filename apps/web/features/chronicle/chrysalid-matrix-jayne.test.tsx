import { listPublicCardViews } from "@netgrid/cards/server";
import { presentation } from "../../test-utils/chronicle-run-start";
import { resource } from "../../../../tests/chrysalid-matrix/headmaster/fixture";
import { chronicleRunGroupFromEvent } from "./model/grouping";
import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  BANK,
  choose,
  HQ_LOOK,
  jayneFixture,
  offer,
  prevent,
  startMeatDamage,
  successfulHq,
} from "../../../../tests/chrysalid-matrix/jayne/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

it("reports the paid resource before the actual run in both views", () => {
  const { state, jayne } = jayneFixture();
  const mateo = resource(state, 1064, "paid-mateo");
  const paid = apply(
    state,
    offer(
      state,
      "runner",
      (a) =>
        a.type === "start_run" &&
        a.source === jayne &&
        a.payload?.targetCardId === mateo,
    ),
  );
  const cards = listPublicCardViews();
  for (const prevent of [true, false]) {
    const response = paid.pendingChoice!.options.find(
      (o) =>
        o.metadata?.optionKind ===
          (prevent ? "prevent_damage" : "do_not_prevent") &&
        o.selectable !== false,
    )!;
    const started = choose(paid, response.id);
    for (const side of ["corp", "runner"] as const) {
      const first = getPlayerView(paid, side).publicEvents.slice(-1);
      const last = getPlayerView(started, side).publicEvents.slice(-1);
      expect(first[0]?.publicPayload.resourceSacrificeRemoteRun?.stage).toBe(
        "paid",
      );
      expect(last[0]?.publicPayload.resourceSacrificeRemoteRun).toMatchObject({
        stage: "spent",
        sourceDefinitionId: 1062,
        paidResourceDefinitionId: 1064,
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const { render } = presentation(cards, locale, side);
        const before = render(first, "full");
        const after = render(last, "full");
        expect(chronicleRunGroupFromEvent(first[0]!)).toBeNull();
        expect(chronicleRunGroupFromEvent(last[0]!)).not.toBeNull();
        expect(before).toContain("Mateo");
        expect(before).toContain("Jayne");
        expect(before).not.toContain(cases[locale][1]);
        expect(after).toContain("Jayne");
        expect(after).toContain(cases[locale][1]);
      }
    }
  }
});

const cases = {
  de: [
    "Zusatzaktion gilt in diesem Zug für ein Neben-Datenfort",
    "Agenden aber gestohlen werden",
    "2 Karten aus HQ privat angesehen",
    "4 Schaden verhindert; 0 Schaden bleibt übrig",
  ],
  en: [
    "gain a subsidiary-fort run action this turn",
    "agendas can still be stolen",
    "privately looked at 2 cards from HQ",
    "prevented 4 damage with Jayne, Apprentice Cynic; 0 damage remains",
  ],
  fr: [
    "action de piratage d’un fort de données secondaire ce tour-ci",
    "les Agendas peuvent être volés",
    "consultation privée de 2 cartes de HQ",
    "4 dégâts évités avec Jayne, Apprentice Cynic ; il reste 0 dégâts",
  ],
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows real restricted-run and private HQ receipt to $side in $locale",
  ({ locale, side }) => {
    const f = jayneFixture();
    const paid = apply(
      f.state,
      offer(f.state, "runner", (a) => a.payload?.runnerAbility === BANK),
    );
    expect(paid.runner.heap).toContain(f.sacrificed);
    expect(paid.runner.clicks).toBe(f.state.runner.clicks);
    const boundServer = paid.corp.servers.find((server) =>
      server.root.includes(f.remoteCard!),
    )!.id;
    const run = apply(
      paid,
      offer(
        paid,
        "runner",
        (a) =>
          a.payload?.resourceSacrificeStoredGrant === true &&
          a.payload?.serverId === boundServer,
      ),
    );
    expect(
      getPlayerView(run, "runner").publicEvents.at(-1)?.publicPayload
        .resourceSacrificeRemoteRun,
    ).toMatchObject({ stage: "spent", serverId: boundServer });
    expect(run.runner.clicks).toBe(paid.runner.clicks);
    const success = successfulHq(f.state);
    const look = apply(
      success,
      offer(
        success,
        "runner",
        (a) => a.payload?.cardImplementationAbilityKey === HQ_LOOK,
      ),
    );
    expect(getPlayerView(look, "corp").pendingChoice).toBeUndefined();
    const inspected = getPlayerView(
      look,
      "runner",
    ).pendingChoice!.options.filter((o) => o.selectable === false);
    const nativeInspected = look.pendingChoice!.options.filter(
      (o) => o.selectable === false,
    );
    const nativeIds = nativeInspected.map((o) => {
      if (typeof o.value !== "string") throw Error("Inspection card missing");
      return o.value;
    });
    expect([...nativeIds].sort()).toEqual(
      [...success.corp.hq].sort(),
    );
    expect(
      inspected.map((o) => ({
        value: o.value,
        ref: o.card?.instanceId,
        definition: o.card?.definitionId,
      })),
    ).toEqual(
      nativeIds.map((id, index) => ({
        value: `inspection-${index + 1}`,
        ref: `inspection-${index + 1}`,
        definition: success.cardInstances[id]!.definitionId,
      })),
    );
    for (const id of success.corp.hq)
      expect(JSON.stringify(inspected)).not.toContain(id);
    const done = choose(look, "done");
    expect(done.corp.hq).toEqual(success.corp.hq);
    function render(events: ReturnType<typeof getPlayerView>["publicEvents"]) {
      return markupText(
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              cardDetailsById={{}}
              cardPresentationsById={{
                1062: {
                  title:
                    locale === "de"
                      ? "Jayne, angehende Zynikerin"
                      : "Jayne, Apprentice Cynic",
                  type: "resource",
                },
                628: { title: "Supply Requisition", type: "operation" },
                635: { title: "Bastion", type: "ice" },
              }}
              side={side}
              cardLanguage={locale === "de" ? "de" : "en"}
              displayMode="text-card"
              detailMode="simple"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        ),
      );
    }
    const whole = render(getPlayerView(run, side).publicEvents);
    expect(whole).toContain(cases[locale][0]);
    expect(whole).toContain(cases[locale][1]);
    const all = getPlayerView(done, side).publicEvents;
    const receipt = all.filter(
      (event) => event.publicPayload.hiddenZoneAction === "p3_33_private_look",
    );
    expect(receipt.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "p3_33_private_look",
      privateLookZone: "hq",
      privateLookCount: 2,
    });
    for (const id of success.corp.hq)
      expect(
        JSON.stringify(receipt.map((event) => event.publicPayload)),
      ).not.toContain(id);
    const message = render(receipt);
    expect(message).toContain(cases[locale][2]);
    expect(message).not.toContain("Bastion");
    expect(message).not.toContain("Supply Requisition");

    const meat = startMeatDamage(f.state);
    const protectedState = prevent(meat.pending, f.jayne, 0, 4);
    expect(protectedState.runner.grip).toEqual(meat.corp.runner.grip);
    expect(render(getPlayerView(protectedState, side).publicEvents)).toContain(
      cases[locale][3],
    );
  },
);
