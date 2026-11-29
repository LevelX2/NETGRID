import type { ApiAccountUiPreferences, ChronicleWidth } from "@netgrid/shared";
import { nextChronicleWidth, normalizeChronicleWidth } from "./chronicle-width";

export type ChronicleWidthOwner =
  | { kind: "loading" }
  | { kind: "guest" }
  | { kind: "account"; accountId: string; csrfToken: string };

type PreferenceState = {
  ownerKey: string | null;
  width: ChronicleWidth;
  phase: "loading" | "ready" | "saving" | "load-error";
  error: { operation: "load" | "save"; cause: unknown } | null;
};

type PreferenceStorage = {
  readGuest(): string | null;
  writeGuest(width: ChronicleWidth): void;
  loadAccount(): Promise<ApiAccountUiPreferences>;
  saveAccount(
    preferences: ApiAccountUiPreferences,
    csrfToken: string,
  ): Promise<ApiAccountUiPreferences>;
};

export function chronicleWidthOwnerKey(
  owner: ChronicleWidthOwner,
): string | null {
  return owner.kind === "account"
    ? `account:${owner.accountId}`
    : owner.kind === "guest"
      ? "guest"
      : null;
}

export class ChronicleWidthPreference {
  private owner: ChronicleWidthOwner = { kind: "loading" };
  private generation = 0;
  private readonly listeners = new Set<() => void>();
  private state: PreferenceState = {
    ownerKey: null,
    width: "wide",
    phase: "loading",
    error: null,
  };

  constructor(private readonly storage: PreferenceStorage) {}

  readonly getSnapshot = (): PreferenceState => this.state;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async open(owner: ChronicleWidthOwner): Promise<void> {
    this.owner = owner;
    const generation = ++this.generation;
    this.publish({
      ownerKey: chronicleWidthOwnerKey(owner),
      width: "wide",
      phase: "loading",
      error: null,
    });
    if (owner.kind === "loading") return;
    try {
      const width =
        owner.kind === "guest"
          ? normalizeChronicleWidth(this.storage.readGuest())
          : (await this.storage.loadAccount()).chronicleWidth;
      if (generation !== this.generation) return;
      this.publish({ ...this.state, width, phase: "ready" });
    } catch (cause) {
      if (generation !== this.generation) return;
      this.publish({
        ...this.state,
        phase: "load-error",
        error: { operation: "load", cause },
      });
    }
  }

  closeScope(): void {
    ++this.generation;
    this.owner = { kind: "loading" };
  }

  async cycle(): Promise<void> {
    const owner = this.owner;
    if (owner.kind === "loading" || this.state.phase !== "ready") return;
    const generation = this.generation;
    const nextWidth = nextChronicleWidth(this.state.width);
    this.publish({ ...this.state, phase: "saving", error: null });
    try {
      let width = nextWidth;
      if (owner.kind === "guest") this.storage.writeGuest(nextWidth);
      else
        width = (
          await this.storage.saveAccount(
            { chronicleWidth: nextWidth },
            owner.csrfToken,
          )
        ).chronicleWidth;
      if (generation !== this.generation) return;
      this.publish({ ...this.state, width, phase: "ready" });
    } catch (cause) {
      if (generation !== this.generation) return;
      this.publish({
        ...this.state,
        phase: "ready",
        error: { operation: "save", cause },
      });
    }
  }

  private publish(state: PreferenceState): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}
