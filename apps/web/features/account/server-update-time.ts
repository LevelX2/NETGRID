export type NewUpdateTime = { at: string } | { minutes: 0 | 15 | 30 | 60 };

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function toOffsetUpdateDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const local = new Date(value);
  if (!Number.isFinite(local.getTime())) return null;
  const reconstructed =
    `${String(local.getFullYear()).padStart(4, "0")}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}` +
    `T${pad(local.getHours())}:${pad(local.getMinutes())}`;
  if (value !== reconstructed) return null;
  const offset = -local.getTimezoneOffset();
  return `${value}:00${offset < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}

export function githubUpdateTime(
  timing: string,
  localValue: string,
  now = Date.now(),
): NewUpdateTime | null {
  if (timing === "date") {
    const at = toOffsetUpdateDate(localValue);
    return at !== null && Date.parse(at) > now ? { at } : null;
  }
  switch (timing) {
    case "0":
      return { minutes: 0 };
    case "15":
      return { minutes: 15 };
    case "30":
      return { minutes: 30 };
    case "60":
      return { minutes: 60 };
    default:
      return null;
  }
}
