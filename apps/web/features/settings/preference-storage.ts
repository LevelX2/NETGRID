export type PreferenceStorageFailure = {
  key: string;
  operation: "read" | "parse" | "write";
  name: string;
};

export type PreferenceUpdate<Value> = Value | ((current: Value) => Value);

export type PreferenceStorageOptions<Value> = {
  key: string;
  defaultValue: Value;
  parse(raw: string): Value;
  serialize(value: NoInfer<Value>): string;
};

type PreferenceSnapshot<Value> = {
  value: Value;
  loaded: boolean;
  issue: PreferenceStorageFailure | null;
};

/** A preference becomes effective only after its write has succeeded. */
export function createPreferenceStorage<Value>(
  options: PreferenceStorageOptions<Value>,
  storage: () => Pick<Storage, "getItem" | "setItem">,
) {
  const initial: PreferenceSnapshot<Value> = {
    value: options.defaultValue,
    loaded: false,
    issue: null,
  };
  let state = initial;
  let pendingWrite: { value: Value } | null = null;
  const listeners = new Set<() => void>();
  const publish = (next: PreferenceSnapshot<Value>) => {
    state = next;
    for (const listener of listeners) listener();
  };
  const fail = (
    operation: PreferenceStorageFailure["operation"],
    error: unknown,
  ) => {
    publish({
      ...state,
      issue: {
        key: options.key,
        operation,
        name: error instanceof Error ? error.name : "StorageError",
      },
    });
    return false;
  };
  const load = () => {
    if (state.loaded) return true;
    let raw: string | null;
    try {
      raw = storage().getItem(options.key);
    } catch (error) {
      return fail("read", error);
    }
    let value: Value;
    try {
      value = raw === null ? options.defaultValue : options.parse(raw);
    } catch (error) {
      return fail("parse", error);
    }
    publish({ value, loaded: true, issue: null });
    return true;
  };
  const write = (value: Value) => {
    try {
      storage().setItem(options.key, options.serialize(value));
    } catch (error) {
      pendingWrite = { value };
      return fail("write", error);
    }
    pendingWrite = null;
    publish({ value, loaded: true, issue: null });
    return true;
  };
  const update = (next: PreferenceUpdate<Value>) => {
    // Never replace unread or invalid preferences with an assumed value.
    if (!state.loaded) return false;
    return write(
      typeof next === "function"
        ? (next as (current: Value) => Value)(state.value)
        : next,
    );
  };
  return {
    getSnapshot: () => state,
    getInitialSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    load,
    update,
    retry: () => (pendingWrite ? write(pendingWrite.value) : load()),
    reset: () =>
      state.issue?.operation === "parse" && write(options.defaultValue),
  };
}

export function parsePreferenceObject(raw: string): Record<string, unknown> {
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("preference_object_required");
  }
  return value as Record<string, unknown>;
}
