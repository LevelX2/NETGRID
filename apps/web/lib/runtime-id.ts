export function runtimeRandomId(): string {
  const crypto = globalThis.crypto;
  if (typeof crypto?.randomUUID === "function") return crypto.randomUUID();
  // HTTP in the local network supports getRandomValues even without randomUUID.
  if (typeof crypto?.getRandomValues !== "function")
    throw new Error("runtime_secure_random_unavailable");
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
