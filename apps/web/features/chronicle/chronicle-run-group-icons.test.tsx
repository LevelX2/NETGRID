import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const targets = [
  ["hq", "HQ", "lucide-building-2"],
  ["rd", "R&D", "lucide-flask-conical"],
  ["archives", "Archives", "lucide-clipboard"],
  ["r7", "Remote 7", "lucide-shield"],
] as const;

function event(
  eventId: number,
  actionType: string,
  payload: Record<string, unknown> = {},
): PublicGameEvent {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: eventId,
    stateVersionAfter: eventId + 1,
    stateHashAfter: "fnv1a:test",
    publicPayload: {
      actor: "runner",
      chronicleTurnSide: "runner",
      chronicleTurnNumber: 3,
      actionType,
      ...payload,
    },
  };
}

function render(
  events: PublicGameEvent[],
  locale: keyof typeof messages,
  viewer: Side,
): string {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="UTC"
      onError={(error) => {
        throw error;
      }}
    >
      <ChroniclePanel
        events={events}
        side={viewer}
        cardDetailsById={{}}
        displayMode="text-card"
        detailMode="simple"
        cardLanguage="en"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
}

function runHeadings(html: string): string[] {
  return (
    html.match(/<button class="chronicleGroup run\b[^>]*>[\s\S]*?<\/button>/gu) ??
    []
  );
}

describe.each(["de", "en", "fr"] as const)(
  "chronicle run fort icons in %s",
  (locale) => {
    it.each(["runner", "corp"] as const)(
      "keeps all four fort types on a run group for viewer %s",
      (viewer) => {
        for (const [serverId, serverLabel, icon] of targets) {
          const events = [
            event(1, "gain_credit", { gainedCredits: 1 }),
            event(2, "start_run", { serverId, serverLabel }),
            event(3, "jack_out", { jackOutBeforeAccess: true }),
          ];
          const original = structuredClone(events);
          const html = render(events, locale, viewer);
          const headings = runHeadings(html);
          expect(headings).toHaveLength(1);
          expect(headings[0]).toContain("chronicleRunServerIcon");
          expect(headings[0]).toContain(icon);
          expect(headings[0]).toContain('aria-expanded="true"');
          expect(headings[0]).toContain("lucide-chevron-up");
          expect(html.match(/chronicleRunServerIcon/gu)).toHaveLength(1);
          expect(events).toEqual(original);
        }
      },
    );

    it("uses the selected fort after a redirect without changing earlier groups", () => {
      const events = [
        event(1, "start_run", { serverId: "hq", serverLabel: "HQ" }),
        event(2, "resolve_choice", {
          actor: "corp",
          classicDeflector: true,
          deflectedRun: true,
          sourceDefinitionId: 14,
          serverId: "hq",
          serverLabel: "HQ",
          selectedServerId: "rd",
          selectedServerLabel: "R&D",
          paidCredits: 2,
          redirectedToRezzedIce: true,
        }),
        event(3, "jack_out", { jackOutBeforeAccess: true }),
      ];
      for (const viewer of ["runner", "corp"] as const) {
        const headings = runHeadings(render(events, locale, viewer));
        expect(headings).toHaveLength(2);
        expect(headings[0]).toContain("lucide-flask-conical");
        expect(headings[1]).toContain("lucide-building-2");
      }
    });

    it("keeps icons on event runs and runs started by a target choice", () => {
      for (const start of [
        event(1, "play_event", {
          runnerEventRun: true,
          serverId: "rd",
          serverLabel: "R&D",
        }),
        event(1, "resolve_choice", {
          socialEngineeringRun: true,
          serverId: "rd",
          serverLabel: "R&D",
        }),
      ]) {
        const headings = runHeadings(
          render(
            [start, event(2, "jack_out", { jackOutBeforeAccess: true })],
            locale,
            "runner",
          ),
        );
        expect(headings).toHaveLength(1);
        expect(headings[0]).toContain("lucide-flask-conical");
      }
    });

    it("keeps preceding payment support in the following run group", () => {
      const headings = runHeadings(
        render(
          [
            event(1, "activated_card_ability", {
              cardImplementationAbility: "activated",
              cardImplementationAbilityTiming: "runner_cost_penalty_support",
            }),
            event(2, "start_run", {
              serverId: "archives",
              serverLabel: "Archives",
            }),
          ],
          locale,
          "runner",
        ),
      );
      expect(headings).toHaveLength(1);
      expect(headings[0]).toContain("lucide-clipboard");
    });

    it("does not infer an unknown fort type from a displayed label", () => {
      const html = render(
        [event(1, "start_run", { serverLabel: "HQ" })],
        locale,
        "runner",
      );
      expect(runHeadings(html)).toHaveLength(1);
      expect(html).not.toContain("chronicleRunServerIcon");
    });

    it("rejects an invalid fort binding instead of showing a remote icon", () => {
      expect(() =>
        render(
          [event(1, "start_run", { serverId: "invalid", serverLabel: "HQ" })],
          locale,
          "runner",
        ),
      ).toThrow("chronicle_run_server_binding_invalid");
    });
  },
);
