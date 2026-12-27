import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  chooseAiAction,
  type AiDecisionInputWithDeckCapabilities,
} from "@netgrid/ai";
import { assertAiInputIsSideSafe } from "@netgrid/ai/product-simulation";
import { listSealedCardFacts } from "@netgrid/catalog";
import {
  DEFAULT_SEALED_RECIPE,
  type DeckCardEntry,
  type DeckSnapshot,
  type GeneratedSealedPools,
  type SealedSessionView,
} from "@netgrid/decks";
import { hashState, replayEvents } from "@netgrid/engine";
import type { CorpAiVariant, Side } from "@netgrid/shared";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { SqliteAccountStorage } from "./account-session";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import {
  MultiplayerService,
  type CreateMatchResult,
  type StoredMatch,
} from "./multiplayer";
import { SealedSessionService } from "./sealed-sessions";
import { SqliteMatchStorage } from "./storage-sqlite";

const ORIGIN = "http://127.0.0.1:3100";
const PASSWORD = "Synthetic Sealed Solo Passphrase 2026";
const facts = new Map(listSealedCardFacts().map((card) => [card.cardId, card]));
const recipe = {
  ...DEFAULT_SEALED_RECIPE,
  boosters: [
    { setId: "originalset-v1" as const, revision: "v1" as const, count: 16 },
  ],
  sides: "fixed" as const,
};

function entries(ids: readonly number[]): DeckCardEntry[] {
  const count = new Map<number, number>();
  for (const id of ids) count.set(id, (count.get(id) ?? 0) + 1);
  return [...count]
    .sort(([a], [b]) => a - b)
    .map(([cardId, quantity]) => ({ cardId, quantity }));
}

function tally(cards: readonly DeckCardEntry[]): DeckCardEntry[] {
  const count = new Map<number, number>();
  for (const { cardId, quantity } of cards)
    count.set(cardId, (count.get(cardId) ?? 0) + quantity);
  return [...count]
    .sort(([a], [b]) => a - b)
    .map(([cardId, quantity]) => ({ cardId, quantity }));
}

/** Independently construct a legal human list from the actually dealt copies.
 * This intentionally does not use or mock the tested Bot deckbuilder. */
function humanDeck(view: SealedSessionView, side: Side): DeckCardEntry[] {
  const available = view.possession.flatMap(({ cardId, quantity }) =>
    facts.get(cardId)?.side === side
      ? Array.from({ length: quantity }, () => cardId)
      : [],
  );
  if (side === "runner") {
    expect(available.length).toBeGreaterThanOrEqual(45);
    return entries(available.slice(0, 45));
  }
  const sums = new Map<number, number[]>([[0, []]]);
  for (const id of available) {
    const card = facts.get(id)!;
    if (card.type !== "agenda") continue;
    const points = card.agendaPoints!;
    for (const [sum, ids] of [...sums])
      if (sum + points <= 18 && !sums.has(sum + points))
        sums.set(sum + points, [...ids, id]);
  }
  const agendas = sums.get(18);
  if (!agendas)
    throw new Error("Synthetic dealt pool cannot supply 18 agenda points");
  const filler = available.filter((id) => facts.get(id)?.type !== "agenda");
  const ids = [...agendas, ...filler.slice(0, 45 - agendas.length)];
  expect(ids).toHaveLength(45);
  return entries(ids);
}

function assertPossession(
  snapshot: DeckSnapshot,
  pool: GeneratedSealedPools["pools"][number],
) {
  const owned = new Map(
    pool.possession.map((card) => [card.cardId, card.quantity]),
  );
  expect(snapshot.immutable).toBe(true);
  expect(snapshot.validation.ok).toBe(true);
  expect(
    snapshot.cards.reduce((total, card) => total + card.quantity, 0),
  ).toBeGreaterThanOrEqual(45);
  if (snapshot.side === "corp")
    expect(snapshot.validation.agendaPoints).toBeGreaterThanOrEqual(18);
  for (const card of tally(snapshot.cards)) {
    expect(facts.get(card.cardId)?.side).toBe(snapshot.side);
    expect(owned.get(card.cardId) ?? 0).toBeGreaterThanOrEqual(card.quantity);
  }
}

