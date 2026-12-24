import { moveRunnerCardToGrip } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  offer,
  corpTrash,
  install,
  kelpFixture,
  nextRunner,
  toCorp,
} from "../../../../tests/chrysalid-matrix/private-kelp-tank/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1055: {
    title: "Private Kelp Tank",
    type: "resource",
    localizations: { de: { title: "Privater Algentank", rulesText: "" } },
  },
  678: {
    title: "Alibi Contact",
    type: "resource",
    localizations: { de: { title: "Alibi-Kontakt", rulesText: "" } },
  },
};
const f = kelpFixture();
const installed = install(install(f.s, f.tanks[0]!), f.ordinary);
const loaded = nextRunner(installed);
const paid = nextRunner(loaded);
paid.runner.tags = 1;
const final = corpTrash(toCorp(paid), f.ordinary);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows real R018 bank events and the resource departure to $side in $locale",
  ({ locale, side }) => {
    const tank = f.tanks[0]!;
    expect(loaded.cardInstances[tank]!.counters?.bit).toBe(1);
    expect(loaded.runner.credits).toBe(installed.runner.credits);
    expect(paid.cardInstances[tank]!.counters?.bit ?? 0).toBe(0);
    expect(paid.runner.credits).toBe(loaded.runner.credits + 1);
    expect(final.runner.heap).toContain(tank);
    expect(final.runner.heap).toContain(f.ordinary);
    expect(final.runner.rig.resources).not.toContain(tank);
    const events = getPlayerView(final, side).publicEvents;
    const effects = events.flatMap(
      (e) => e.publicPayload.resolvedEffects ?? [],
    );
    const transfers = effects.filter(
      (e) =>
        e.sourceDefinitionId === 1055 &&
        (e.kind === "add_hosted_credits" || e.kind === "take_hosted_credits"),
    );
    expect(transfers).toMatchObject([
      { kind: "add_hosted_credits", sourceDefinitionId: 1055, amount: 1 },
      { kind: "take_hosted_credits", sourceDefinitionId: 1055, amount: 1 },
    ]);
    const departure = effects.filter(
      (e) =>
        e.reason === "another_runner_resource_left_play" &&
        e.cardDefinitionId === 1055,
    );
    expect(departure).toHaveLength(1);
    // A concealed cause can trigger the same public Tank receipt without revealing its identity.
    const hiddenFixture = kelpFixture();
    const hidden = moveRunnerCardToGrip(hiddenFixture.s, 203);
    const withHidden = install(
      install(hiddenFixture.s, hiddenFixture.tanks[0]!),
      hidden,
    );
    withHidden.runner.tags = 1;
    const hiddenCorp = toCorp(withHidden);
    const moved = apply(
      hiddenCorp,
      offer(
        hiddenCorp,
        "corp",
        (a) =>
          a.type === "trash_resource" &&
          a.payload?.hiddenRunnerResource === true,
      ),
    );
    expect(moved.runner.heap).toContain(hiddenFixture.tanks[0]!);
    const hiddenDeparture = getPlayerView(moved, side)
      .publicEvents.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .find(
        (e) =>
          e.reason === "another_runner_resource_left_play" &&
          e.cardDefinitionId === 1055,
      )!;
    expect(hiddenDeparture).toBeDefined();
    expect(hiddenDeparture.sourceDefinitionId).toBeUndefined();
    expect(hiddenDeparture.sourceCardInstanceId).toBeUndefined();
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    expect(html).toContain(
      locale === "de" ? "Privater Algentank" : "Private Kelp Tank",
    );
    expect(html).toContain(
      { de: "hat das Spiel verlassen", en: "left play", fr: "a quitté le jeu" }[
        locale
      ],
    );
  },
);
