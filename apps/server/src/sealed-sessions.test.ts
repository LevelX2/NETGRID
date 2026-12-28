import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { listSealedCardFacts } from "@netgrid/catalog";
import {
  DEFAULT_SEALED_RECIPE,
  validateSealedOwnership,
  type DeckCardEntry,
  type SealedSessionView,
  type GeneratedSealedPools,
} from "@netgrid/decks";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { SqliteAccountStorage } from "./account-session";
import { AccountDeckService, SqliteAccountDeckStorage } from "./account-decks";
import { SealedSessionService } from "./sealed-sessions";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

const ORIGIN = "http://127.0.0.1:3100";
const PASS_A = "Synthetic Alpha Passphrase 2026";
const PASS_B = "Synthetic Beta Passphrase 2026";
const facts = new Map(listSealedCardFacts().map((card) => [card.cardId, card]));
const fixed = { ...DEFAULT_SEALED_RECIPE, sides: "fixed" as const };
const both = { ...DEFAULT_SEALED_RECIPE, sides: "side-swap" as const };
async function setup() {
  const temp = mkdtempSync(join(tmpdir(), "netgrid-sealed-s2-"));
  const dbPath = join(temp, "isolated.sqlite");
  const auth = new AccountAuthService(new SqliteAccountStorage({ dbPath }), {
    tokenSalt: "sealed-s2-synthetic",
    passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
  });
  const a = (
    await auth.bootstrapAdmin({
      loginName: "alpha",
      displayName: "Alpha",
      password: PASS_A,
    })
  ).account.accountId;
  const b = (
    await auth.createAccountWithPassword({
      loginName: "beta",
      displayName: "Beta",
      password: PASS_B,
    })
  ).account.accountId;
  return { temp, dbPath, auth, a, b };
}
/** Independently choose actual available agenda copies of exact point total,
 * then fill with non-agendas; not a test of a deckbuilding optimizer. */
function corpDeck(
  session: SealedSessionView,
  size: number,
  points: number,
): DeckCardEntry[] {
  const agendas = session.possession.flatMap(({ cardId, quantity }) =>
    facts.get(cardId)?.type === "agenda"
      ? Array.from({ length: quantity }, () => cardId)
      : [],
  );
  const sums = new Map<number, number[]>([[0, []]]);
  for (const id of agendas) {
    const value = facts.get(id)!.agendaPoints!;
    for (const [sum, ids] of [...sums])
      if (sum + value <= points && !sums.has(sum + value))
        sums.set(sum + value, [...ids, id]);
  }
  const picked = sums.get(points);
  if (!picked) throw new Error("expected agenda points not available");
  const filler = session.possession.flatMap(({ cardId, quantity }) =>
    facts.get(cardId)?.side === "corp" && facts.get(cardId)?.type !== "agenda"
      ? Array.from({ length: quantity }, () => cardId)
      : [],
  );
  const ids = [...picked, ...filler.slice(0, size - picked.length)];
  expect(ids).toHaveLength(size);
  const byId = new Map<number, number>();
  for (const id of ids) byId.set(id, (byId.get(id) ?? 0) + 1);
  return [...byId].map(([cardId, quantity]) => ({ cardId, quantity }));
}
function runnerDeck(session: SealedSessionView): DeckCardEntry[] {
  const ids = session.possession
    .flatMap(({ cardId, quantity }) =>
      facts.get(cardId)?.side === "runner"
        ? Array.from({ length: quantity }, () => cardId)
        : [],
    )
    .slice(0, 45);
  expect(ids).toHaveLength(45);
  const m = new Map<number, number>();
  for (const id of ids) m.set(id, (m.get(id) ?? 0) + 1);
  return [...m].map(([cardId, quantity]) => ({ cardId, quantity }));
}

function stablePreparation(view: SealedSessionView) {
  const { serverTime, ...stable } = view;
  expect(Number.isFinite(Date.parse(serverTime ?? ""))).toBe(true);
  return stable;
}

