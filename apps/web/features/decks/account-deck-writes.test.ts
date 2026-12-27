import { describe, expect, it, vi } from "vitest";
import {
  loadAccountDecks,
  type AccountDeck,
} from "../account/account-deck-client";
import { createAccountDeckWrites } from "./account-deck-writes";
import { deckFingerprint, type EditableDeck } from "./deck-table-model";

const first = record("cloud_deck_a", "A saved");
const second = record("cloud_deck_b", "B saved");

describe("account deck writes", () => {
  it("rejects mutations while the initial library GET is pending, then permits creation after it completes", async () => {
    const initialReply = deferred<Response>();
    const created = record("cloud_deck_created", "Created after loading");
    const methods: string[] = [];
    const fetcher = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        methods.push(init?.method ?? "GET");
        return init?.method === "GET"
          ? initialReply.promise
          : response({ deck: created });
      },
    );
    const library = harness(fetcher, false);
    const initialLoad = loadAccountDecks(fetcher).then((result) =>
      library.writes.loadRecords(result.decks),
    );

    expect(library.writes.isReady()).toBe(false);
    await expect(library.writes.create(first.deck)).rejects.toMatchObject({
      code: "library_not_ready",
    });
    await expect(library.writes.save(first.deck)).rejects.toMatchObject({
      code: "library_not_ready",
    });
    await expect(
      library.writes.remove(first.cloudDeckId),
    ).rejects.toMatchObject({
      code: "library_not_ready",
    });
    expect(methods).toEqual(["GET"]);
    expect(library.busy).toEqual([]);

    initialReply.resolve(response({ decks: [first, second] }));
    await initialLoad;
    expect(library.writes.isReady()).toBe(true);
    await library.writes.create(first.deck);

    expect(methods).toEqual(["GET", "POST"]);
    expect(library.drafts).toMatchObject([
      first.deck,
      second.deck,
      created.deck,
    ]);
  });

  it("keeps mutations blocked after the initial library GET failed", async () => {
    const fetcher = vi.fn(async () =>
      response({ error: { code: "load_failed", message: "Load failed" } }, 503),
    );
    const library = harness(fetcher, false);
    const initialLoad = loadAccountDecks(fetcher).then((result) =>
      library.writes.loadRecords(result.decks),
    );

    await expect(initialLoad).rejects.toMatchObject({ code: "load_failed" });
    expect(library.writes.isReady()).toBe(false);
    await expect(library.writes.create(first.deck)).rejects.toMatchObject({
      code: "library_not_ready",
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(library.drafts).toMatchObject([first.deck, second.deck]);
  });

  it("provides only the last saved version for explicit discard, not failed edits or another account", async () => {
    const saved = record(first.cloudDeckId, "Acknowledged", 2);
    const library = harness(
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(
          response(
            { error: { code: "unavailable", message: "unavailable" } },
            503,
          ),
        )
        .mockResolvedValueOnce(response({ deck: saved })),
    );
    const changed = { ...first.deck, name: "Unsaved edit" };
    library.edit(changed);
    await expect(library.writes.save(changed)).rejects.toMatchObject({
      code: "unavailable",
    });
    expect(library.drafts[0]).toMatchObject(changed);
    expect(library.writes.savedDeck(first.cloudDeckId)).toEqual(first.deck);
    await library.writes.save(changed);
    expect(library.writes.savedDeck(first.cloudDeckId)).toEqual(saved.deck);
    library.changeContext("account-b");
    expect(library.writes.savedDeck(first.cloudDeckId)).toBeUndefined();
  });

  it("keeps later edits to the saved deck and unsaved edits to other decks", async () => {
    const reply = deferred<Response>();
    const started = deferred<void>();
    const fetcher = vi.fn(async () => {
      started.resolve();
      return reply.promise;
    });
    const library = harness(fetcher);
    const submitted = { ...first.deck, name: "A submitted" };
    library.edit(submitted);
    library.edit({ ...second.deck, name: "B unsaved" });
    const saving = library.writes.save(submitted);
    await started.promise;
    const newerDraft = {
      ...submitted,
      name: "A edited while saving",
      cards: [{ cardId: 9138, quantity: 4 }],
    };
    library.edit(newerDraft);
    const saved = record(first.cloudDeckId, submitted.name, 2);
    reply.resolve(response({ deck: saved }));

    await expect(saving).resolves.toMatchObject(saved.deck);
    expect(library.drafts).toMatchObject([
      newerDraft,
      { ...second.deck, name: "B unsaved" },
    ]);
    expect(library.fingerprints[first.cloudDeckId]).toBe(
      deckFingerprint(saved.deck),
    );
    expect(library.fingerprints[second.cloudDeckId]).toBe(
      deckFingerprint(second.deck),
    );
    expect(library.fingerprints[first.cloudDeckId]).not.toBe(
      deckFingerprint(newerDraft),
    );
    expect(library.busy.at(-1)).toBe(false);
  });

  it("adopts the returned canonical deck only when the submitted draft is unchanged", async () => {
    const submitted = { ...first.deck, name: "  Renamed deck  " };
    const saved = record(first.cloudDeckId, "Renamed deck", 2);
    const library = harness(vi.fn(async () => response({ deck: saved })));
    library.edit(submitted);

    await library.writes.save(submitted);

    expect(library.drafts).toMatchObject([saved.deck, second.deck]);
    expect(library.fingerprints[first.cloudDeckId]).toBe(
      deckFingerprint(saved.deck),
    );
  });

  it.each(["cardPoolVersion", "formatProfileVersion"] as const)(
    "preserves a %s change made after submission and leaves it dirty",
    async (field) => {
      const reply = deferred<Response>();
      const started = deferred<void>();
      const library = harness(
        vi.fn(async () => {
          started.resolve();
          return reply.promise;
        }),
      );
      const saving = library.writes.save(first.deck);
      await started.promise;
      const changed = { ...first.deck, [field]: "new-version" };
      library.edit(changed);
      const saved = record(first.cloudDeckId, first.deck.name, 2);
      reply.resolve(response({ deck: saved }));

      await saving;

      expect(library.drafts[0]).toMatchObject(changed);
      expect(library.fingerprints[first.cloudDeckId]).not.toBe(
        deckFingerprint(changed),
      );
    },
  );

  it("serializes saves and binds the next request to the last acknowledged version", async () => {
    const firstReply = deferred<Response>();
    const started = deferred<void>();
    const submitted = [
      { ...first.deck, name: "First submitted edit" },
      { ...first.deck, name: "Second submitted edit" },
    ] as const;
    const saved = submitted.map((deck, index) =>
      record(deck.deckId, deck.name, index + 2),
    );
    const requests: Array<{ expectedVersion: number; deck: { name: string } }> =
      [];
    const fetcher = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        requests.push(JSON.parse(String(init?.body)));
        if (requests.length === 1) {
          started.resolve();
          return firstReply.promise;
        }
        return response({ deck: saved[1] });
      },
    );
    const library = harness(fetcher);
    library.edit(submitted[0]);
    const firstSave = library.writes.save(submitted[0]);
    library.edit(submitted[1]);
    const nextSave = library.writes.save(submitted[1]);
    await started.promise;
    expect(fetcher).toHaveBeenCalledTimes(1);
    firstReply.resolve(response({ deck: saved[0] }));

    await Promise.all([firstSave, nextSave]);

    expect(requests.map((request) => request.expectedVersion)).toEqual([1, 2]);
    expect(requests.map((request) => request.deck.name)).toEqual(
      submitted.map((deck) => deck.name),
    );
    expect(library.drafts[0]).toMatchObject(saved[1]!.deck);
    expect(library.busy.slice(0, -1)).not.toContain(false);
    expect(library.busy.at(-1)).toBe(false);
  });

  it("appends created decks and removes only the deleted deck without resetting other drafts", async () => {
    const created = record("cloud_deck_created", "B unsaved");
    created.deck.cards = [{ cardId: 9138, quantity: 2 }];
    const library = harness(
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) =>
        response(init?.method === "POST" ? { deck: created } : { ok: true }),
      ),
    );
    const otherDraft = { ...second.deck, name: "B unsaved" };
    library.edit(otherDraft);

    await library.writes.create({ ...first.deck, deckId: "local_copy" });
    expect(library.drafts).toMatchObject([
      first.deck,
      otherDraft,
      created.deck,
    ]);
    await library.writes.remove(first.cloudDeckId);

    expect(library.drafts).toMatchObject([otherDraft, created.deck]);
    expect(library.fingerprints).toEqual({
      [second.cloudDeckId]: deckFingerprint(second.deck),
      [created.cloudDeckId]: deckFingerprint(created.deck),
    });
  });

  it("orders save then delete and never resurrects the removed deck", async () => {
    const reply = deferred<Response>();
    const started = deferred<void>();
    const methods: string[] = [];
    const fetcher = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        methods.push(init?.method ?? "GET");
        if (init?.method === "PUT") {
          started.resolve();
          return reply.promise;
        }
        return response({ ok: true });
      },
    );
    const library = harness(fetcher);
    const saving = library.writes.save(first.deck);
    const deleting = library.writes.remove(first.cloudDeckId);
    await started.promise;
    expect(methods).toEqual(["PUT"]);
    reply.resolve(response({ deck: record(first.cloudDeckId, "A saved", 2) }));

    await Promise.all([saving, deleting]);

    expect(methods).toEqual(["PUT", "DELETE"]);
    expect(library.drafts).toMatchObject([second.deck]);
    expect(library.fingerprints[first.cloudDeckId]).toBeUndefined();
    await expect(library.writes.save(first.deck)).rejects.toMatchObject({
      code: "deck_not_found",
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it.each(["success", "error"])(
    "cancels old-context work, including a late %s after returning to the same account",
    async (result) => {
      const reply = deferred<Response>();
      const started = deferred<void>();
      const fetcher = vi.fn(async () => {
        started.resolve();
        return reply.promise;
      });
      const library = harness(fetcher);
      const saving = library.writes.save(first.deck);
      const queued = library.writes.remove(second.cloudDeckId);
      await started.promise;
      library.changeContext("account-b");
      library.changeContext("account-a");
      const newDraft = { ...first.deck, name: "New context draft" };
      library.edit(newDraft);
      const busyBeforeReply = [...library.busy];
      if (result === "success")
        reply.resolve(
          response({ deck: record(first.cloudDeckId, "Old response", 2) }),
        );
      else reply.reject(new Error("request_failed"));

      await expect(saving).resolves.toBeNull();
      await expect(queued).resolves.toBeNull();

      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(library.drafts).toMatchObject([newDraft, second.deck]);
      expect(library.fingerprints[first.cloudDeckId]).toBe(
        deckFingerprint(first.deck),
      );
      expect(library.busy).toEqual(busyBeforeReply);
    },
  );

  it("rechecks the context when queued React state updaters are applied", async () => {
    const saved = record(first.cloudDeckId, "A normalized", 2);
    const library = harness(vi.fn(async () => response({ deck: saved })));
    library.deferUpdates();

    await library.writes.save(first.deck);
    library.changeContext("account-b");
    library.flushUpdates();

    expect(library.drafts).toMatchObject([first.deck, second.deck]);
    expect(library.fingerprints[first.cloudDeckId]).toBe(
      deckFingerprint(first.deck),
    );
  });

  it("returns a failed save to the caller, keeps drafts dirty and permits an explicit retry", async () => {
    const saved = record(first.cloudDeckId, "A edited", 2);
    const requests: number[] = [];
    const fetcher = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        requests.push(
          (JSON.parse(String(init?.body)) as { expectedVersion: number })
            .expectedVersion,
        );
        return requests.length === 1
          ? response(
              { error: { code: "save_failed", message: "Save failed" } },
              503,
            )
          : response({ deck: saved });
      },
    );
    const library = harness(fetcher);
    const draft = { ...first.deck, name: saved.deck.name };
    library.edit(draft);

    await expect(library.writes.save(draft)).rejects.toMatchObject({
      code: "save_failed",
    });
    expect(library.drafts).toMatchObject([draft, second.deck]);
    expect(library.fingerprints[first.cloudDeckId]).toBe(
      deckFingerprint(first.deck),
    );
    expect(library.busy.at(-1)).toBe(false);
    await library.writes.save(draft);

    expect(requests).toEqual([1, 1]);
    expect(library.drafts[0]).toMatchObject(saved.deck);
  });

  it.each([
    { ...record("another_deck", "Wrong deck", 2) },
    {
      ...record(first.cloudDeckId, "Wrong nested ID", 2),
      deck: { ...first.deck, deckId: "another_deck" },
    },
    record(first.cloudDeckId, "Old revision", 1),
  ])(
    "rejects an unbound or old save response before updating the library: $deck.name",
    async (invalid) => {
      const library = harness(vi.fn(async () => response({ deck: invalid })));

      await expect(library.writes.save(first.deck)).rejects.toMatchObject({
        code: "response_invalid",
      });

      expect(library.drafts).toMatchObject([first.deck, second.deck]);
      expect(library.fingerprints[first.cloudDeckId]).toBe(
        deckFingerprint(first.deck),
      );
    },
  );
});

