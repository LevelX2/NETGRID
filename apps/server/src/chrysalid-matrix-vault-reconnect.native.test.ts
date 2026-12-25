import { expect, it } from "vitest";
import { createRuntimeCardPool } from "@netgrid/catalog";
import { validateEditableDeck } from "@netgrid/decks";
import { toPublicEventForSide } from "@netgrid/engine";
import type { PlayerView } from "@netgrid/shared";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import {
  hostOperations,
  NIGHT,
  playOffers,
  score,
  vaultPosition,
  VAULT,
} from "../../../tests/chrysalid-matrix/contingency-plans-storage-vault/fixture";

it("allows C003 through the real catalogue and AI deck validator only with Chrysalid Matrix enabled", () => {
  const { snapshot, validation, cardsById } = createRuntimeCardPool();
  expect(validation.ok).toBe(true);
  expect(cardsById[VAULT]).toMatchObject({
    engineCardId: VAULT,
    printingId: "chrysalid_matrix_cm-c003",
    side: "corp",
    type: "agenda",
    subtypes: ["asset"],
    rarity: { code: "uncommon" },
    numeric: { advancementRequirement: 4, agendaPoints: 2 },
    statuses: {
      playable: true,
      human_playable: true,
      deck_legal: true,
      ai_supported: true,
    },
  });
  const identity = Object.values(cardsById).find(
    (card) =>
      card.side === "corp" &&
      card.type === "identity" &&
      card.statuses.deck_legal,
  )!;
  const profile = {
    profileId: "vault-native-test",
    name: "Vault native pool test",
    scope: "test_fixture" as const,
    cardPoolSnapshotId: snapshot.snapshotId,
    rulesBaselineIds: [],
    allowedCardStatuses: ["deck_legal" as const, "human_playable" as const],
    minimumDeckCards: { corp: 1, runner: 1 },
    maxCopiesPerCard: 1,
    minimumAgendaPoints: { corp: 2 },
    requireIdentity: true,
    allowedIdentityCards: { corp: [identity.catalogCardId], runner: [] },
    hiddenInfoPolicy: {
      opponentDecklistPrivateByDefault: true,
      publicMetadataFields: [],
    },
    nonGoals: [],
  };
  const deck = {
    deckId: "vault-native-deck",
    deckVersion: "1",
    name: "Vault",
    side: "corp" as const,
    identityCardId: identity.catalogCardId,
    cardPoolSnapshotId: snapshot.snapshotId,
    formatProfileId: profile.profileId,
    cards: [{ cardId: VAULT, quantity: 1 }],
    createdAt: "2026-12-17T00:00:00.000Z",
    updatedAt: "2026-12-17T00:00:00.000Z",
  };
  const context = { cardsById, profile, requireAiSupported: true };
  expect(
    validateEditableDeck(deck, {
      ...context,
      matchCardPool: "originalset_chrysalid-matrix",
    }),
  ).toMatchObject({ ok: true, agendaPoints: 2, totalCards: 1 });
  expect(
    validateEditableDeck(deck, {
      ...context,
      matchCardPool: "originalset",
    }).issues,
  ).toContainEqual(
    expect.objectContaining({
      code: "card_outside_pool",
      params: { cardId: VAULT },
    }),
  );
});

it("reconnects each side through the multiplayer service without exposing the stored operation instance", async () => {
  const storage = new InMemoryMatchStorage();
  const options = { tokenSalt: "cm-c003-native-reconnect" };
  const initializing = new MultiplayerService(storage, options);
  const created = await initializing.createMatch({
    hostSide: "corp",
  });
  const token = new URL(created.joinUrl!).searchParams.get("joinToken")!;
  const joined = await initializing.joinMatch(created.matchId, {
    token,
    displayName: "Runner",
  });
  if ("error" in joined) throw Error(joined.error.message);
  const record = (await storage.load(created.matchId))!;
  const f = vaultPosition(6, "reconnect");
  f.state.matchId = created.matchId;
  const pending = score(f.state, f.vault);
  const sealed = hostOperations(pending, [f.archives]);
  const saveSnapshot = async (state: typeof sealed) => {
    record.match.status = "active";
    record.gameState = state;
    record.eventLog = state.eventLog.map((event) => ({
      eventId: event.eventId,
      matchId: created.matchId,
      stateVersionBefore: event.stateVersionBefore,
      stateVersionAfter: event.stateVersionAfter,
      stateHashAfter: event.stateHashAfter,
      publicPayload: toPublicEventForSide(event, "runner"),
      privatePayloadLocalOnly: true,
      hiddenInfoBarrier: true,
    }));
    await storage.save(JSON.parse(JSON.stringify(record)));
  };
  const runnerSession = {
    side: "runner" as const,
    sessionToken: joined.sessionToken,
    reconnectToken: joined.reconnectToken,
  };
  const hostedOperationIds = (view: Pick<PlayerView, "publicEvents">) =>
    view.publicEvents.flatMap(({ publicPayload }) =>
      typeof publicPayload.scoredAgendaHostedOperationDefinitionIds === "string"
        ? publicPayload.scoredAgendaHostedOperationDefinitionIds.split(",")
        : [],
    );

  await saveSnapshot(pending);
  const before = await new MultiplayerService(storage, options).reconnectMatch(
    created.matchId,
    runnerSession,
  );
  if ("error" in before) throw Error(before.error.message);
  if (!before.playerView) throw new Error("Missing active player view");
  expect(before.playerView.stateVersion).toBe(pending.stateVersion);
  expect(hostedOperationIds(before.playerView)).not.toContain(String(NIGHT));
  expect(JSON.stringify(before.playerView)).not.toContain(f.archives);

  await saveSnapshot(sealed);
  const service = new MultiplayerService(storage, options);
  const corp = await service.reconnectMatch(created.matchId, {
    side: "corp",
    sessionToken: created.hostSessionToken,
    reconnectToken: created.hostReconnectToken,
  });
  const runner = await service.reconnectMatch(created.matchId, runnerSession);
  if ("error" in corp) throw Error(corp.error.message);
  if ("error" in runner) throw Error(runner.error.message);
  if (!corp.playerView) throw new Error("Missing active player view");
  expect(corp.playerView.specialZones?.setAside).toContainEqual(
    expect.objectContaining({
      instanceId: f.archives,
      known: true,
      hostedOn: f.vault,
    }),
  );
  if (!runner.playerView) throw new Error("Missing active player view");
  const publicVault = runner.playerView.opponent.scoreArea.find(
    (card) => card.definitionId === VAULT,
  );
  expect(publicVault).toMatchObject({ known: true, definitionId: VAULT });
  expect(runner.playerView.specialZones?.setAside).toContainEqual(
    expect.objectContaining({
      known: false,
      hostedOn: publicVault!.instanceId,
    }),
  );
  expect(JSON.stringify(runner.playerView)).not.toContain(f.vault);
  expect(JSON.stringify(runner.playerView)).not.toContain(f.archives);
  expect(JSON.stringify(runner.playerView)).not.toContain(f.hq);
  expect(runner.playerView.stateVersion).toBe(sealed.stateVersion);
  expect(hostedOperationIds(runner.playerView)).toEqual([String(NIGHT)]);
  expect(corp.playerView.legalActions).toContainEqual(
    expect.objectContaining({
      actionId: playOffers(sealed, f.archives)[0]!.actionId,
    }),
  );
});
