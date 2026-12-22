import { randomUUID } from "node:crypto";

const MAX_MATCHES = 64;

/**
 * Builds one response per stored match revision, however many spectators ask.
 * The version is not derived from the revision, which restarts with the server.
 */
export class SpectatorResponseCache<Response> {
  private readonly entries = new Map<
    string,
    { revision: string; version: string; pending: Promise<Response> }
  >();

  async read(
    matchId: string,
    revision: string,
    load: () => Promise<Response>,
  ): Promise<{ version: string; response: Response }> {
    let entry = this.entries.get(matchId);
    if (entry?.revision !== revision) {
      entry = { revision, version: randomUUID(), pending: load() };
      const created = entry;
      created.pending.catch(() => {
        if (this.entries.get(matchId) === created) this.entries.delete(matchId);
      });
    }
    // The most recently read match stays longest.
    this.entries.delete(matchId);
    this.entries.set(matchId, entry);
    if (this.entries.size > MAX_MATCHES)
      this.entries.delete(this.entries.keys().next().value!);
    return { version: entry.version, response: await entry.pending };
  }
}