function harness(fetcher: typeof fetch, loaded = true) {
  let context = { accountId: "account-a" };
  const owner = context;
  let drafts = [structuredClone(first.deck), structuredClone(second.deck)];
  let fingerprints = Object.fromEntries(
    drafts.map((deck) => [deck.deckId, deckFingerprint(deck)]),
  );
  let defer = false;
  const updates: Array<() => void> = [];
  const busy: boolean[] = [];
  const writes = createAccountDeckWrites({
    isCurrent: () => context === owner,
    csrfToken: () => "csrf-memory-only",
    updateDrafts: (update) => {
      const apply = () => {
        drafts = update(drafts);
      };
      if (defer) updates.push(apply);
      else apply();
    },
    updateFingerprints: (update) => {
      const apply = () => {
        fingerprints = update(fingerprints);
      };
      if (defer) updates.push(apply);
      else apply();
    },
    onBusy: (value) => busy.push(value),
    fetcher,
  });
  if (loaded) writes.loadRecords([first, second]);
  return {
    writes,
    busy,
    get drafts() {
      return drafts;
    },
    get fingerprints() {
      return fingerprints;
    },
    edit(deck: EditableDeck) {
      drafts = drafts.map((draft) =>
        draft.deckId === deck.deckId ? deck : draft,
      );
    },
    changeContext(accountId: string) {
      context = { accountId };
    },
    deferUpdates() {
      defer = true;
    },
    flushUpdates() {
      defer = false;
      for (const apply of updates.splice(0)) apply();
    },
  };
}

function record(deckId: string, name: string, version = 1): AccountDeck {
  const timestamp = "2026-12-14T12:00:00.000Z";
  return {
    cloudDeckId: deckId,
    deckVersion: version,
    deck: {
      deckId,
      deckVersion: String(version),
      name,
      side: "runner",
      identityCardId: 587,
      cardPoolSnapshotId: "card-snapshot-0.8",
      cardPoolVersion: "private-local-onr-v1",
      formatProfileId: "netgrid_private_local_v1",
      formatProfileVersion: "1.3.0",
      cards: [{ cardId: 9138, quantity: 3 }],
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    validationStatus: "valid",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function response(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}