/** Inspect only privileged synthetic match storage for the admission proof.
 * No private game-state or deck inputs are submitted over HTTP. */
function actualCards(record: StoredMatch, side: Side): DeckCardEntry[] {
  const state = record.gameState;
  const identity = state[side].identity;
  return entries(
    Object.values(state.cardInstances)
      .filter((card) => card.owner === side && card.instanceId !== identity)
      .map((card) => card.definitionId),
  );
}

async function fixture() {
  const temp = mkdtempSync(join(tmpdir(), "netgrid-sealed-s3-"));
  const dbPath = join(temp, "isolated.sqlite");
  const auth = new AccountAuthService(new SqliteAccountStorage({ dbPath }), {
    tokenSalt: "sealed-s3-account-synthetic",
    passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
  });
  const a = await auth.bootstrapAdmin({
    loginName: "solo",
    displayName: "Solo",
    password: PASSWORD,
  });
  const sealed = new SealedSessionService({ dbPath });
  const matchDbPath = join(temp, "matches.sqlite");
  const backupDir = join(temp, "match-backups");
  const storage = new SqliteMatchStorage({ dbPath: matchDbPath, backupDir });
  const inputs: Array<{
    side: Side;
    profileId: string;
    cards: DeckCardEntry[] | undefined;
    safe: boolean;
    inputJson: string;
  }> = [];
  const service = new MultiplayerService(storage, {
    tokenSalt: "sealed-s3-match-synthetic",
    chooseAiAction: (...args) => {
      const input = args[0] as AiDecisionInputWithDeckCapabilities;
      inputs.push({
        side: input.side,
        profileId: input.profileId,
        cards: input.ownDeckSnapshot?.cards.map(({ cardId, quantity }) => ({
          cardId,
          quantity,
        })),
        safe: assertAiInputIsSideSafe(input),
        inputJson: JSON.stringify(input),
      });
      return chooseAiAction(...args);
    },
  });
  const handle = createNetgridHttpServer(service, {
    deploymentConfig: loadDeploymentConfig({} as NodeJS.ProcessEnv),
    accountAuth: auth,
    sealedSessions: sealed,
  });
  await new Promise<void>((resolve) =>
    handle.server.listen(0, "127.0.0.1", resolve),
  );
  const address = handle.server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing isolated server port");
  const base = `http://127.0.0.1:${address.port}`;
  const login = await fetch(base + "/api/account/login", {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ loginName: "solo", password: PASSWORD }),
  });
  expect(login.status).toBe(200);
  const credentials = (await login.json()) as { csrfToken: string };
  const headers = {
    cookie: login.headers.get("set-cookie")!.split(";")[0]!,
    origin: ORIGIN,
    "content-type": "application/json",
    "x-netgrid-csrf": credentials.csrfToken,
  };
  const request = (
    path: string,
    method: string,
    body?: unknown,
    requestHeaders: Record<string, string> = headers,
  ) =>
    fetch(base + path, {
      method,
      headers: requestHeaders,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  async function session(response: Response, status: number) {
    const body = await response.text();
    expect(response.status, body).toBe(status);
    return (JSON.parse(body) as { session: SealedSessionView }).session;
  }
  return {
    storage,
    service,
    sealed,
    inputs,
    request,
    session,
    headers,
    dbPath,
    matchDbPath,
    backupDir,
    accountId: a.account.accountId,
    close: async () => {
      await handle.close();
      rmSync(temp, { recursive: true, force: true });
    },
  };
}

function privateRows(dbPath: string, sessionId: string, botSide: Side) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const row = db
      .prepare(
        "SELECT production_json,private_seed FROM sealed_sessions WHERE session_id=?",
      )
      .get(sessionId) as { production_json: string; private_seed: string };
    const bots = db
      .prepare(
        "SELECT side,pool_id,builder_version,match_id,corp_variant,snapshot_json FROM sealed_bot_registrations WHERE session_id=? AND side=?",
      )
      .all(sessionId, botSide) as unknown as Array<{
      side: Side;
      pool_id: string;
      builder_version: string;
      match_id: string;
      corp_variant: string;
      snapshot_json: string;
    }>;
    const humans = db
      .prepare(
        "SELECT side,pool_id,snapshot_json FROM sealed_registrations WHERE session_id=? AND slot=0",
      )
      .all(sessionId) as unknown as Array<{
      side: Side;
      pool_id: string;
      snapshot_json: string;
    }>;
    expect(bots).toHaveLength(1);
    expect(humans).toHaveLength(1);
    return {
      production: JSON.parse(row.production_json) as GeneratedSealedPools,
      privateSeed: row.private_seed,
      bot: {
        ...bots[0]!,
        snapshot: JSON.parse(bots[0]!.snapshot_json) as DeckSnapshot,
      },
      human: {
        ...humans[0]!,
        snapshot: JSON.parse(humans[0]!.snapshot_json) as DeckSnapshot,
      },
    };
  } finally {
    db.close();
  }
}

