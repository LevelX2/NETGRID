import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { listSealedCardFacts } from "@netgrid/catalog";
import {
  DEFAULT_SEALED_RECIPE,
  type DeckCardEntry,
  type GeneratedSealedPools,
  type SealedSessionView,
} from "@netgrid/decks";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { SqliteAccountStorage } from "./account-session";
import { SealedSessionService } from "./sealed-sessions";

const day = 86_400_000;
const t0 = Date.parse("2026-12-27T18:00:00Z");
const recipe = {
  ...DEFAULT_SEALED_RECIPE,
  boosters: [
    { setId: "originalset-v1" as const, revision: "v1" as const, count: 16 },
  ],
  sides: "fixed" as const,
};
const facts = new Map(listSealedCardFacts().map((card) => [card.cardId, card]));
function deck(view: SealedSessionView): DeckCardEntry[] {
  const available = view.possession.flatMap(({ cardId, quantity }) =>
    facts.get(cardId)?.side === view.initialSide
      ? Array.from({ length: quantity }, () => cardId)
      : [],
  );
  const picked: number[] = [];
  if (view.initialSide === "corp") {
    const sums = new Map<number, number[]>([[0, []]]);
    for (const id of available) {
      const fact = facts.get(id)!;
      if (fact.type !== "agenda") continue;
      for (const [total, ids] of [...sums]) {
        const next = total + fact.agendaPoints!;
        if (next <= 22 && !sums.has(next)) sums.set(next, [...ids, id]);
      }
    }
    const points = [18, 19, 20, 21, 22].find((value) => sums.has(value));
    if (points === undefined)
      throw new Error("Synthetic dealt pool cannot supply legal agenda target");
    picked.push(...sums.get(points)!);
    picked.push(
      ...available
        .filter((id) => facts.get(id)?.type !== "agenda")
        .slice(0, 45 - picked.length),
    );
  } else picked.push(...available.slice(0, 45));
  expect(picked).toHaveLength(45);
  const counts = new Map<number, number>();
  for (const id of picked) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts]
    .sort(([a], [b]) => a - b)
    .map(([cardId, quantity]) => ({ cardId, quantity }));
}
async function fixture() {
  const temp = mkdtempSync(join(tmpdir(), "netgrid-sealed-pvp-s4-"));
  const dbPath = join(temp, "isolated.sqlite");
  let time = t0;
  const auth = new AccountAuthService(new SqliteAccountStorage({ dbPath }), {
    tokenSalt: "sealed-pvp-s4-synthetic",
    passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
  });
  const a = (
    await auth.bootstrapAdmin({
      loginName: "alpha",
      displayName: "Alpha",
      password: "Synthetic alpha passphrase 2026",
    })
  ).account.accountId;
  const b = (
    await auth.createAccountWithPassword({
      loginName: "beta",
      displayName: "Beta",
      password: "Synthetic beta passphrase 2026",
    })
  ).account.accountId;
  const c = (
    await auth.createAccountWithPassword({
      loginName: "gamma",
      displayName: "Gamma",
      password: "Synthetic gamma passphrase 2026",
    })
  ).account.accountId;
  const make = () => new SealedSessionService({ dbPath, nowMs: () => time });
  const first = make(),
    second = make();
  function inspect<T>(read: (db: DatabaseSync) => T): T {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
      return read(db);
    } finally {
      db.close();
    }
  }
  return {
    a,
    b,
    c,
    dbPath,
    first,
    second,
    make,
    inspect,
    advance: (ms: number) => {
      time += ms;
    },
    now: () => time,
    close: () => {
      first.close();
      second.close();
      auth.close();
      rmSync(temp, { recursive: true, force: true });
    },
  };
}
function registerOwn(
  service: SealedSessionService,
  owner: string,
  view: SealedSessionView,
  name: string,
) {
  const next = service.createDraft(owner, view.sessionId, {
    name,
    side: view.initialSide,
    cards: deck(view),
  });
  const draft = next.drafts.find((d) => d.deck.name === name)!;
  expect(draft.deck.validationStatus).toBe("valid");
  return {
    view: service.register(owner, view.sessionId, draft.draftId, draft.version),
    draft,
  };
}

