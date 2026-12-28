import { AccountClientError } from "../account/account-client";
export function sealedCopyErrorKey(
  error: unknown,
): "copyLibraryFull" | "requestFailed" {
  return error instanceof AccountClientError &&
    error.code === "account_deck_limit_reached"
    ? "copyLibraryFull"
    : "requestFailed";
}
