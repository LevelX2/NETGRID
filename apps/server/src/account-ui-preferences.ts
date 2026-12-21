import {
  DEFAULT_PORTRAIT_ID,
  isApiAccountUiPreferences,
  isProfileOptions,
  type ApiAccountUiPreferences,
} from "@netgrid/shared";
import type { DatabaseSync } from "node:sqlite";
import {
  openSqliteAccountDatabase,
  runSqliteStorageOperation,
} from "./storage-sqlite";

export class AccountUiPreferencesError extends Error {
  readonly code = "account_ui_preferences_invalid";

  constructor() {
    super("account_ui_preferences_invalid");
  }
}

export interface AccountUiPreferenceStorage {
  loadForAccount(
    accountId: string,
  ): Promise<ApiAccountUiPreferences | undefined>;
  saveForAccount(
    accountId: string,
    preferences: Partial<ApiAccountUiPreferences>,
  ): Promise<void>;
  deleteForAccount(accountId: string): Promise<void>;
  close?(): void;
}

export class InMemoryAccountUiPreferenceStorage implements AccountUiPreferenceStorage {
  private readonly records = new Map<string, ApiAccountUiPreferences>();

  async loadForAccount(
    accountId: string,
  ): Promise<ApiAccountUiPreferences | undefined> {
    const preferences = this.records.get(accountId);
    return preferences ? { ...preferences } : undefined;
  }

  async saveForAccount(
    accountId: string,
    preferences: Partial<ApiAccountUiPreferences>,
  ): Promise<void> {
    const previous = this.records.get(accountId);
    this.records.set(accountId, {
      chronicleWidth:
        preferences.chronicleWidth ?? previous?.chronicleWidth ?? "wide",
      ...((previous?.options || preferences.options) && {
        options: { ...previous?.options, ...preferences.options },
      }),
    });
  }

  async deleteForAccount(accountId: string): Promise<void> {
    this.records.delete(accountId);
  }
}

export class SqliteAccountUiPreferenceStorage implements AccountUiPreferenceStorage {
  private readonly db: DatabaseSync;

  constructor(options: { dbPath: string; backupDir?: string }) {
    this.db = openSqliteAccountDatabase(options);
  }

  async loadForAccount(
    accountId: string,
  ): Promise<ApiAccountUiPreferences | undefined> {
    const row = this.db
      .prepare(
        "SELECT preferences_json AS preferencesJson FROM account_ui_preferences WHERE account_id = ?",
      )
      .get(accountId) as { preferencesJson: string } | undefined;
    return row ? parsePreferences(JSON.parse(row.preferencesJson)) : undefined;
  }

  async saveForAccount(
    accountId: string,
    preferences: Partial<ApiAccountUiPreferences>,
  ): Promise<void> {
    runSqliteStorageOperation(() =>
      this.db
        .prepare(
          `
      INSERT INTO account_ui_preferences (account_id, preferences_json, updated_at)
      VALUES (?, json_patch('{"chronicleWidth":"wide"}', ?), ?)
      ON CONFLICT(account_id) DO UPDATE SET
        preferences_json = json_patch(account_ui_preferences.preferences_json, ?),
        updated_at = excluded.updated_at
    `,
        )
        .run(
          accountId,
          JSON.stringify(preferences),
          new Date().toISOString(),
          JSON.stringify(preferences),
        ),
    );
  }

  async deleteForAccount(accountId: string): Promise<void> {
    runSqliteStorageOperation(() =>
      this.db
        .prepare("DELETE FROM account_ui_preferences WHERE account_id = ?")
        .run(accountId),
    );
  }

  close(): void {
    this.db.close();
  }
}

export class AccountUiPreferenceService {
  constructor(private readonly storage: AccountUiPreferenceStorage) {}

  async load(accountId: string): Promise<ApiAccountUiPreferences> {
    const stored = await this.storage.loadForAccount(accountId);
    return {
      chronicleWidth: stored?.chronicleWidth ?? "wide",
      options: { portrait: DEFAULT_PORTRAIT_ID, ...stored?.options },
    };
  }

  async save(
    accountId: string,
    input: unknown,
  ): Promise<ApiAccountUiPreferences> {
    const preferences =
      input &&
      typeof input === "object" &&
      "options" in input &&
      !("chronicleWidth" in input) &&
      isProfileOptions(input.options) &&
      Object.keys(input.options).length
        ? { options: input.options }
        : parsePreferences(input);
    await this.storage.saveForAccount(accountId, preferences);
    return this.load(accountId);
  }

  async delete(accountId: string): Promise<void> {
    await this.storage.deleteForAccount(accountId);
  }

  close(): void {
    this.storage.close?.();
  }
}

function parsePreferences(input: unknown): ApiAccountUiPreferences {
  if (!isApiAccountUiPreferences(input)) throw new AccountUiPreferencesError();
  return {
    chronicleWidth: input.chronicleWidth,
    ...(input.options && { options: input.options }),
  };
}
