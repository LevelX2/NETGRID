"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { useMaintenanceDraftGuard } from "../../app/maintenance/maintenance-draft-guard";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import {
  betaPlayerStates,
  timestampMs,
  visibleBetaAccounts,
  type BetaAdminAction,
  type BetaAdminRow,
  type BetaRowFilter,
  type BetaRowSort,
  type BetaTimestamp,
} from "./beta-administration-client";

export type BasicBetaAdminAccount = Pick<
  BetaAdminRow,
  "accountId" | "loginName" | "displayName" | "status"
> & { role: "admin" | "user"; createdAt?: BetaTimestamp };

const rowFilters = ["all", "blocked", ...betaPlayerStates] as const;
const rowSorts = ["name", "registered", "queue", "activity"] as const;
const actions = ["release", "endSessions", "block", "unblock"] as const;
type RowAction = (typeof actions)[number];
const areas = [
  "menu",
  "collection",
  "deck_editor",
  "lobby",
  "ai",
  "human",
] as const;
type Area = (typeof areas)[number];
function isArea(area: unknown): area is Area {
  return areas.some((value) => value === area);
}

function useDate() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("BetaAdministration");
  return (value: BetaTimestamp | undefined) => {
    const date = timestampMs(value);
    return date === undefined
      ? t("missing")
      : formatAppDateTime(date, locale, {
          dateStyle: "short",
          timeStyle: "medium",
        });
  };
}

type AccountDraft = { note?: string; priority?: boolean };

function AccountActions({
  row,
  busy,
  perform,
  draft,
  onDraft,
}: {
  row: BetaAdminRow;
  busy: boolean;
  perform: (change: BetaAdminAction) => Promise<boolean>;
  draft: AccountDraft;
  onDraft: (draft: AccountDraft) => void;
}) {
  const t = useTranslations("BetaAdministration");
  const disabled = row.status === "deleted" || busy;
  async function save(event: FormEvent) {
    event.preventDefault();
    if (
      await perform({
        action: "updateAccount",
        accountId: row.accountId,
        note: draft.note ?? row.note ?? "",
        priority: draft.priority ?? row.priority,
      })
    )
      onDraft({});
  }
  function change(action: RowAction) {
    if (
      action !== "unblock" &&
      !window.confirm(t(`confirm.${action}`, { name: row.displayName }))
    )
      return;
    void perform({ action, accountId: row.accountId });
  }
  return (
    <details>
      <summary>{t("manage")}</summary>
      <form
        className="accountSegmentContent"
        onSubmit={(event) => void save(event)}
      >
        <label>
          {t("accountNote")}{" "}
          <textarea
            maxLength={2000}
            value={draft.note ?? row.note ?? ""}
            onChange={(event) =>
              onDraft({ ...draft, note: event.target.value })
            }
            disabled={disabled}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={draft.priority ?? row.priority}
            onChange={(event) =>
              onDraft({ ...draft, priority: event.target.checked })
            }
            disabled={disabled}
          />{" "}
          {t("priority")}
        </label>
        <button
          className="button"
          type="submit"
          disabled={disabled || Object.keys(draft).length === 0}
        >
          {t("saveAccount")}
        </button>
      </form>
      <div className="accountHeaderActions">
        {actions
          .filter((action) =>
            action === "block"
              ? row.status !== "disabled"
              : action === "unblock"
                ? row.status === "disabled"
                : true,
          )
          .map((action) => (
            <button
              key={action}
              className="button"
              type="button"
              disabled={
                disabled ||
                (action === "release" &&
                  row.state !== "seated" &&
                  row.state !== "offered")
              }
              onClick={() => change(action)}
            >
              {t(`actions.${action}`)}
            </button>
          ))}
      </div>
    </details>
  );
}

