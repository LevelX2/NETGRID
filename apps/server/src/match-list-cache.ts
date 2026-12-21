import { randomUUID } from "node:crypto";

/** Shares simultaneous builds without publishing the invalidation counter. */
export class MatchListCache<Row> {
  private guard = 0;
  private saved?: {
    guard: number;
    key: string;
    version: string;
    matches: Row[];
  };
  private building:
    | { guard: number; key: string; pending: Promise<Row[]> }
    | undefined;

  contains(test: (row: Row) => boolean): boolean {
    return this.saved?.matches.some(test) ?? false;
  }

  get initialized(): boolean {
    return this.saved !== undefined;
  }

  invalidate() {
    this.guard++;
  }

  async read(key: string, load: () => Promise<Row[]>) {
    for (;;) {
      const guard = this.guard;
      if (this.saved?.guard === guard && this.saved.key === key)
        return this.saved;
      if (this.building?.guard !== guard || this.building.key !== key)
        this.building = { guard, key, pending: load() };
      const current = this.building;
      let matches: Row[];
      try {
        matches = await current.pending;
      } finally {
        if (this.building === current) this.building = undefined;
      }
      if (guard !== this.guard) continue;
      if (this.saved?.guard === guard && this.saved.key === key)
        return this.saved;
      const version =
        this.saved &&
        JSON.stringify(this.saved.matches) === JSON.stringify(matches)
          ? this.saved.version
          : randomUUID();
      this.saved = { guard, key, version, matches };
      return this.saved;
    }
  }
}
