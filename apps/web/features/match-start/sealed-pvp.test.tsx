import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SEALED_RECIPE } from "@netgrid/decks";
import {
  SealedProposalCard,
  SealedAccountPreparations,
  SealedEntryPaths,
  sealedPreparationEntries,
  sealedPreparationErrorKey,
  createSealedListRequestGate,
} from "./SealedAccountPreparations";
import { AccountClientError } from "../account/account-client";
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
      const myGames = render(
        <SealedAccountPreparations
          accountId="account-a"
          csrf="csrf"
          onOpen={vi.fn()}
        />,
      );
      expect(myGames).toContain(messages.Sealed.savedPreparations);
      expect(myGames).toContain(messages.Sealed.refreshList);
      expect(myGames).not.toContain(messages.Sealed.enterInvitationCode);
      expect(myGames).not.toContain('data-testid="sealed-invitation-code"');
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
  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "mounts only the selected entry, keeping keyboard controls and count in %s",
    (locale, messages) => {
      for (const path of ["new", "invite", "resume"] as const) {
        const setup = vi.fn(() => <span data-testid="new-form">Mix</span>);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages}>
            <SealedEntryPaths
              panelId="paths"
              path={path}
              disabled={false}
              onSelect={vi.fn()}
              count={3}
              setup={setup}
              invite={<span data-testid="invite-view">private-code</span>}
              resume={<span data-testid="resume-view">saved list</span>}
            />
          </IntlProvider>,
        );
        expect(html).toContain(messages.Sealed.entryNew);
        expect(html).toContain(messages.Sealed.entryInvite);
        expect(html).toContain(messages.Sealed.entryResume);
        for (const id of ["new", "invite", "resume"] as const) {
          expect(html).toMatch(
            new RegExp(
              `<button(?=[^>]*type="button")(?=[^>]*data-testid="sealed-entry-${id}")(?=[^>]*aria-pressed="${id === path}")(?=[^>]*aria-controls="paths-${id}")`,
            ),
          );
        }
        expect(html).toContain('class="sealedEntryCount"');
        expect(html).toContain(">3</span>");
        expect(html.includes('data-testid="new-form"')).toBe(path === "new");
        expect(html.includes('data-testid="invite-view"')).toBe(
          path === "invite",
        );
        expect(html.includes('data-testid="resume-view"')).toBe(
          path === "resume",
        );
        expect(html.includes("private-code")).toBe(path === "invite");
        expect(setup).toHaveBeenCalledTimes(path === "new" ? 1 : 0);
      }
    },
  );
  it("counts pending host invitations once and distinct saved preparations, without occupied or cancelled entries", () => {
    const summary = (sessionId: string) => ({
      sessionId,
      createdAt: proposal.createdAt,
      initialSide: "corp" as const,
      status: "building" as const,
    });
    expect(sealedPreparationEntries([], [])).toEqual({
      pending: [],
      available: [],
      count: 0,
    });
    const result = sealedPreparationEntries(
      [
        summary(proposal.proposalId),
        summary("solo"),
        summary("accepted-peer"),
        { ...summary("started"), matchId: "active-game" },
      ],
      [
        proposal,
        { ...proposal, proposalId: "accepted-peer", status: "accepted" },
      ],
    );
    expect(result.pending.map((p) => p.proposalId)).toEqual([
      proposal.proposalId,
    ]);
    expect(result.available.map((s) => s.sessionId)).toEqual([
      "solo",
      "accepted-peer",
    ]);
    expect(result.count).toBe(3);
  });
  it("invalidates an outstanding list GET before an authoritative create or withdraw updates visible rows", async () => {
    const gate = createSealedListRequestGate();
    let rows: SealedProposalView[] = [];
    const delayedRead = () => {
      const request = gate.begin();
      let resolve!: (list: SealedProposalView[]) => void;
      const promise = new Promise<SealedProposalView[]>((done) => {
        resolve = done;
      });
      const deferred = { promise, resolve };
      // Deliberately ignore AbortSignal inside the mock transport: the real
      // owner must still reject the old result even if the network completed.
      const applied = deferred.promise.then((list) => {
        if (request.isCurrent()) rows = list;
      });
      return { request, deferred, applied };
    };
    const staleBeforeCreate = delayedRead();
    gate.invalidate(); // invoke before authoritative POST response merge
    rows = [proposal];
    staleBeforeCreate.deferred.resolve([]);
    await staleBeforeCreate.applied;
    expect(staleBeforeCreate.request.signal.aborted).toBe(true);
    expect(rows[0]?.invitationCode).toBe(proposal.invitationCode);
    const staleBeforeWithdraw = delayedRead();
    gate.invalidate(); // invoke before authoritative withdrawal removes row
    rows = [];
    staleBeforeWithdraw.deferred.resolve([proposal]);
    await staleBeforeWithdraw.applied;
    expect(staleBeforeWithdraw.request.signal.aborted).toBe(true);
    expect(rows).toEqual([]);
    const fresh = delayedRead();
    fresh.deferred.resolve([proposal]);
    await fresh.applied;
    expect(rows).toEqual([proposal]);
  });
  it("uses the existing privacy-preserving invitation error categories", () => {
    expect(
      sealedPreparationErrorKey(
        new AccountClientError("sealed_session_not_found", "private", 404),
      ),
    ).toBe("invitationInvalidOrUsed");
    expect(
      sealedPreparationErrorKey(
        new AccountClientError("sealed_proposal_expired", "private", 400),
      ),
    ).toBe("invitationExpiredOrWithdrawn");
    expect(
      sealedPreparationErrorKey(
        new AccountClientError("sealed_request_conflict", "private", 409),
      ),
    ).toBe("invitationUnavailable");
  });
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