function opposite(side: Side): Side {
  return side === "runner" ? "corp" : "runner";
}

async function start(
  f: Awaited<ReturnType<typeof fixture>>,
  body: Record<string, unknown>,
) {
  const response = await f.request("/api/matches", "POST", body);
  const raw = await response.text();
  expect(response.status, raw).toBe(201);
  return { created: JSON.parse(raw) as CreateMatchResult, raw };
}

async function completeMulligan(
  f: Awaited<ReturnType<typeof fixture>>,
  created: CreateMatchResult,
) {
  const side = created.hostSide,
    token = created.hostSessionToken;
  let advancedBot = false;
  for (let steps = 0; steps < 8; steps++) {
    const payload = await f.service.bootstrap(created.matchId, side, token);
    if ("error" in payload) throw new Error(payload.error.code);
    const view = payload.playerView;
    if (view.pendingChoice?.source === "setup.mulligan") {
      const offer = view.legalActions.find((a) => a.type === "resolve_choice");
      if (!offer) throw new Error("Native mulligan offer missing");
      const kept = await f.service.submitAction({
        matchId: created.matchId,
        side,
        sessionToken: token,
        actionId: offer.actionId,
        clientKnownMatchVersion: payload.matchVersion,
        clientKnownStateVersion: view.stateVersion,
        idempotencyKey: "sealed-keep-" + steps,
        selectedChoices: {
          choiceId: view.pendingChoice.choiceId,
          selectedOptionIds: ["keep"],
        },
      });
      if (!kept.ok) throw new Error(kept.error.code);
    } else if (view.activeSide !== side) {
      const response = await f.request(
        `/api/matches/${created.matchId}/ai-advance`,
        "POST",
        {
          side,
          sessionToken: token,
          mode: "single_step",
        },
      );
      const raw = await response.text();
      expect(response.status, raw).toBe(200);
      expect(JSON.parse(raw).ok).toBe(true);
      advancedBot = true;
      break;
    } else if (view.pendingChoice?.source === "discard_phase") {
      const choice = view.pendingChoice;
      const offer = view.legalActions.find(
        (action) => action.type === "resolve_choice",
      );
      if (!offer) throw new Error("Native discard offer missing");
      const discarded = await f.service.submitAction({
        matchId: created.matchId,
        side,
        sessionToken: token,
        actionId: offer.actionId,
        clientKnownMatchVersion: payload.matchVersion,
        clientKnownStateVersion: view.stateVersion,
        idempotencyKey: "sealed-discard-" + steps,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: choice.options
            .slice(0, choice.minSelections)
            .map((option) => option.id),
        },
      });
      if (!discarded.ok) throw new Error(discarded.error.code);
    } else {
      const action =
        view.legalActions.find((offer) => offer.type === "mandatory_draw") ??
        view.legalActions.find((offer) => offer.type === "end_turn");
      if (!action) break;
      const applied = await f.service.submitAction({
        matchId: created.matchId,
        side,
        sessionToken: token,
        actionId: action.actionId,
        clientKnownMatchVersion: payload.matchVersion,
        clientKnownStateVersion: view.stateVersion,
        idempotencyKey: "sealed-native-" + steps,
      });
      if (!applied.ok) throw new Error(applied.error.code);
    }
  }
  const final = await f.storage.load(created.matchId);
  if (!final) throw new Error("Missing match after native progression");
  expect(final.gameState.setup?.status).toBe("complete");
  expect(advancedBot).toBe(true);
  return final;
}