export function BetaPlayerAccounts({
  accounts,
  baseAccounts = [],
  now = Date.now(),
  busy,
  perform,
  renderLocalAction,
}: {
  accounts?: readonly BetaAdminRow[] | undefined;
  baseAccounts?: readonly BasicBetaAdminAccount[] | undefined;
  now?: number;
  busy: boolean;
  perform?: (change: BetaAdminAction) => Promise<boolean>;
  renderLocalAction?: (accountId: string) => ReactNode;
}) {
  const locale = useLocale();
  const t = useTranslations("BetaAdministration");
  const accountText = useTranslations("Account.panel");
  const activeText = useTranslations("Maintenance.accounts")("active");
  const date = useDate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<BetaRowFilter>("all");
  const [sort, setSort] = useState<BetaRowSort>("name");
  const [drafts, setDrafts] = useState<Record<string, AccountDraft>>({});
  useMaintenanceDraftGuard(Object.keys(drafts).length !== 0 || busy);
  const updateDraft = (accountId: string, draft: AccountDraft) => {
    setDrafts((previous) => {
      const next = { ...previous };
      if (Object.keys(draft).length === 0) delete next[accountId];
      else next[accountId] = draft;
      return next;
    });
  };

  const roles = new Map(
    baseAccounts.map((account) => [account.accountId, account.role]),
  );
  const richRows = new Set(accounts?.map((row) => row.accountId));
  const merged = new Map<string, BetaAdminRow>();
  for (const row of baseAccounts) {
    merged.set(row.accountId, {
      accountId: row.accountId,
      loginName: row.loginName,
      displayName: row.displayName,
      status: row.status,
      state: "outside",
      createdAt: row.createdAt ?? null,
      priority: false,
    });
  }
  for (const row of accounts ?? []) merged.set(row.accountId, row);
  const rows = [...merged.values()];
  const columns =
    accounts === undefined
      ? (["account", "status", "created", "edit"] as const)
      : ([
          "account",
          "status",
          "area",
          "lastLogin",
          "session",
          "seated",
          "activity",
          "match",
          "queue",
          "created",
          "edit",
        ] as const);
  const filters =
    accounts === undefined ? (["all", "blocked"] as const) : rowFilters;
  const sorts =
    accounts === undefined ? (["name", "registered"] as const) : rowSorts;
  return (
    <>
      <div className="accountHeaderActions">
        <label>
          {t("search")}{" "}
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          {t("filter")}{" "}
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as BetaRowFilter)}
          >
            {filters.map((value) => (
              <option key={value} value={value}>
                {t(`filters.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("sort")}{" "}
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as BetaRowSort)}
          >
            {sorts.map((value) => (
              <option key={value} value={value}>
                {t(`sorts.${value}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        className="betaAdminTableScroll"
        tabIndex={0}
        role="region"
        aria-label={t("players")}
      >
        <table className="betaAdminTable">
          <thead>
            <tr>
              {columns.map((key) => (
                <th key={key} scope="col">
                  {t(`columns.${key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleBetaAccounts(rows, {
              query,
              filter,
              sort,
              locale,
            }).map((row) => {
              const when = timestampMs(row.queuedAt);
              const minutes =
                when === undefined
                  ? null
                  : Math.floor(Math.max(0, now - when) / 60000);
              return (
                <tr key={row.accountId}>
                  <th scope="row">
                    {row.displayName}
                    <br />
                    <small>{row.loginName}</small>
                    {roles.get(row.accountId) === "admin" && (
                      <>
                        <br />
                        <small>{accountText("admin")}</small>
                      </>
                    )}
                  </th>
                  <td>
                    {richRows.has(row.accountId)
                      ? t(`filters.${row.state}`)
                      : row.status === "active"
                        ? activeText
                        : null}
                    {row.status === "disabled" && (
                      <>
                        <br />
                        {t("filters.blocked")}
                      </>
                    )}
                    {row.status === "deleted" && (
                      <>
                        <br />
                        {t("deleted")}
                      </>
                    )}
                    {row.priority && (
                      <>
                        <br />
                        {t("priority")}
                      </>
                    )}
                  </td>
                  {accounts !== undefined && (
                    <>
                      <td>
                        {isArea(row.area)
                          ? t(`areas.${row.area}`)
                          : t("missing")}
                      </td>
                      <td>{date(row.lastLoginAt)}</td>
                      <td>{date(row.sessionStartedAt)}</td>
                      <td>{date(row.seatedAt)}</td>
                      <td>{date(row.lastActivityAt)}</td>
                      <td>{row.matchId ?? t("missing")}</td>
                      <td>
                        {row.queuePosition ?? t("missing")}
                        {minutes !== null && (
                          <>
                            <br />
                            {t("waitingMinutes", { minutes })}
                          </>
                        )}
                      </td>
                    </>
                  )}
                  <td>{date(row.createdAt)}</td>
                  <td>
                    {richRows.has(row.accountId) && perform ? (
                      <AccountActions
                        row={row}
                        busy={busy}
                        perform={perform}
                        draft={drafts[row.accountId] ?? {}}
                        onDraft={(draft) => updateDraft(row.accountId, draft)}
                      />
                    ) : renderLocalAction ? (
                      (renderLocalAction(row.accountId) ?? t("missing"))
                    ) : (
                      t("missing")
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
