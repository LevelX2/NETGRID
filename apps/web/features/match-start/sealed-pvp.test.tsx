import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SEALED_RECIPE } from "@netgrid/decks";
import {
  SealedProposalCard,
  SealedAccountPreparations,
} from "./SealedAccountPreparations";
import { SealedPlayControls } from "./SealedPlayControls";
import {
  acceptSealedProposal,
  getSealedProposal,
  proposeSealed,
  type SealedProposalView,
} from "./sealed-client";
import type { SealedSoloPreparation } from "./sealed-play-model";
import en from "../../messages/en.json";
import de from "../../messages/de.json";
import fr from "../../messages/fr.json";
const proposal: SealedProposalView = {
  proposalId: "manual-code",
  expiresAt: "2027-01-03T00:00:00Z",
  invitationCode: "manual-code",
  createdAt: "2026-12-27T00:00:00Z",
  recipe: {
    ...DEFAULT_SEALED_RECIPE,
    boosters: [{ setId: "classic", count: 15, revision: "v1" }],
  },
  initialSide: "random",
  role: "owner",
  status: "proposed",
};
const view: SealedSoloPreparation = {
  sessionId: "joint",
  initialSide: "runner",
  recipe: DEFAULT_SEALED_RECIPE,
  matchCardPool: "originalset",
  pvp: true,
  opponentReady: false,
  status: "registered",
  requiredSides: ["runner"],
  registrations: [{ side: "runner", draftId: "own", draftVersion: 1 }],
};
const disabled =
  /<button(?=[^>]*data-testid="sealed-start-match")(?=[^>]*disabled="")[^>]*>/;
describe("independent Sealed PvP preparation UI", () => {
  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "shows own code only to inviter and displays the full accepted recipe in %s",
    (locale, messages) => {
      const render = (component: React.ReactNode) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            {component}
          </IntlProvider>,
        );
      const owner = render(
        <SealedProposalCard
          proposal={proposal}
          busy={false}
          onAccept={vi.fn()}
        />,
      );
      expect(owner).toContain('value="manual-code"');
      expect(owner).not.toContain(messages.Sealed.acceptRecipe);
      const settings = {
        timing: "async",
        initialMinutes: 30,
        betweenMinutes: 10,
        matchFormat: "rules_match",
        deckChange: false,
        allowFallback: false,
      } as const;
      const early = render(
        <SealedProposalCard
          proposal={{ ...proposal, buildSettings: settings }}
          busy={false}
          onAccept={vi.fn()}
          onWithdraw={vi.fn()}
          onBuild={vi.fn()}
        />,
      );
      expect(early).toContain(messages.Sealed.openPreparation);
      expect(early).toContain(messages.Sealed.withdrawInvitation);
      expect(early).toContain(messages.Sealed.asyncHost);
      expect(owner).not.toContain(messages.Sealed.openPreparation);
      const { invitationCode: _, ...invitee } = proposal;
      const invited = render(
        <SealedProposalCard
          proposal={{ ...invitee, role: "invitee", buildSettings: settings }}
          busy={false}
          onAccept={vi.fn()}
        />,
      );
      expect(invited).not.toContain('value="manual-code"');
      expect(invited).toContain(messages.Sealed.asyncGuest);
      expect(invited).not.toContain(messages.Sealed.openPreparation);
      expect(invited).not.toContain(messages.Sealed.withdrawInvitation);
      expect(invited).toContain("15 × 8");
      expect(invited).toContain(proposal.recipe.rulesFormatRevision);
      expect(invited).toContain(messages.Sealed.acceptRecipe);
      expect(
        render(
          <SealedAccountPreparations
            accountId="account-a"
            csrf="csrf"
            onOpen={vi.fn()}
          />,
        ),
      ).toContain(messages.Sealed.enterInvitationCode);
      expect(
        render(
          <SealedAccountPreparations
            accountId={undefined}
            csrf=""
            onOpen={vi.fn()}
          />,
        ),
      ).toBe("");
    },
  );
  it("requires both registrations and hides bot choice until actual human start can be confirmed", () => {
    const render = (prepared: SealedSoloPreparation) =>
      renderToStaticMarkup(
        <IntlProvider locale="en" messages={en}>
          <SealedPlayControls
            view={prepared}
            initialCorpBot="oldboy"
            onStart={vi.fn()}
          />
        </IntlProvider>,
      );
    expect(render(view)).toContain(en.Sealed.peerBuilding);
    expect(render(view)).toMatch(disabled);
    expect(render(view)).not.toContain('data-testid="sealed-corp-bot"');
    expect(render({ ...view, opponentReady: true })).toContain(
      en.Sealed.confirmPvpStart,
    );
    expect(render({ ...view, opponentReady: true })).not.toMatch(disabled);
    expect(
      render({ ...view, opponentReady: true, matchId: "already" }),
    ).not.toContain('data-testid="sealed-start-match"');
  });
  it("only shares an explicit proposal and rebinds acceptance to the displayed recipe", async () => {
    const f = vi
      .fn<typeof fetch>()
      .mockImplementation(
        async () => new Response(JSON.stringify({ proposal }), { status: 200 }),
      );
    await proposeSealed(
      {
        requestId: "stable",
        recipe: proposal.recipe,
        initialSide: proposal.initialSide,
      },
      "csrf",
      f,
    );
    await getSealedProposal(proposal.proposalId, f);
    await acceptSealedProposal({ ...proposal, role: "invitee" }, "csrf", f);
    const calls = f.mock.calls;
    expect(
      calls.map((call) => String(call[0]).split("/api/account").at(-1)),
    ).toEqual([
      "/sealed/proposals",
      "/sealed/proposals/manual-code",
      "/sealed/proposals/manual-code/accept",
    ]);
    expect(JSON.parse(String(calls[0]?.[1]?.body))).toEqual({
      requestId: "stable",
      recipe: proposal.recipe,
      initialSide: "random",
    });
    expect(calls[1]?.[1]?.method).toBe("GET");
    expect(calls[1]?.[1]?.body).toBeUndefined();
    expect(JSON.parse(String(calls[2]?.[1]?.body))).toEqual({
      recipe: proposal.recipe,
      initialSide: "random",
    });
    expect(new Headers(calls[2]?.[1]?.headers).get("x-netgrid-csrf")).toBe(
      "csrf",
    );
  });
});