/** Optional bounded actual game with a deliberately passive simulated human.
 * The player acts only from authenticated PlayerView/LegalActions, the live
 * server Bot executes the other side. Not a human observation or balance test. */
async function playPassiveRunnerToConclusion(
  f: Awaited<ReturnType<typeof fixture>>,
  created: CreateMatchResult,
) {
  const side = "runner" as const,
    token = created.hostSessionToken;
  const before = await f.storage.load(created.matchId);
  if (!before) throw new Error("Missing start for automated game");
  for (let step = 0; step < 300; step++) {
    const record = await f.storage.load(created.matchId);
    if (!record) throw new Error("Missing automated game");
    if (record.gameState.winner) {
      expect(record.match.status).toBe("finished");
      const replay = replayEvents(
        before.gameState,
        record.gameState.eventLog.filter(
          (e) => e.stateVersionAfter > before.gameState.stateVersion,
        ),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(record.gameState));
      console.log(
        "SEALED_S3_NATIVE_AUTOMATED",
        JSON.stringify({
          humanSimulation: "passive Runner (authenticated legal offers only)",
          bot: "OldBoy",
          profile: record.match.aiControllers?.corp?.profileId,
          winner: record.gameState.winner,
          actions: record.gameState.stateVersion,
          turns: record.gameState.turnSerial,
          replay: replay.ok,
        }),
      );
      return;
    }
    const payload = await f.service.bootstrap(created.matchId, side, token);
    if ("error" in payload) throw new Error(payload.error.code);
    const view = payload.playerView;
    if (view.activeSide !== side) {
      const result = await f.service.advanceAi({
        matchId: created.matchId,
        side,
        sessionToken: token,
        mode: "until_human",
      });
      if (!result.ok) throw new Error("automated Bot: " + result.error.code);
      continue;
    }
    const choice = view.pendingChoice;
    const legal = view.legalActions;
    const action = choice
      ? legal.find((a) => a.type === "resolve_choice")
      : (legal.find((a) => a.type === "end_turn") ??
        legal.find((a) => a.type === "continue_run") ??
        legal.find((a) => a.type === "jack_out") ??
        legal.find((a) => a.type === "decline_trash") ??
        legal.find((a) => a.type === "gain_credit") ??
        legal.find((a) => a.type === "draw_card"));
    if (!action)
      throw new Error(
        "Passive Runner encountered unsupported native timing " +
          view.timingPoint,
      );
    const selected = choice
      ? choice.source === "setup.mulligan"
        ? ["keep"]
        : choice.options
            .slice(0, choice.minSelections)
            .map((option) => option.id)
      : undefined;
    const result = await f.service.submitAction({
      matchId: created.matchId,
      side,
      sessionToken: token,
      actionId: action.actionId,
      clientKnownMatchVersion: payload.matchVersion,
      clientKnownStateVersion: view.stateVersion,
      idempotencyKey: "sealed-automated-passive-" + step,
      ...(choice && selected
        ? {
            selectedChoices: {
              choiceId: choice.choiceId,
              selectedOptionIds: selected,
            },
          }
        : {}),
    });
    if (!result.ok)
      throw new Error("automated human legal offer: " + result.error.code);
  }
  throw new Error(
    "Automated passive Runner game did not reach a natural end within 300 server steps",
  );
}

