import type { PublicGameEvent } from "@netgrid/shared";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChronicleCardTrigger } from "./ChronicleCardTrigger";
import { ChroniclePanel } from "./ChroniclePanel";
import { chronicleCardTextSegments } from "./chronicle-card-references";

vi.mock("./ChronicleCardTrigger", () => ({
  ChronicleCardTrigger: vi.fn(
    (props: ComponentProps<typeof ChronicleCardTrigger>) => (
      <button
        data-card-id={props.card?.catalogCardId}
        disabled={props.disabled}
      >
        {props.children}
      </button>
    ),
  ),
}));

const messages = { de, en, fr };
const details: ComponentProps<typeof ChroniclePanel>["cardDetailsById"] = {
  679: {
    catalogCardId: 679,
    title: "Arc Lamp",
    side: "runner",
    type: "program",
    subtypes: [],
    setId: "maintenance-window",
    setName: "Maintenance Window",
    collectorNumber: "R08",
    text: "Expose an unrezzed piece of ice.",
    numeric: { cost: 2 },
  },
  464: {
    catalogCardId: 464,
    title: "Keeper",
    side: "corp",
    type: "ice",
    subtypes: ["sentry"],
    setId: "originalset-v1",
    setName: "Original",
    collectorNumber: "252",
    text: "End the run.",
    numeric: { rezCost: 3, strength: 3 },
  },
};

function exposeEvent(payload: Record<string, unknown> = {}): PublicGameEvent {
  return {
    eventId: 1,
    type: "resolve_choice",
    stateVersionBefore: 3,
    stateVersionAfter: 4,
    publicPayload: {
      actor: "runner",
      actionType: "resolve_choice",
      sourceDefinitionId: 679,
      sourceTitle: "Arc Lamp",
      cardDefinitionId: 464,
      publicRevealDefinitionId: 464,
      publicRevealTitle: "Keeper",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "expose_installed_card_review",
      publicRevealKind: "expose",
      exposedServerLabel: "HQ",
      ...payload,
    },
  };
}

function render(entry = exposeEvent(), locale: keyof typeof messages = "de") {
  const onFocusCard = vi.fn();
  const html = renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <ChroniclePanel
        events={[entry]}
        side="runner"
        cardDetailsById={details}
        displayMode="text-card"
        detailMode="simple"
        cardLanguage="de"
        onFocusCard={onFocusCard}
      />
    </IntlProvider>,
  );
  return {
    html,
    onFocusCard,
    triggers: vi
      .mocked(ChronicleCardTrigger)
      .mock.calls.map(([props]) => props),
  };
}

beforeEach(() => vi.clearAllMocks());

describe("chronicle card references", () => {
  it.each(["de", "en", "fr"] as const)(
    "links Arc Lamp and Keeper by their German card names in a %s interface",
    (locale) => {
      const { html, triggers, onFocusCard } = render(exposeEvent(), locale);
      expect(html).toContain("Lichtbogenlampe");
      expect(html).toContain("Hüter");
      expect(triggers.map((trigger) => trigger.title).sort()).toEqual([
        "Hüter",
        "Lichtbogenlampe",
      ]);
      const keeper = triggers.find((trigger) => trigger.title === "Hüter")!;
      expect(keeper.disabled).toBe(false);
      expect(keeper.card?.catalogCardId).toBe(464);
      expect(keeper.item.cardDetailLines.join(" ")).toContain("ICE");
      expect(keeper.item.cardDetailLines.join(" ")).not.toContain("Program");
      keeper.onClick();
      expect(onFocusCard).toHaveBeenCalledWith(
        expect.objectContaining({
          definitionId: 464,
          known: true,
          type: "ice",
        }),
      );
      triggers
        .find((trigger) => trigger.title === "Lichtbogenlampe")!
        .onClick();
      expect(onFocusCard).toHaveBeenLastCalledWith(
        expect.objectContaining({ definitionId: 679, type: "program" }),
      );
    },
  );

  it("does not infer target identities from names or the catalog", () => {
    const { triggers } = render(
      exposeEvent({
        cardDefinitionId: undefined,
        publicRevealDefinitionId: undefined,
      }),
    );
    expect(triggers.map((trigger) => trigger.title)).toEqual([
      "Lichtbogenlampe",
    ]);
  });

  it("does not turn redacted identities into card links", () => {
    const { html, triggers } = render({
      ...exposeEvent(),
      type: "install_card",
      publicPayload: {
        actor: "corp",
        actionType: "install_card",
        cardDefinitionId: 464,
        title: "Keeper",
        hiddenZoneBarrier: true,
        redactedKind: "installed_card",
      },
    });
    expect(triggers).toHaveLength(0);
    expect(html).not.toContain("Keeper");
    expect(html).not.toContain("Hüter");
  });

  it("keeps public targets from resolved effects independently selectable", () => {
    const { triggers, onFocusCard } = render({
      ...exposeEvent(),
      type: "continue_run",
      publicPayload: {
        actor: "runner",
        actionType: "continue_run",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "trash_card",
            visibility: "public",
            sourceDefinitionId: 679,
            sourceTitle: "Arc Lamp",
            cardDefinitionId: 464,
            cardTitle: "Keeper",
          },
        ],
      },
    });
    const keeper = triggers.find((trigger) => trigger.title === "Hüter");
    expect(keeper).toBeDefined();
    keeper!.onClick();
    expect(onFocusCard).toHaveBeenCalledWith(
      expect.objectContaining({ definitionId: 464 }),
    );
  });
});

describe("card name segments", () => {
  it("keeps repeated mentions and prefers a full longer title", () => {
    const segments = chronicleCardTextSegments(
      "Charon 2.0, Charon und Charon 2.0.",
      [
        { cardDefinitionId: 636, title: "Charon" },
        { cardDefinitionId: 11001, title: "Charon 2.0" },
      ],
    );
    expect(
      segments
        .filter((segment) => segment.reference)
        .map((segment) => segment.reference!.cardDefinitionId),
    ).toEqual([11001, 636, 11001]);
    expect(segments.map((segment) => segment.text).join("")).toBe(
      "Charon 2.0, Charon und Charon 2.0.",
    );
  });

  it("matches punctuation and German letters without matching parts of words", () => {
    const segments = chronicleCardTextSegments(
      "Überdruckventil: A[+]. Kein Überdruckventileffekt.",
      [
        { cardDefinitionId: 624, title: "Überdruckventil" },
        { cardDefinitionId: 11001, title: "A[+]" },
      ],
    );
    expect(
      segments
        .filter((segment) => segment.reference)
        .map((segment) => segment.text),
    ).toEqual(["Überdruckventil", "A[+]"]);
  });

  it("leaves ambiguous names unlinked instead of opening an arbitrary card", () => {
    const segments = chronicleCardTextSegments("Keeper und Keeper.", [
      { cardDefinitionId: 464, title: "Keeper" },
      { cardDefinitionId: 11001, title: "Keeper" },
    ]);
    expect(segments.some(segment => segment.reference !== undefined)).toBe(false);
    expect(segments.map(segment => segment.text).join("")).toBe("Keeper und Keeper.");
  });
});
