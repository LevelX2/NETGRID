import type { AccountFetch } from "./account-client";

export type MaintenanceAccountRequest = (
  path: string,
  init?: RequestInit,
) => Promise<Response>;

/** Reuse account DTO validation with the maintenance session's server URL and CSRF. */
export function maintenanceAccountFetch(
  request: MaintenanceAccountRequest,
): AccountFetch {
  return (input, init) => {
    if (typeof input !== "string")
      throw new Error("maintenance_account_request_invalid");
    const { pathname, search } = new URL(input, "https://maintenance.invalid");
    if (!pathname.startsWith("/api/account/"))
      throw new Error("maintenance_account_request_invalid");
    return request(`${pathname}${search}`, init);
  };
}