describe("Sealed S2 server", () => {
  it("persists one atomic production, resolves random side once, reopens across DB connections and isolates owner and Bot", async () => {
    const f = await setup();
    let service = new SealedSessionService(f);
    try {
      const first = service.create(f.a, "request-one", fixed, "random");
      expect(first.participant).toBe(0);
      expect(first.requiredSides).toEqual([first.initialSide]);
      expect(
        stablePreparation(service.create(f.a, "request-one", fixed, "random")),
      ).toEqual(stablePreparation(first));
      expect(() => service.create(f.a, "request-one", both, "random")).toThrow(
        "sealed_request_conflict",
      );
      expect(service.list(f.a)).toHaveLength(1);
      expect(service.list(f.b)).toEqual([]);
      expect(() => service.get(f.b, first.sessionId)).toThrow(
        "sealed_session_not_found",
      );
      const db = new DatabaseSync(f.dbPath);
      const stored = db
        .prepare("SELECT production_json,private_seed FROM sealed_sessions")
        .get() as { production_json: string; private_seed: string };
      const production = JSON.parse(
        stored.production_json,
      ) as GeneratedSealedPools;
      expect(stored.private_seed).toMatch(/^[a-f0-9]{64}$/);
      expect(JSON.stringify(first)).not.toContain(stored.private_seed);
      expect(production.pools[0].poolId).toBe(first.poolId);
      expect(production.pools[0].possession).toEqual(first.possession);
      expect(first.boosterCards.map((p) => p.packId)).toEqual(
        production.boosters
          .filter((p) => production.pools[0].boosterIds.includes(p.packId))
          .map((p) => p.packId),
      );
      expect(
        first.boosterCards.some((p) =>
          production.pools[1].boosterIds.includes(p.packId),
        ),
      ).toBe(false);
      expect(JSON.stringify(first)).not.toMatch(
        /catalogFingerprint|deckHash|seed|snapshot_json/,
      );
      expect(
        db.prepare("SELECT COUNT(*) AS n FROM sealed_participants").get()!.n,
      ).toBe(2);
      db.close();
      service.close();
      service = new SealedSessionService(f);
      expect(stablePreparation(service.get(f.a, first.sessionId))).toEqual(
        stablePreparation(first),
      );
      const secondOwner = service.create(f.b, "request-one", fixed, "runner");
      expect(secondOwner.sessionId).not.toBe(first.sessionId);
      expect(() => service.get(f.a, secondOwner.sessionId)).toThrow(
        "sealed_session_not_found",
      );
      const corrupt = new DatabaseSync(f.dbPath);
      corrupt
        .prepare(
          "UPDATE sealed_sessions SET production_json=? WHERE session_id=?",
        )
        .run("{}", first.sessionId);
      expect(() => service.get(f.a, first.sessionId)).toThrow(
        "sealed_registration_invalid",
      );
      corrupt.close();
    } finally {
      service.close();
      f.auth.close();
      rmSync(f.temp, { recursive: true, force: true });
    }
  });

  it("allows independent variants beyond 50 personal decks, validates size and agenda exactly, freezes and rechecks the registered snapshot", async () => {
    const f = await setup();
    const service = new SealedSessionService(f);
    const library = new AccountDeckService(new SqliteAccountDeckStorage(f));
    try {
      const template = library.listStandards()[0]!;
      for (let i = 0; i < 50; i++)
        await library.copyStandard(f.a, template.standardDeckId, "Quota " + i);
      expect((await library.list(f.a)).quota).toEqual({
        limit: 50,
        used: 50,
        remaining: 0,
      });
      let view = service.create(f.a, "corp-fixed-1", fixed, "corp");
      const valid = corpDeck(view, 45, 18);
      const invalids = [
        [44, 18],
        [45, 17],
        [46, 18],
      ] as const;
      for (const [size, points] of invalids) {
        view = service.createDraft(f.a, view.sessionId, {
          name: `Invalid ${size}/${points}`,
          side: "corp",
          cards: corpDeck(view, size, points),
        });
        const draft = view.drafts.find(
          (d) => d.deck.name === `Invalid ${size}/${points}`,
        )!;
        expect(draft.deck.validationStatus).toBe("invalid");
        expect(() =>
          service.register(f.a, view.sessionId, draft.draftId, draft.version),
        ).toThrow("sealed_deck_invalid");
      }
      view = service.createDraft(f.a, view.sessionId, {
        name: "A",
        side: "corp",
        cards: valid,
      });
      view = service.createDraft(f.a, view.sessionId, {
        name: "B",
        side: "corp",
        cards: valid,
      });
      const a = view.drafts.find((d) => d.deck.name === "A")!,
        b = view.drafts.find((d) => d.deck.name === "B")!;
      expect(a.deck.cards).toEqual(b.deck.cards);
      expect(a.deck.validationStatus).toBe("valid");
      expect(b.deck.validationStatus).toBe("valid");
      expect((await library.list(f.a)).quota.used).toBe(50);
      // Actual saved Sealed draft copying uses the normal personal create path.
      await expect(library.create(f.a, a.deck)).rejects.toMatchObject({
        code: "account_deck_limit_reached",
      });
      expect(service.get(f.a, view.sessionId).drafts).toEqual(view.drafts);
      const existing = (await library.list(f.a)).decks[0]!;
      await library.delete(f.a, existing.cloudDeckId);
      const copy = await library.create(f.a, a.deck);
      expect(copy.deck.cards).toEqual(a.deck.cards);
      expect(copy.deck.name).toBe(a.deck.name);
      expect((await library.list(f.a)).quota.used).toBe(50);
      expect(service.get(f.a, view.sessionId).drafts).toEqual(view.drafts);
      expect(() =>
        service.createDraft(f.a, view.sessionId, {
          name: "wrong side",
          side: "runner",
          cards: runnerDeck(view),
        }),
      ).toThrow("sealed_side_not_required");
      expect(() =>
        service.register(f.b, view.sessionId, a.draftId, a.version),
      ).toThrow("sealed_session_not_found");
      expect(() =>
        service.register(f.a, view.sessionId, a.draftId, a.version + 1),
      ).toThrow("sealed_version_conflict");
      view = service.register(f.a, view.sessionId, a.draftId, a.version);
      expect(view.status).toBe("registered");
      expect(view.registrations).toEqual([
        { side: "corp", draftId: a.draftId, draftVersion: 1 },
      ]);
      const frozen = service.registrationsForStart(f.a, view.sessionId).corp!;
      expect(frozen.validation.ok).toBe(true);
      expect(frozen.validation.totalCards).toBe(45);
      expect(frozen.validation.agendaPoints).toBe(18);
      expect(service.prepareForStart(f.a, view.sessionId)).toMatchObject({
        initialSide: "corp",
        registeredDecks: { corp: frozen },
      });
      expect(() =>
        service.register(f.a, view.sessionId, b.draftId, b.version),
      ).toThrow("sealed_registration_locked");
      view = service.updateDraft(f.a, view.sessionId, a.draftId, a.version, {
        name: "edited",
        side: "corp",
        cards: [],
      });
      expect(view.drafts.find((d) => d.draftId === a.draftId)?.deck.name).toBe(
        "edited",
      );
      expect(service.registrationsForStart(f.a, view.sessionId).corp).toEqual(
        frozen,
      );
      expect(() =>
        service.updateDraft(f.a, view.sessionId, a.draftId, a.version, {
          name: "stale",
          side: "corp",
          cards: valid,
        }),
      ).toThrow("sealed_version_conflict");
      const db = new DatabaseSync(f.dbPath);
      const altered = { ...frozen, deckHash: "manipulated" };
      db.prepare(
        "UPDATE sealed_registrations SET snapshot_json=? WHERE session_id=?",
      ).run(JSON.stringify(altered), view.sessionId);
      expect(() => service.registrationsForStart(f.a, view.sessionId)).toThrow(
        "sealed_registration_invalid",
      );
      db.close();
    } finally {
      service.close();
      library.close();
      f.auth.close();
      rmSync(f.temp, { recursive: true, force: true });
    }
  });

  it("rejects foreign drafts, unknown/unowned/wrong-side cards, aggregate overages and requires both registered sides for a swap", async () => {
    const f = await setup();
    const service = new SealedSessionService(f);
    try {
      let first = service.create(f.a, "swap-test-1", both, "corp");
      const other = service.create(f.b, "other-test-1", fixed, "corp");
      const corp = corpDeck(first, 45, 18),
        runner = runnerDeck(first);
      const [owned] = corp;
      const actual = first.possession.find((c) => c.cardId === owned!.cardId)!;
      const unowned = [...facts.values()].find(
        (c) =>
          c.side === "corp" &&
          c.setId === "originalset-v1" &&
          !first.possession.some((p) => p.cardId === c.cardId),
      )!;
      const wrong = runner[0]!;
      for (const [cards, error] of [
        [[{ cardId: 99999999, quantity: 1 }], "sealed_card_not_owned"],
        [[{ cardId: unowned.cardId, quantity: 1 }], "sealed_card_not_owned"],
        [[wrong], "sealed_card_wrong_side"],
        [
          [
            { cardId: actual.cardId, quantity: actual.quantity },
            { cardId: actual.cardId, quantity: 1 },
          ],
          "sealed_quantity_exceeded",
        ],
        [
          [{ cardId: actual.cardId, quantity: 1, printingId: "not-dealt" }],
          "sealed_printing_not_owned",
        ],
      ] as const)
        expect(() =>
          service.createDraft(f.a, first.sessionId, {
            name: "invalid",
            side: "corp",
            cards: [...cards],
          }),
        ).toThrow(error);
      first = service.createDraft(f.a, first.sessionId, {
        name: "Corp",
        side: "corp",
        cards: corp,
      });
      first = service.createDraft(f.a, first.sessionId, {
        name: "Runner",
        side: "runner",
        cards: runner,
      });
      const a = first.drafts.find((d) => d.deck.side === "corp")!,
        b = first.drafts.find((d) => d.deck.side === "runner")!;
      expect(() =>
        service.register(f.b, other.sessionId, a.draftId, a.version),
      ).toThrow("sealed_draft_not_found");
      first = service.register(f.a, first.sessionId, a.draftId, a.version);
      expect(first.status).toBe("building");
      expect(() => service.registrationsForStart(f.a, first.sessionId)).toThrow(
        "sealed_registration_invalid",
      );
      first = service.register(f.a, first.sessionId, b.draftId, b.version);
      expect(first.status).toBe("registered");
      expect(
        Object.keys(service.registrationsForStart(f.a, first.sessionId)).sort(),
      ).toEqual(["corp", "runner"]);
    } finally {
      service.close();
      f.auth.close();
      rmSync(f.temp, { recursive: true, force: true });
    }
  });

  it("aggregates legitimate printing rows under the same canonical ID", () => {
    const card = {
      cardId: 432,
      printingId: "first",
      setId: "originalset-v1" as const,
      side: "corp" as const,
      rarity: "vital" as const,
    };
    const owned = [card, { ...card, printingId: "second" }];
    expect(
      validateSealedOwnership(
        [
          { cardId: 432, quantity: 1, printingId: "first" },
          { cardId: 432, quantity: 1, printingId: "second" },
        ],
        "corp",
        owned,
      ),
    ).toEqual([{ cardId: 432, quantity: 2 }]);
    expect(() =>
      validateSealedOwnership(
        [
          { cardId: 432, quantity: 2, printingId: "first" },
          { cardId: 432, quantity: 1, printingId: "second" },
        ],
        "corp",
        owned,
      ),
    ).toThrow("sealed_quantity_exceeded");
  });

  it("exposes only authenticated HTTP preparation, rejects forged registration and creates one session under simultaneous requests", async () => {
    const f = await setup();
    const service = new SealedSessionService(f);
    const handle = createNetgridHttpServer(
      new MultiplayerService(new InMemoryMatchStorage(), {
        tokenSalt: "sealed-s2-match",
      }),
      {
        deploymentConfig: loadDeploymentConfig({} as NodeJS.ProcessEnv),
        accountAuth: f.auth,
        sealedSessions: service,
      },
    );
    try {
      await new Promise<void>((resolve) =>
        handle.server.listen(0, "127.0.0.1", resolve),
      );
      const address = handle.server.address();
      if (!address || typeof address === "string")
        throw new Error("Missing isolated server port");
      const base = `http://127.0.0.1:${address.port}`;
      const login = async (loginName: string, password: string) => {
        const r = await fetch(base + "/api/account/login", {
          method: "POST",
          headers: { origin: ORIGIN, "content-type": "application/json" },
          body: JSON.stringify({ loginName, password }),
        });
        expect(r.status).toBe(200);
        const p = (await r.json()) as { csrfToken: string };
        return {
          cookie: r.headers.get("set-cookie")!.split(";")[0]!,
          origin: ORIGIN,
          "content-type": "application/json",
          "x-netgrid-csrf": p.csrfToken,
        };
      };
      const a = await login("alpha", PASS_A),
        b = await login("beta", PASS_B);
      const request = (
        path: string,
        method: string,
        headers: Record<string, string>,
        body?: unknown,
      ) =>
        fetch(base + path, {
          method,
          headers,
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
      const path = "/api/account/sealed";
      expect((await request(path, "GET", {})).status).toBe(401);
      const body = {
        requestId: "http-concurrent-1",
        initialSide: "corp",
        recipe: fixed,
      };
      expect(
        (await request(path, "POST", { ...a, "x-netgrid-csrf": "wrong" }, body))
          .status,
      ).toBe(403);
      const preview = await request(path + "/preview", "POST", a, {
        recipe: fixed,
      });
      expect(preview.status).toBe(200);
      const pair = await Promise.all([
        request(path, "POST", a, body),
        request(path, "POST", a, body),
      ]);
      expect(pair.map((r) => r.status)).toEqual([201, 201]);
      const [first, again] = await Promise.all(
        pair.map((r) => r.json() as Promise<{ session: SealedSessionView }>),
      );
      expect(stablePreparation(first!.session)).toEqual(
        stablePreparation(again!.session),
      );
      const id = first!.session.sessionId,
        ownPath = path + "/" + id;
      expect((await request(ownPath, "GET", b)).status).toBe(404);
      const opened = await request(ownPath, "GET", a);
      expect(opened.status).toBe(200);
      expect(opened.headers.get("cache-control")).toContain("no-store");
      expect(
        stablePreparation(
          ((await opened.json()) as { session: SealedSessionView }).session,
        ),
      ).toEqual(stablePreparation(first!.session));
      expect(
        (await request(path, "POST", a, { ...body, ownerAccountId: f.b }))
          .status,
      ).toBe(400);
      expect(
        (
          await request(path, "POST", a, {
            ...body,
            recipe: {
              ...fixed,
              boosters: [{ setId: 12, revision: "v1", count: 10 }],
            },
          })
        ).status,
      ).toBe(400);
      expect(
        (
          await request(ownPath + "/register", "POST", a, {
            draftId: "forged",
            expectedVersion: 1,
            snapshot: {},
          })
        ).status,
      ).toBe(400);
      const created = await request(ownPath + "/drafts", "POST", a, {
        draft: {
          name: "HTTP Corp",
          side: "corp",
          cards: corpDeck(first!.session, 45, 18),
        },
      });
      expect(created.status).toBe(201);
      const draft = ((await created.json()) as { session: SealedSessionView })
        .session.drafts[0]!;
      const registrations = await Promise.all([
        request(ownPath + "/register", "POST", a, {
          draftId: draft.draftId,
          expectedVersion: draft.version,
        }),
        request(ownPath + "/register", "POST", a, {
          draftId: draft.draftId,
          expectedVersion: draft.version,
        }),
      ]);
      expect(registrations.map((r) => r.status)).toEqual([200, 200]);
      expect(
        ((await registrations[0]!.json()) as { session: SealedSessionView })
          .session.registrations,
      ).toHaveLength(1);
      const sealedStart = await request("/api/matches", "POST", a, {
        hostSide: "corp",
        sealedSessionId: id,
      });
      expect(sealedStart.status).toBe(400);
      const constructed = await request(
        "/api/matches",
        "POST",
        { "content-type": "application/json", origin: ORIGIN },
        { hostSide: "runner" },
      );
      expect(constructed.status).toBe(201);
    } finally {
      await handle.close();
      rmSync(f.temp, { recursive: true, force: true });
    }
  }, 20000);
});

describe("Sealed S5 persistent build clocks and round snapshots", () => {
  const syncSettings = {
    timing: "sync",
    initialMinutes: 30,
    deckChange: false,
    betweenMinutes: 10,
    allowFallback: false,
    matchFormat: "rules_match",
  } as const;
  const swapSettings = {
    ...syncSettings,
    deckChange: true,
    allowFallback: true,
    matchFormat: "two_game_side_swap",
    gamesPlanned: 4,
  } as const;

  it("withholds both pools until joint begin, persists one deadline, and freezes selected valid drafts at cutoff", async () => {
    const f = await setup();
    let now = Date.parse("2026-12-27T18:00:00Z");
    let service = new SealedSessionService({ ...f, nowMs: () => now });
    try {
      const proposal = service.proposePvp(
        f.a,
        "s5-clock-one",
        fixed,
        "corp",
        syncSettings,
      );
      expect(proposal.buildSettings).toEqual(syncSettings);
      expect(() =>
        service.acceptPvp(f.b, proposal.proposalId, fixed, "corp", {
          ...syncSettings,
          initialMinutes: 45,
        }),
      ).toThrow("sealed_request_conflict");
      const b = service.acceptPvp(
        f.b,
        proposal.proposalId,
        fixed,
        "corp",
        syncSettings,
      );
      const id = b.sessionId;
      const hidden = service.get(f.a, id);
      expect(hidden.build).toMatchObject({
        state: "waiting",
        poolVisible: false,
      });
      for (const v of [hidden, b]) {
        expect(v.poolId).toBe("");
        expect(v.possession).toEqual([]);
        expect(v.boosterCards).toEqual([]);
        expect(v.vitalPack).toBeNull();
      }
      expect(() =>
        service.createDraft(f.a, id, {
          name: "too soon",
          side: "corp",
          cards: [],
        }),
      ).toThrow("sealed_build_not_started");
      expect(() => service.updateBuild(f.a, id, { action: "begin" })).toThrow(
        "sealed_pvp_not_ready",
      );
      expect(service.get(f.a, id).build?.poolVisible).toBe(false);
      now += 120_000;
      service.close();
      service = new SealedSessionService({ ...f, nowMs: () => now });
      const visibleB = service.beginTogether(f.b, id, null);
      const visibleA = service.get(f.a, id);
      expect(visibleB.build?.deadlineAt).toBe(
        new Date(now + 30 * 60_000).toISOString(),
      );
      expect(visibleA.build?.deadlineAt).toBe(visibleB.build?.deadlineAt);
      expect(visibleA.possession.length).toBeGreaterThan(0);
      expect(visibleB.poolId).not.toBe(visibleA.poolId);
      const deadline = Date.parse(visibleA.build!.deadlineAt!);
      for (const [owner, v, side] of [
        [f.a, visibleA, "corp"],
        [f.b, visibleB, "runner"],
      ] as const) {
        const d = service.createDraft(owner, id, {
          name: "chosen",
          side,
          cards: side === "corp" ? corpDeck(v, 45, 18) : runnerDeck(v),
        }).drafts[0]!;
        service.updateBuild(owner, id, {
          action: "select",
          draftId: d.draftId,
          expectedVersion: d.version,
        });
      }
      now += 1000;
      expect(
        service.updateBuild(f.a, id, { action: "begin" }).build?.deadlineAt,
      ).toBe(new Date(deadline).toISOString());
      now = deadline;
      service.close();
      service = new SealedSessionService({ ...f, nowMs: () => now });
      const finished = service.get(f.b, id);
      expect(finished.build).toMatchObject({
        state: "frozen",
        ownReady: true,
        opponentReady: true,
      });
      const first = service.preparePvpStart(f.a, id),
        second = service.preparePvpStart(f.b, id);
      expect(first.matchId).toBe(second.matchId);
      expect(first.corp.validation.agendaPoints).toBe(18);
      expect(first.runner.validation.totalCards).toBe(45);
      expect(() =>
        service.createDraft(f.a, id, { name: "late", side: "corp", cards: [] }),
      ).toThrow("sealed_registration_locked");
    } finally {
      service.close();
      f.auth.close();
      rmSync(f.temp, { recursive: true, force: true });
    }
  });

  it("invalid chosen drafts block expiry admission, and only matching consent extends once or cancels", async () => {
    const f = await setup();
    let now = Date.parse("2026-12-27T18:00:00Z");
    const service = new SealedSessionService({ ...f, nowMs: () => now });
    try {
      const id = service.proposePvp(
        f.a,
        "s5-extend",
        fixed,
        "corp",
        syncSettings,
      ).proposalId;
      service.acceptPvp(f.b, id, fixed, "corp", syncSettings);
      service.beginTogether(f.a, id, null);
      const invalid = service.createDraft(f.a, id, {
        name: "incomplete",
        side: "corp",
        cards: [],
      }).drafts[0]!;
      service.updateBuild(f.a, id, {
        action: "select",
        draftId: invalid.draftId,
        expectedVersion: invalid.version,
      });
      now += 30 * 60_000;
      expect(service.get(f.a, id).build?.state).toBe("expired");
      expect(() => service.preparePvpStart(f.a, id)).toThrow(
        "sealed_pvp_not_ready",
      );
      expect(() =>
        service.updateDraft(f.a, id, invalid.draftId, invalid.version, {
          name: "late",
          side: "corp",
          cards: [],
        }),
      ).toThrow("sealed_build_expired");
      expect(
        service.updateBuild(f.a, id, { action: "extend", minutes: 15 }).build
          ?.state,
      ).toBe("expired");
      expect(
        service.updateBuild(f.b, id, { action: "extend", minutes: 45 }).build
          ?.state,
      ).toBe("expired");
      const extended = service.updateBuild(f.b, id, {
        action: "extend",
        minutes: 15,
      });
      expect(extended.build?.state).toBe("building");
      expect(extended.build?.deadlineAt).toBe(
        new Date(now + 15 * 60_000).toISOString(),
      );
      expect(() =>
        service.updateBuild(f.a, id, { action: "extend", minutes: 15 }),
      ).toThrow("sealed_registration_locked");
      const requested = service.updateBuild(f.a, id, { action: "cancel" });
      expect(requested.build).toMatchObject({
        state: "building",
        ownCancelRequested: true,
      });
      expect(requested.build?.opponentCancelRequested).toBeUndefined();
      const peer = service.get(f.b, id);
      expect(peer.build).toMatchObject({
        state: "building",
        opponentCancelRequested: true,
      });
      expect(peer.build?.ownCancelRequested).toBeUndefined();
      expect(peer.build?.deadlineAt).toBe(requested.build?.deadlineAt);
      expect(service.list(f.a)).toHaveLength(1);
      expect(service.list(f.b)).toHaveLength(1);
      const cancelled = service.updateBuild(f.b, id, { action: "cancel" });
      expect(cancelled.build).toMatchObject({
        state: "cancelled",
        poolVisible: false,
      });
      expect(cancelled.possession).toEqual([]);
      for (const account of [f.a, f.b]) {
        expect(service.encounters.count(account, now).used).toBe(0);
        expect(service.list(account)).toEqual([]);
        expect(() => service.get(account, id)).toThrow("encounter_expired");
      }
    } finally {
      service.close();
      f.auth.close();
      rmSync(f.temp, { recursive: true, force: true });
    }
  });

  it("keeps a fixed asynchronous series unchanged and supports a solo side-swap without a second bot build after start", async () => {
    const f = await setup();
    let now = Date.parse("2026-12-27T18:00:00Z");
    let service = new SealedSessionService({ ...f, nowMs: () => now });
    try {
      const fixedSettings = {
        ...syncSettings,
        timing: "async" as const,
        matchFormat: "fixed_pairing_repeat" as const,
        gamesPlanned: 2 as const,
      };
      const id = service.proposePvp(
        f.a,
        "s5-fixed-series",
        fixed,
        "corp",
        fixedSettings,
      ).proposalId;
      service.acceptPvp(f.b, id, fixed, "corp", fixedSettings);
      for (const owner of [f.a, f.b]) {
        let v = service.get(owner, id),
          side = v.initialSide;
        expect(v.build).toMatchObject({ state: "building", poolVisible: true });
        expect(v.build?.deadlineAt).toBeUndefined();
        v = service.createDraft(owner, id, {
          name: "fixed",
          side,
          cards: side === "corp" ? corpDeck(v, 45, 18) : runnerDeck(v),
        });
        const d = v.drafts[0]!;
        service.register(owner, id, d.draftId, d.version);
      }
      const initial = service.preparePvpStart(f.a, id);
      service.encounters.markActive(id, now, initial.matchId);
      service.openNextRound(id, initial.matchId, "corp");
      expect(service.get(f.a, id).build).toMatchObject({
        state: "frozen",
        nextSide: "corp",
      });
      expect(() =>
        service.createDraft(f.a, id, {
          name: "prohibited",
          side: "corp",
          cards: [],
        }),
      ).toThrow("sealed_registration_locked");
      const next = service.prepareNextRound(id, initial.matchId, "corp");
      expect(next.runner).toEqual(initial.runner);
      expect(next.corp).toEqual(initial.corp);
      expect(service.recoverNextRound(id, initial.matchId, "corp")).toEqual(
        next,
      );
      expect(() =>
        service.recoverNextRound(id, initial.matchId, "runner"),
      ).toThrow("sealed_registration_invalid");
      service.encounters.release(id, now);

      const soloSettings = {
        ...swapSettings,
        deckChange: false,
        allowFallback: false,
        gamesPlanned: 2 as const,
      };
      let v = service.create(f.a, "s5-solo-swap", both, "runner", soloSettings);
      v = service.beginTogether(f.a, v.sessionId, null);
      expect(v.build?.deadlineAt).toBe(
        new Date(now + 30 * 60_000).toISOString(),
      );
      for (const side of ["corp", "runner"] as const) {
        v = service.createDraft(f.a, v.sessionId, {
          name: side,
          side,
          cards: side === "corp" ? corpDeck(v, 45, 18) : runnerDeck(v),
        });
        const d = v.drafts.find((x) => x.deck.name === side)!;
        v = service.register(f.a, v.sessionId, d.draftId, d.version);
      }
      const solo = service.prepareSoloStart(f.a, v.sessionId, "maestro");
      const db = new DatabaseSync(f.dbPath);
      const frozenBot = db
        .prepare(
          "SELECT snapshot_json FROM sealed_bot_side_snapshots WHERE session_id=? AND side='runner'",
        )
        .get(v.sessionId) as { snapshot_json: string };
      expect(frozenBot).toBeDefined();
      db.close();
      service.encounters.markActive(v.sessionId, now, solo.matchId);
      service.close();
      service = new SealedSessionService({ ...f, nowMs: () => now });
      service.openNextRound(v.sessionId, solo.matchId, "corp");
      const swapped = service.prepareNextRound(
        v.sessionId,
        solo.matchId,
        "corp",
      );
      expect(swapped.runner).toEqual(JSON.parse(frozenBot.snapshot_json));
      expect(swapped.corp).toEqual(
        service.registrationsForStart(f.a, v.sessionId).corp,
      );
    } finally {
      service.close();
      f.auth.close();
      rmSync(f.temp, { recursive: true, force: true });
    }
  });

  it("retains both immutable side registrations, allows only next-side switch and accepted deadline fallback across restart", async () => {
    const f = await setup();
    let now = Date.parse("2026-12-27T18:00:00Z");
    let service = new SealedSessionService({ ...f, nowMs: () => now });
    try {
      const id = service.proposePvp(
        f.a,
        "s5-four-rounds",
        both,
        "corp",
        swapSettings,
      ).proposalId;
      service.acceptPvp(f.b, id, both, "corp", swapSettings);
      service.beginTogether(f.a, id, null);
      for (const owner of [f.a, f.b]) {
        let v = service.get(owner, id);
        for (const side of ["corp", "runner"] as const) {
          v = service.createDraft(owner, id, {
            name: side + " original",
            side,
            cards: side === "corp" ? corpDeck(v, 45, 18) : runnerDeck(v),
          });
          const d = v.drafts.find((x) => x.deck.name === side + " original")!;
          v = service.register(owner, id, d.draftId, d.version);
        }
      }
      const initial = service.preparePvpStart(f.a, id);
      const oldGuestCorp = initial.participants[1].registeredDecks.corp!;
      service.encounters.markActive(id, now, initial.matchId);
      service.openNextRound(id, initial.matchId, "runner");
      expect(service.get(f.a, id).build).toMatchObject({
        state: "waiting",
        nextSide: "runner",
      });
      expect(() =>
        service.prepareNextRound(id, initial.matchId, "runner"),
      ).toThrow("sealed_pvp_not_ready");
      service.beginTogether(f.a, id, initial.matchId);
      let v = service.get(f.a, id);
      expect(() =>
        service.createDraft(f.a, id, {
          name: "wrong",
          side: "corp",
          cards: [],
        }),
      ).toThrow("sealed_side_not_required");
      v = service.createDraft(f.a, id, {
        name: "new runner",
        side: "runner",
        cards: runnerDeck(v),
      });
      const draft = v.drafts.find((d) => d.deck.name === "new runner")!;
      service.updateBuild(f.a, id, {
        action: "select",
        draftId: draft.draftId,
        expectedVersion: draft.version,
      });
      now += 10 * 60_000;
      service.close();
      service = new SealedSessionService({ ...f, nowMs: () => now });
      const next = service.prepareNextRound(id, initial.matchId, "runner");
      expect(next.corp).toEqual(oldGuestCorp);
      expect(next.runner.sourceDeckId).toBe(draft.draftId);
      expect(next.runner).not.toEqual(
        initial.participants[0].registeredDecks.runner,
      );
      expect(service.prepareNextRound(id, initial.matchId, "runner")).toEqual(
        next,
      );
      service.confirmNextRoundCreated(id, initial.matchId, next.matchId);
      service.encounters.bindNextMatch(id, initial.matchId, next.matchId, now);
      expect(service.prepareNextRound(id, initial.matchId, "runner")).toEqual(
        next,
      );
      service.openNextRound(id, next.matchId, "corp");
      service.updateBuild(f.a, id, { action: "postpone" });
      expect(service.get(f.a, id).build?.postponeAgreed).toBe(false);
      service.updateBuild(f.b, id, { action: "postpone" });
      expect(service.get(f.a, id).build?.postponeAgreed).toBe(true);
      service.confirmRoundPostponed(id, next.matchId);
      now += 6 * 60_000;
      service.close();
      service = new SealedSessionService({ ...f, nowMs: () => now });
      expect(service.get(f.a, id).build).toMatchObject({
        state: "building",
        postponed: true,
        nextSide: "corp",
      });
      expect(service.get(f.a, id).build?.deadlineAt).toBeUndefined();
      for (const owner of [f.a, f.b]) {
        const v = service.get(owner, id),
          d = v.drafts.find((x) => x.deck.side === v.build?.nextSide)!;
        service.register(owner, id, d.draftId, d.version);
      }
      const third = service.prepareNextRound(id, next.matchId, "corp");
      expect(third.corp).toEqual(initial.participants[0].registeredDecks.corp);
      expect(third.runner).toEqual(
        initial.participants[1].registeredDecks.runner,
      );
      expect(initial.runner).toEqual(
        initial.participants[1].registeredDecks.runner,
      );
      service.confirmNextRoundCreated(id, next.matchId, third.matchId);
      service.encounters.bindNextMatch(id, next.matchId, third.matchId, now);
      service.openNextRound(id, third.matchId, "runner");
      expect(() => service.beginTogether(f.a, id, next.matchId)).toThrow(
        "sealed_request_conflict",
      );
      service.beginTogether(f.a, id, third.matchId);
      now += 10 * 60_000;
      const fourth = service.prepareNextRound(id, third.matchId, "runner");
      expect(fourth.runner).toEqual(next.runner);
      expect(fourth.corp).toEqual(next.corp);
      expect(service.encounters.count(f.a, now).used).toBe(1);
    } finally {
      service.close();
      f.auth.close();
      rmSync(f.temp, { recursive: true, force: true });
    }
  });
});
