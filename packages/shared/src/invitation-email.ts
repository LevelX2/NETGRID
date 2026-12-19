export type InvitationEmail = {
  inviteToken: string;
  email: string;
  locale: "de" | "en" | "fr";
};

// One plain mailbox. Display names, recipient lists and header syntax are invalid.
export function isInvitationAddress(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    value.length > 254 ||
    /[^\x21-\x7e]/.test(value)
  )
    return false;
  const [local, domain, extra] = value.split("@");
  return (
    !!local &&
    !!domain &&
    extra === undefined &&
    local.length <= 64 &&
    /^[a-z0-9_+%'-]+(?:\.[a-z0-9_+%'-]+)*$/i.test(local) &&
    domain.includes(".") &&
    domain
      .split(".")
      .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
  );
}