const asyncSettings = {
  timing: "async",
  initialMinutes: 30,
  betweenMinutes: 10,
  matchFormat: "rules_match",
  deckChange: false,
  allowFallback: false,
} as const;

describe("S4 Sealed two-account preparation", () => {
  it("deals once for the async host and preserves registration and the hidden seat across restart and a full guest account", async () => {
    const f = await fixture();
    try {
      const propose = () =>
        f.first.proposePvp(
          f.a,
          "async-early-host",
          recipe,
          "random",
          asyncSettings,
        );
      const invite = propose(),
        id = invite.proposalId;
      expect(propose().proposalId).toBe(id);
      const host = f.first.get(f.a, id);
      expect(host).toMatchObject({
        participant: 0,
        invitationPending: true,
        expiresAt: new Date(t0 + 7 * day).toISOString(),
        build: { state: "building", poolVisible: true },
      });
      expect(host.expiresAt).toBe(invite.expiresAt);
      expect(f.first.encounters.count(f.a, f.now()).used).toBe(1);
      expect(f.second.encounters.count(f.b, f.now()).used).toBe(0);
      expect(f.second.list(f.b)).toEqual([]);
      expect(() => f.second.get(f.b, id)).toThrow("sealed_session_not_found");
      const production = () =>
        f.inspect(
          (db) =>
            db
              .prepare(
                "SELECT production_json FROM sealed_sessions WHERE session_id=?",
              )
              .get(id)!.production_json as string,
        );
      const original = production(),
        pools = (JSON.parse(original) as GeneratedSealedPools).pools;
      expect(JSON.stringify(host)).not.toContain(pools[1].poolId);
      const { view, draft } = registerOwn(f.first, f.a, host, "Early host");
      expect(view.build).toMatchObject({
        state: "building",
        ownReady: true,
        opponentReady: false,
      });
      expect(() => f.first.preparePvpStart(f.a, id)).toThrow(
        "sealed_pvp_not_ready",
      );
      f.advance(7 * day - 1);
      const reopened = f.make();
      try {
        expect(reopened.list(f.a)[0]?.invitationPending).toBe(true);
        const preview = reopened.getPvpProposal(f.b, id);
        for (const pool of pools)
          expect(JSON.stringify(preview)).not.toContain(pool.poolId);
        const accept = () =>
          reopened.acceptPvp(
            f.b,
            id,
            preview.recipe,
            preview.initialSide,
            preview.buildSettings,
          );
        for (let i = 0; i < 5; i++)
          f.second.encounters.reserve({
            encounterId: "held-async-" + i,
            mode: "sealed",
            kind: "solo",
            accountIds: [f.b],
            state: "preparing",
            nowMs: f.now(),
            retentionDays: 100,
          });
        expect(() =>
          reopened.proposePvp(
            f.b,
            "async-full-owner",
            recipe,
            "corp",
            asyncSettings,
          ),
        ).toThrow("encounter_storage_full");
        expect(reopened.listPvpProposals(f.b)).toEqual([]);
        expect(() => accept()).toThrow("encounter_storage_full");
        expect(reopened.get(f.a, id).drafts).toContainEqual(draft);
        expect(reopened.getPvpProposal(f.a, id).status).toBe("proposed");
        f.second.encounters.release("held-async-0", f.now());
        const guest = accept();
        expect(guest.poolId).toBe(pools[1].poolId);
        expect(guest.initialSide).not.toBe(host.initialSide);
        expect(guest.drafts).toEqual([]);
        expect(guest.opponentReady).toBe(true);
        expect(guest.expiresAt).toBe(
          new Date(f.now() + 100 * day).toISOString(),
        );
        f.advance(day);
        expect(accept()).toMatchObject({
          poolId: guest.poolId,
          expiresAt: guest.expiresAt,
        });
        expect(production()).toBe(original);
        expect(reopened.get(f.a, id)).toMatchObject({
          poolId: host.poolId,
          expiresAt: guest.expiresAt,
          drafts: [draft],
        });
        expect(reopened.get(f.a, id).invitationPending).toBeUndefined();
        expect(() => reopened.withdrawPvp(f.a, id)).toThrow(
          "sealed_request_conflict",
        );
        expect(
          registerOwn(reopened, f.b, guest, "Guest").view.build?.state,
        ).toBe("frozen");
        expect(reopened.preparePvpStart(f.a, id)).toBeDefined();
      } finally {
        reopened.close();
      }
    } finally {
      f.close();
    }
  });
  it("withdraws only outstanding invitations, releases the host place and expires at seven days", async () => {
    const f = await fixture();
    try {
      for (const timing of ["sync", "async"] as const) {
        const settings = { ...asyncSettings, timing };
        const { proposalId: id } = f.first.proposePvp(
          f.a,
          "withdraw-test-" + timing,
          recipe,
          "corp",
          settings,
        );
        expect(() => f.second.withdrawPvp(f.b, id)).toThrow(
          "sealed_session_not_found",
        );
        f.first.withdrawPvp(f.a, id);
        expect(() =>
          f.second.acceptPvp(f.b, id, recipe, "corp", settings),
        ).toThrow("sealed_proposal_expired");
        expect(f.first.listPvpProposals(f.a)).toEqual([]);
        expect(f.first.encounters.count(f.a, f.now()).used).toBe(0);
      }
      const cancelled = f.first.proposePvp(
        f.a,
        "async-cancel-early",
        recipe,
        "corp",
        asyncSettings,
      );
      expect(
        f.first.updateBuild(f.a, cancelled.proposalId, { action: "cancel" })
          .build?.state,
      ).toBe("cancelled");
      expect(() => f.second.getPvpProposal(f.b, cancelled.proposalId)).toThrow(
        "sealed_proposal_expired",
      );
      const next = f.first.proposePvp(
        f.a,
        "async-invite-expiry",
        recipe,
        "corp",
        asyncSettings,
      );
      f.advance(7 * day);
      expect(() =>
        f.second.acceptPvp(f.b, next.proposalId, recipe, "corp", asyncSettings),
      ).toThrow("sealed_proposal_expired");
      expect(f.first.list(f.a)).toEqual([]);
      expect(f.first.listPvpProposals(f.a)).toEqual([]);
      expect(f.first.encounters.count(f.a, f.now()).used).toBe(0);
    } finally {
      f.close();
    }
  });
  it("deals only after exact second consent, isolates stable slot pools and independently freezes both decks across restart", async () => {
    const f = await fixture();
    try {
      const proposal = f.first.proposePvp(
        f.a,
        "s4-proposal-one",
        recipe,
        "random",
      );
      expect(proposal.role).toBe("owner");
      expect(proposal.status).toBe("proposed");
      expect(proposal.invitationCode).toBe(proposal.proposalId);
      const id = proposal.proposalId;
      expect(f.first.list(f.a)).toEqual([]);
      expect(f.second.list(f.b)).toEqual([]);
      expect(f.first.encounters.count(f.a, f.now()).used).toBe(0);
      expect(f.second.encounters.count(f.b, f.now()).used).toBe(0);
      expect(
        f.inspect(
          (db) =>
            db.prepare("SELECT COUNT(*) AS n FROM sealed_sessions").get()!.n,
        ),
      ).toBe(0);
      const preview = f.second.getPvpProposal(f.b, id);
      expect(preview.role).toBe("invitee");
      expect(preview.invitationCode).toBeUndefined();
      expect(preview.recipe).toEqual(proposal.recipe);
      expect(JSON.stringify(preview)).not.toMatch(
        /production|poolId|seed|diagnostics|catalogFingerprint|boosterCards/,
      );
      expect(() =>
        f.second.acceptPvp(f.a, id, proposal.recipe, "random"),
      ).toThrow("sealed_request_invalid");
      expect(() =>
        f.second.acceptPvp(f.b, id, proposal.recipe, "corp"),
      ).toThrow("sealed_request_conflict");
      expect(() => f.second.get(f.b, id)).toThrow("sealed_session_not_found");
      expect(
        f.inspect(
          (db) =>
            db.prepare("SELECT COUNT(*) AS n FROM sealed_sessions").get()!.n,
        ),
      ).toBe(0);
      let guest = f.second.acceptPvp(
        f.b,
        id,
        preview.recipe,
        preview.initialSide,
      );
      let owner = f.first.get(f.a, id);
      expect(guest.participant).toBe(1);
      expect(owner.participant).toBe(0);
      expect(guest.initialSide).not.toBe(owner.initialSide);
      expect(guest.sessionId).toBe(owner.sessionId);
      expect(guest.poolId).not.toBe(owner.poolId);
      expect(guest.pvp).toBe(true);
      expect(owner.pvp).toBe(true);
      expect(owner.opponentReady).toBe(false);
      expect(guest.opponentReady).toBe(false);
      expect(guest.expiresAt).toBe(owner.expiresAt);
      expect(guest.expiresAt).toBe(new Date(t0 + 100 * day).toISOString());
      expect(f.first.encounters.count(f.a, f.now()).used).toBe(1);
      expect(f.second.encounters.count(f.b, f.now()).used).toBe(1);
      expect(f.first.list(f.a)[0]!.sessionId).toBe(id);
      expect(f.second.list(f.b)[0]!.sessionId).toBe(id);
      expect(f.first.list(f.c)).toEqual([]);
      expect(() => f.first.get(f.c, id)).toThrow("sealed_session_not_found");
      expect(() => f.first.getPvpProposal(f.c, id)).toThrow(
        "sealed_session_not_found",
      );
      expect(() =>
        f.first.acceptPvp(f.c, id, preview.recipe, preview.initialSide),
      ).toThrow("sealed_session_not_found");
      const privateProduction = f.inspect(
        (db) =>
          db
            .prepare(
              "SELECT production_json,private_seed,production_hash FROM sealed_sessions WHERE session_id=?",
            )
            .get(id) as {
            production_json: string;
            private_seed: string;
            production_hash: string;
          },
      );
      const p = JSON.parse(
        privateProduction.production_json,
      ) as GeneratedSealedPools;
      expect(p.pools[0].possession).toEqual(owner.possession);
      expect(p.pools[1].possession).toEqual(guest.possession);
      for (const [view, other] of [
        [owner, p.pools[1]],
        [guest, p.pools[0]],
      ] as const) {
        const raw = JSON.stringify(view);
        for (const secret of [
          privateProduction.private_seed,
          privateProduction.production_hash,
          p.catalogFingerprint,
          other.poolId,
          ...other.boosterIds,
        ])
          expect(raw).not.toContain(secret);
        expect(
          view.boosterCards.every(
            (pack) => !other.boosterIds.includes(pack.packId),
          ),
        ).toBe(true);
      }
      expect(
        f.second.acceptPvp(f.b, id, preview.recipe, preview.initialSide),
      ).toEqual(guest);
      expect(
        f.inspect(
          (db) =>
            db.prepare("SELECT COUNT(*) AS n FROM sealed_sessions").get()!.n,
        ),
      ).toBe(1);
      expect(
        f.inspect(
          (db) =>
            db
              .prepare(
                "SELECT COUNT(*) AS n FROM sealed_participants WHERE session_id=?",
              )
              .get(id)!.n,
        ),
      ).toBe(2);

      // Two independent connections need not be online at the same time.
      const ownerRegistration = registerOwn(
        f.first,
        f.a,
        owner,
        "Alpha private draft",
      );
      owner = ownerRegistration.view;
      expect(owner.status).toBe("registered");
      expect(owner.opponentReady).toBe(false);
      expect(() => f.first.preparePvpStart(f.a, id)).toThrow(
        "sealed_pvp_not_ready",
      );
      guest = f.second.get(f.b, id);
      expect(guest.opponentReady).toBe(true);
      expect(guest.drafts).toEqual([]);
      expect(JSON.stringify(guest)).not.toContain("Alpha private draft");
      expect(() =>
        f.second.register(
          f.b,
          id,
          ownerRegistration.draft.draftId,
          ownerRegistration.draft.version,
        ),
      ).toThrow("sealed_draft_not_found");
      const guestRegistration = registerOwn(
        f.second,
        f.b,
        guest,
        "Beta private draft",
      );
      guest = guestRegistration.view;
      expect(guest.status).toBe("registered");
      expect(guest.opponentReady).toBe(true);
      owner = f.first.get(f.a, id);
      expect(owner.opponentReady).toBe(true);
      expect(JSON.stringify(owner)).not.toContain("Beta private draft");
      const startA = f.first.preparePvpStart(f.a, id);
      const startB = f.second.preparePvpStart(f.b, id);
      expect(startA.matchId).toBe(startB.matchId);
      expect(startA.ownerAccountId).toBe(f.a);
      expect(startA.guestAccountId).toBe(f.b);
      expect(startA.participant).toBe(0);
      expect(startB.participant).toBe(1);
      expect(startA.runner.side).toBe("runner");
      expect(startA.corp.side).toBe("corp");
      expect(startA.runner).toEqual(startB.runner);
      expect(startA.corp).toEqual(startB.corp);
      const snapshot =
        owner.initialSide === "runner" ? startA.runner : startA.corp;
      expect(snapshot.cards).toEqual(ownerRegistration.draft.deck.cards);
      owner = f.first.updateDraft(
        f.a,
        id,
        ownerRegistration.draft.draftId,
        ownerRegistration.draft.version,
        { name: "Edited alternative", side: owner.initialSide, cards: [] },
      );
      expect(owner.status).toBe("registered");
      expect(f.first.preparePvpStart(f.a, id).runner).toEqual(startA.runner);
      expect(f.first.preparePvpStart(f.a, id).corp).toEqual(startA.corp);
      f.advance(day * 7);
      const restarted = f.make();
      try {
        expect(restarted.get(f.a, id).poolId).toBe(owner.poolId);
        expect(restarted.get(f.b, id).poolId).toBe(guest.poolId);
        expect(restarted.get(f.a, id).expiresAt).toBe(owner.expiresAt);
        expect(restarted.get(f.a, id).opponentReady).toBe(true);
        expect(restarted.preparePvpStart(f.b, id).matchId).toBe(startA.matchId);
        expect(restarted.preparePvpStart(f.b, id).runner).toEqual(
          startA.runner,
        );
        expect(restarted.preparePvpStart(f.b, id).corp).toEqual(startA.corp);
        // Actual match admission owns this transition; the service now must
        // reject all edits, and report stable match binding on both accounts.
        restarted.encounters.markActive(id, f.now(), startA.matchId);
        expect(restarted.get(f.a, id).matchId).toBe(startA.matchId);
        expect(restarted.get(f.b, id).matchId).toBe(startA.matchId);
        expect(restarted.get(f.a, id).expiresAt).toBeUndefined();
        expect(() =>
          restarted.createDraft(f.b, id, {
            name: "Forbidden active edit",
            side: guest.initialSide,
            cards: [],
          }),
        ).toThrow("sealed_registration_locked");
      } finally {
        restarted.close();
      }
      expect(
        f.inspect((db) =>
          db
            .prepare(
              "SELECT production_json,private_seed,production_hash FROM sealed_sessions WHERE session_id=?",
            )
            .get(id),
        ),
      ).toEqual(privateProduction);
    } finally {
      f.close();
    }
  });

  it("distinguishes a missing peer deck from an invalid frozen registration", async () => {
    const f = await fixture();
    try {
      const proposal = f.first.proposePvp(
        f.a,
        "s4-invalid-peer",
        recipe,
        "corp",
      );
      const id = proposal.proposalId;
      const guest = f.second.acceptPvp(f.b, id, proposal.recipe, "corp");
      expect(f.first.get(f.a, id).opponentReady).toBe(false);
      registerOwn(f.second, f.b, guest, "Private guest draft");
      expect(f.first.get(f.a, id).opponentReady).toBe(true);
      const db = new DatabaseSync(f.dbPath);
      try {
        for (const invalid of ["{}", "{", "null"]) {
          db.prepare(
            "UPDATE sealed_registrations SET snapshot_json=? WHERE session_id=? AND slot=?",
          ).run(invalid, id, guest.participant);
          for (const read of [
            () => f.first.get(f.a, id),
            () => f.second.get(f.b, id),
            () => f.first.list(f.a),
          ]) {
            expect(read).toThrow(/^sealed_registration_invalid$/);
          }
        }
      } finally {
        db.close();
      }
    } finally {
      f.close();
    }
  });

  it("refuses a shared allocation atomically when one account is full, accepts once after a slot frees, and does not let a third account claim the pool", async () => {
    const f = await fixture();
    try {
      for (let i = 0; i < 5; i++)
        f.second.encounters.reserve({
          encounterId: "synthetic-held-" + i,
          mode: "sealed",
          kind: "solo",
          accountIds: [f.b],
          state: "preparing",
          nowMs: f.now(),
          retentionDays: 100,
        });
      const proposed = f.first.proposePvp(
        f.a,
        "s4-quota-retry",
        recipe,
        "corp",
      );
      const id = proposed.proposalId;
      expect(() =>
        f.second.acceptPvp(f.b, id, proposed.recipe, proposed.initialSide),
      ).toThrow("encounter_storage_full");
      expect(f.first.encounters.count(f.a, f.now()).used).toBe(0);
      expect(f.second.encounters.count(f.b, f.now()).used).toBe(5);
      expect(
        f.inspect(
          (db) =>
            db
              .prepare(
                "SELECT COUNT(*) AS n FROM sealed_sessions WHERE session_id=?",
              )
              .get(id)!.n,
        ),
      ).toBe(0);
      expect(f.first.getPvpProposal(f.a, id).status).toBe("proposed");
      expect(f.second.encounters.release("synthetic-held-0", f.now())).toBe(
        true,
      );
      const race = await Promise.allSettled([
        Promise.resolve().then(() =>
          f.second.acceptPvp(f.b, id, proposed.recipe, proposed.initialSide),
        ),
        Promise.resolve().then(() =>
          f.first.acceptPvp(f.c, id, proposed.recipe, proposed.initialSide),
        ),
      ]);
      expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(race.filter((r) => r.status === "rejected")).toHaveLength(1);
      expect(f.first.encounters.count(f.a, f.now()).used).toBe(1);
      expect(f.second.encounters.count(f.b, f.now()).used).toBe(5);
      expect(f.first.encounters.count(f.c, f.now()).used).toBe(0);
      expect(
        f.inspect(
          (db) =>
            db
              .prepare(
                "SELECT COUNT(*) AS n FROM sealed_sessions WHERE session_id=?",
              )
              .get(id)!.n,
        ),
      ).toBe(1);
      expect(f.first.get(f.a, id).initialSide).toBe("corp");
      expect(f.second.get(f.b, id).initialSide).toBe("runner");
      expect(() => f.first.get(f.c, id)).toThrow("sealed_session_not_found");
      // Solo reservations use that same quota; full account cannot draw more.
      expect(() =>
        f.second.create(f.b, "s4-solo-rejected", recipe, "runner"),
      ).toThrow("encounter_storage_full");
      expect(
        f.inspect(
          (db) =>
            db.prepare("SELECT COUNT(*) AS n FROM sealed_sessions").get()!.n,
        ),
      ).toBe(1);
    } finally {
      f.close();
    }
  });

  it("has independent seven-day invitation expiry and exact 100-day preparation expiry without extension from edit or restart", async () => {
    const f = await fixture();
    try {
      const open = f.first.proposePvp(f.a, "s4-invite-expiry", recipe, "corp");
      f.advance(7 * day);
      expect(() =>
        f.second.acceptPvp(f.b, open.proposalId, open.recipe, open.initialSide),
      ).toThrow("sealed_proposal_expired");
      expect(f.first.encounters.count(f.a, f.now()).used).toBe(0);
      const next = f.first.proposePvp(f.a, "s4-expiry-real", recipe, "corp");
      const guest = f.second.acceptPvp(
        f.b,
        next.proposalId,
        next.recipe,
        next.initialSide,
      );
      const expiry = Date.parse(guest.expiresAt!);
      expect(expiry - f.now()).toBe(100 * day);
      f.first.setEncounterPolicy({
        retentionDays: 2,
        maxSavedSolo: 1,
        maxTotal: 5,
      });
      f.advance(99 * day);
      const reopened = f.make();
      try {
        expect(reopened.get(f.a, guest.sessionId).expiresAt).toBe(
          guest.expiresAt,
        );
        expect(reopened.get(f.b, guest.sessionId).expiresAt).toBe(
          guest.expiresAt,
        );
        const owner = reopened.get(f.a, guest.sessionId);
        const edited = reopened.createDraft(f.a, guest.sessionId, {
          name: "Day 99 edit",
          side: owner.initialSide,
          cards: [],
        });
        expect(edited.expiresAt).toBe(guest.expiresAt);
        f.advance(day);
        expect(f.now()).toBe(expiry);
        expect(() => reopened.get(f.a, guest.sessionId)).toThrow(
          "encounter_expired",
        );
        expect(() => reopened.preparePvpStart(f.b, guest.sessionId)).toThrow(
          "encounter_expired",
        );
        expect(reopened.list(f.a)).toEqual([]);
        expect(reopened.list(f.b)).toEqual([]);
        expect(reopened.encounters.count(f.a, f.now()).used).toBe(0);
        expect(reopened.encounters.count(f.b, f.now()).used).toBe(0);
        const terminal = reopened.encounters.load(guest.sessionId, f.now())!;
        expect(terminal.state).toBe("expired");
        expect(terminal.terminalAtMs).toBe(expiry);
        expect(
          reopened.encounters.finalizeExpired(guest.sessionId, f.now()),
        ).toBe(true);
        expect(
          reopened.encounters.finalizeExpired(guest.sessionId, f.now()),
        ).toBe(false);
      } finally {
        reopened.close();
      }
      // New commitment follows the configured 2-day value; older promise was unchanged.
      const second = f.first.proposePvp(
        f.a,
        "s4-expiry-new-policy",
        recipe,
        "corp",
      );
      const own = f.first.create(f.c, "s4-solo-new-policy", recipe, "runner");
      expect(Date.parse(own.expiresAt!) - f.now()).toBe(2 * day);
      expect(second.status).toBe("proposed");
    } finally {
      f.close();
    }
  });
  it("adopts an already-persisted legacy Solo pool without regenerating or resetting its original deadline", async () => {
    const f = await fixture();
    try {
      const prior = f.first.create(f.a, "s4-legacy-adopted", recipe, "runner");
      const original = f.inspect((db) =>
        db
          .prepare(
            "SELECT production_json,private_seed,production_hash FROM sealed_sessions WHERE session_id=?",
          )
          .get(prior.sessionId),
      );
      // Reproduce a pre-S4 account database shape, preserving its actual
      // authoritative production and participant data while removing the new
      // ledger rows AND one-time migration marker.
      const legacy = new DatabaseSync(f.dbPath);
      try {
        legacy.exec("PRAGMA foreign_keys=ON");
        legacy
          .prepare("DELETE FROM encounter_storage WHERE encounter_id=?")
          .run(prior.sessionId);
        legacy
          .prepare(
            "DELETE FROM sealed_storage_meta WHERE key='shared-encounters-v1'",
          )
          .run();
      } finally {
        legacy.close();
      }
      f.advance(2 * day);
      const reopened = f.make();
      try {
        const restored = reopened.get(f.a, prior.sessionId);
        expect(restored.poolId).toBe(prior.poolId);
        expect(restored.possession).toEqual(prior.possession);
        expect(restored.expiresAt).toBe(prior.expiresAt);
        expect(Date.parse(restored.expiresAt!) - f.now()).toBe(98 * day);
        expect(reopened.encounters.count(f.a, f.now()).used).toBe(1);
        expect(
          f.inspect((db) =>
            db
              .prepare(
                "SELECT production_json,private_seed,production_hash FROM sealed_sessions WHERE session_id=?",
              )
              .get(prior.sessionId),
          ),
        ).toEqual(original);
      } finally {
        reopened.close();
      }
    } finally {
      f.close();
    }
  });
});