describe("Sealed S3 authenticated solo start", () => {
  it("serializes simultaneous starts for one reserved Sealed match before dealing", async () => {
    const f = await fixture();
    try {
      const session = f.sealed.create(f.accountId, "parallel-start", recipe, "runner");
      const draft = f.sealed.createDraft(f.accountId, session.sessionId, {
        name: "Own deck",
        side: "runner",
        cards: humanDeck(session, "runner"),
      }).drafts[0]!;
      f.sealed.register(f.accountId, session.sessionId, draft.draftId, draft.version);
      const solo = f.sealed.prepareSoloStart(f.accountId, session.sessionId, "oldboy");
      const create = () => f.service.createMatch({
        hostSide: "runner",
        humanSide: "runner",
        playMode: "human_vs_ai",
        isPublic: false,
        aiPacingMode: "manual",
        settings: {
          matchFormat: "rules_match",
          cardPool: solo.matchCardPool,
          rulesFormatId: "unlimited",
          agendaPointsToWin: 7,
        },
        sealedSolo: {
          sessionId: solo.sessionId,
          matchId: solo.matchId,
          initialSide: solo.initialSide,
          runner: solo.runner,
          corp: solo.corp,
        },
      });
      const results = await Promise.allSettled([create(), create()]);
      const success = results.filter((result) => result.status === "fulfilled");
      expect(success.length).toBe(1);
      expect(results.find((result) => result.status === "rejected")?.reason?.code)
        .toBe("sealed_start_already_created");
      expect(await f.storage.list()).toHaveLength(1);
      const first = success[0]!.value;
      const resumed = await f.service.bootstrap(first.matchId, first.hostSide, first.hostSessionToken);
      expect("error" in resumed).toBe(false);
    } finally {
      await f.close();
    }
  });
  it.each([
    ["runner", "oldboy", "corp-ai-v0.9-normal", 16],
    ["runner", "maestro", "corp-maestro-v0.1-normal", 16],
    ["corp", "oldboy", "runner-ai-v0.9-normal", 16],
    ["runner", "oldboy", "corp-ai-v0.9-normal", 10],
    ["runner", "oldboy", "corp-ai-v0.9-hard", 10],
  ] as const)(
    "starts human %s with Corp selection %s (%s, %s packs) and plays native Bot actions",
    async (side, variant, profile, packCount) => {
      const f = await fixture();
      try {
        const path = "/api/account/sealed";
        let view = await f.session(
          await f.request(path, "POST", {
            requestId: "native-solo-" + side + "-" + variant + "-" + packCount,
            recipe: {
              ...recipe,
              boosters: [{ ...recipe.boosters[0]!, count: packCount }],
            },
            initialSide: side,
          }),
          201,
        );
        const sessionId = view.sessionId;
        const own = path + "/" + sessionId;
        expect(view.initialSide).toBe(side);
        const body = {
          acquisitionMode: "sealed",
          sealedSessionId: sessionId,
          playMode: "human_vs_ai",
          hostSide: side,
          humanSide: side,
          corpAiVariant: variant satisfies CorpAiVariant,
          // Also exercise the actual web difficulty with the default recipe.
          ...(profile === "corp-ai-v0.9-hard"
            ? { runnerDifficulty: "hard", corpDifficulty: "hard" }
            : {}),
          aiPacingMode: "manual",
          isPublic: false,
          settings: { matchFormat: "rules_match" },
        };
        // A prepared pool or a forged registration is not permission to start.
        const unregistered = await f.request("/api/matches", "POST", body);
        expect(unregistered.status).toBeGreaterThanOrEqual(400);
        expect(await f.storage.list()).toHaveLength(0);
        const cards = humanDeck(view, side);
        view = await f.session(
          await f.request(own + "/drafts", "POST", {
            draft: { name: "Synthetic own list", side, cards },
          }),
          201,
        );
        const draft = view.drafts[0]!;
        expect(draft.deck.validationStatus).toBe("valid");
        view = await f.session(
          await f.request(own + "/register", "POST", {
            draftId: draft.draftId,
            expectedVersion: draft.version,
          }),
          200,
        );
        expect(view.status).toBe("registered");

        // Raw request tampering must not be discarded silently before validation.
        for (const forged of [
          { ...body, seed: "forged-game-seed" },
          {
            ...body,
            participantADecks: { runnerDeckSnapshotId: "forged-list" },
          },
          { ...body, aiDeckPolicy: "fixed" },
          { ...body, hostSide: opposite(side), humanSide: opposite(side) },
        ]) {
          const denied = await f.request("/api/matches", "POST", forged);
          const diagnostic = await denied.json();
          expect(denied.status).toBeGreaterThanOrEqual(400);
          expect(diagnostic.error.code).toBe("sealed_request_invalid");
        }
        expect(await f.storage.list()).toHaveLength(0);
        const unauthenticated = await f.request("/api/matches", "POST", body, {
          origin: ORIGIN,
          "content-type": "application/json",
        });
        expect(unauthenticated.status).toBe(401);
        const crossSite = await f.request("/api/matches", "POST", body, {
          ...f.headers,
          "x-netgrid-csrf": "wrong",
        });
        expect(crossSite.status).toBe(403);

        const { created, raw } = await start(f, body);
        const botSide = opposite(side);
        expect(created.hostSide).toBe(side);
        expect(created.mode).toBe(
          side === "runner"
            ? "human_runner_vs_corp_ai"
            : "human_corp_vs_runner_ai",
        );
        expect(created.matchStatus).toBe("active");
        expect(created.joinUrl).toBeUndefined();
        expect(created.playerView?.side).toBe(side);
        const initial = await f.storage.load(created.matchId);
        if (!initial) throw new Error("Missing admitted match");
        expect(initial.sessions).toHaveLength(1);
        expect(initial.match.aiControllers?.[botSide]?.profileId).toBe(profile);
        expect(initial.match.aiControllers?.[side]).toBeUndefined();
        const sealed = privateRows(f.dbPath, sessionId, botSide);
        expect(initial.privateDeckSnapshots).toBeUndefined();
        expect(initial.privateSealedSolo).toMatchObject({
          sessionId,
          matchId: created.matchId,
          initialSide: side,
        });
        expect(initial.privateSealedSolo?.[side]).toEqual(
          sealed.human.snapshot,
        );
        expect(initial.privateSealedSolo?.[botSide]).toEqual(
          sealed.bot.snapshot,
        );
        expect(sealed.bot.builder_version).not.toBe("");
        expect(sealed.bot.match_id).toBe(created.matchId);
        if (botSide === "corp") expect(sealed.bot.corp_variant).toBe(variant);
        expect(sealed.bot.pool_id).toBe(sealed.production.pools[1].poolId);
        expect(sealed.human.pool_id).toBe(sealed.production.pools[0].poolId);
        expect(sealed.human.snapshot.side).toBe(side);
        expect(tally(sealed.human.snapshot.cards)).toEqual(tally(cards));
        assertPossession(sealed.human.snapshot, sealed.production.pools[0]);
        assertPossession(sealed.bot.snapshot, sealed.production.pools[1]);
        expect(actualCards(initial, side)).toEqual(
          tally(sealed.human.snapshot.cards),
        );
        expect(actualCards(initial, botSide)).toEqual(
          tally(sealed.bot.snapshot.cards),
        );
        expect(initial.match.seed).toBeTruthy();
        expect(initial.match.seed).not.toBe(sealed.privateSeed);
        expect(initial.gameState.seed).toBe(initial.match.seed);

        // Real HTTP response is player-side only, not the private sealed record.
        for (const secret of [
          sealed.privateSeed,
          initial.match.seed!,
          sealed.production.catalogFingerprint,
          sealed.production.pools[1].poolId,
          sealed.bot.snapshot.deckHash,
          sealed.bot.snapshot.deckSnapshotId,
          ...sealed.production.pools[1].boosterIds,
        ])
          expect(raw).not.toContain(secret);
        const botHand =
          botSide === "corp"
            ? initial.gameState.corp.hq
            : initial.gameState.runner.grip;
        for (const hidden of botHand)
          expect(raw).not.toContain(JSON.stringify(hidden));
        expect(raw).not.toMatch(
          /production_json|private_seed|snapshot_json|privateDeckSnapshots/,
        );

        const after = await completeMulligan(f, created);
        expect(f.inputs.length).toBeGreaterThan(0);
        for (const input of f.inputs) {
          expect(input.side).toBe(botSide);
          expect(input.profileId).toBe(profile);
          expect(input.safe).toBe(true);
          expect(tally(input.cards ?? [])).toEqual(
            tally(sealed.bot.snapshot.cards),
          );
          expect(input.inputJson).not.toContain(sealed.privateSeed);
          expect(input.inputJson).not.toContain(
            sealed.production.pools[0].poolId,
          );
        }
        expect(after.gameState.stateVersion).toBeGreaterThan(
          initial.gameState.stateVersion,
        );
        // An independent fresh SQLite connection must hydrate the persisted
        // real game and its two private sealed registrations without a fallback.
        const reopenedStorage = new SqliteMatchStorage({
          dbPath: f.matchDbPath,
          backupDir: f.backupDir,
        });
        try {
          const persisted = await reopenedStorage.load(created.matchId);
          if (!persisted) throw new Error("Missing persisted sealed game");
          expect(persisted.privateDeckSnapshots).toBeUndefined();
          expect(persisted.privateSealedSolo).toEqual(
            initial.privateSealedSolo,
          );
          expect(hashState(persisted.gameState)).toBe(
            hashState(after.gameState),
          );
          expect(actualCards(persisted, side)).toEqual(
            tally(sealed.human.snapshot.cards),
          );
          expect(actualCards(persisted, botSide)).toEqual(
            tally(sealed.bot.snapshot.cards),
          );
        } finally {
          reopenedStorage.close();
        }

        const replay = replayEvents(
          initial.gameState,
          after.gameState.eventLog.filter(
            (event) => event.stateVersionAfter > initial.gameState.stateVersion,
          ),
        );
        expect(replay.ok).toBe(true);
        expect(replay.actualFinalStateHash).toBe(hashState(after.gameState));
        expect(privateRows(f.dbPath, sessionId, botSide)).toEqual(sealed);
        const reopened = await f.session(await f.request(own, "GET"), 200);
        // The same preparation becomes an active, bound encounter. Time and
        // active storage status change; actual pool/registration are frozen.
        const {serverTime:openedAt,matchId:boundMatchId,expiresAt:activeExpiry,...openedPool}=reopened;
        const {serverTime:createdAt,matchId:unboundMatchId,expiresAt:preparationExpiry,...preparedPool}=view;
        expect(Number.isFinite(Date.parse(openedAt??""))).toBe(true);
        expect(Number.isFinite(Date.parse(createdAt??""))).toBe(true);
        expect(Number.isFinite(Date.parse(preparationExpiry??""))).toBe(true);
        expect(unboundMatchId).toBeUndefined();
        expect(boundMatchId).toBe(created.matchId);
        expect(activeExpiry).toBeUndefined();
        expect(openedPool).toEqual(preparedPool);

        // The persisted reservation permits exactly one game. Retrying the
        // launch neither redeals nor rebuilds nor advances the gameplay PRNG.
        if (side === "runner" && variant === "oldboy") {
          const retry = await f.request("/api/matches", "POST", body);
          const duplicate = await retry.json();
          expect(retry.status).toBe(409);
          expect(duplicate.error.code).toBe("sealed_start_already_created");
          expect(duplicate.matchId).toBe(created.matchId);
          const matches = await f.storage.list();
          expect(matches).toHaveLength(1);
          const sameRecord = await f.storage.load(created.matchId);
          if (!sameRecord) throw new Error("Missing reserved sealed match");
          expect(sameRecord.match.seed).toBe(initial.match.seed);
          expect(sameRecord.gameState.randomCounter).toBe(
            after.gameState.randomCounter,
          );
          expect(hashState(sameRecord.gameState)).toBe(
            hashState(after.gameState),
          );
          expect(privateRows(f.dbPath, sessionId, botSide)).toEqual(sealed);
          if (process.env.NETGRID_SEALED_FULL_GAME === "1" && packCount === 10)
            await playPassiveRunnerToConclusion(f, created);
        }
      } finally {
        await f.close();
      }
    },
    180_000,
  );
});
