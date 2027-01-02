import type { AiDecisionInput } from "@netgrid/shared";

type DecisionDerivedCacheEntry = {
  generation: object;
  values: Map<unknown, unknown>;
};

let activeGeneration: Map<unknown, unknown> | undefined;

// For immutable projections with a complete value key. Nested forecasts
// share the enclosing decision, never the next click or another match.
export function decisionScopeValue<T>(key: unknown, create: () => T) {
  if (!activeGeneration) return;
  if (!activeGeneration.has(key)) activeGeneration.set(key, create());
  return activeGeneration.get(key) as T;
}
let activeDepth = 0;
const cacheByInput = new WeakMap<AiDecisionInput, DecisionDerivedCacheEntry>();

export function withDecisionDerivedCache<T>(callback: () => T): T {
  const ownsGeneration = activeGeneration === undefined;
  const generation = activeGeneration ??= new Map();
  activeDepth += 1;
  try {
    return callback();
  } finally {
    activeDepth -= 1;
    if (ownsGeneration || activeDepth === 0) {
      generation.clear();
      activeGeneration = undefined;
    }
  }
}

export function decisionDerivedValue<T>(
  input: AiDecisionInput,
  key: unknown,
  create: () => T,
): T {
  const generation = activeGeneration;
  if (!generation) return create();

  let entry = cacheByInput.get(input);
  if (!entry || entry.generation !== generation) {
    entry = { generation, values: new Map() };
    cacheByInput.set(input, entry);
  }
  if (entry.values.has(key)) return entry.values.get(key) as T;
  const value = create();
  entry.values.set(key, value);
  return value;
}
