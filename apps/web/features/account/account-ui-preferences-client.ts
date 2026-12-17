import {
  isApiAccountUiPreferences,
  type ApiAccountUiPreferences,
} from "@netgrid/shared";
import {
  AccountClientError,
  accountRequest,
  type AccountFetch,
} from "./account-client";

export async function loadAccountUiPreferences(
  fetcher: AccountFetch = fetch,
): Promise<ApiAccountUiPreferences> {
  return parseResponse(
    await accountRequest(fetcher, "/api/account/ui-preferences", {
      method: "GET",
    }),
  );
}

export async function saveAccountUiPreferences(
  preferences: Partial<ApiAccountUiPreferences>,
  csrfToken: string,
  fetcher: AccountFetch = fetch,
): Promise<ApiAccountUiPreferences> {
  return parseResponse(
    await accountRequest(fetcher, "/api/account/ui-preferences", {
      method: "PUT",
      headers: { "x-netgrid-csrf": csrfToken },
      body: JSON.stringify(preferences),
    }),
  );
}

function parseResponse(payload: unknown): ApiAccountUiPreferences {
  if (!isApiAccountUiPreferences(payload)) {
    throw new AccountClientError(
      "account_ui_preferences_invalid",
      "account_ui_preferences_response_invalid",
      200,
    );
  }
  return {
    chronicleWidth: payload.chronicleWidth,
    ...(payload.options && { options: payload.options }),
  };
}
