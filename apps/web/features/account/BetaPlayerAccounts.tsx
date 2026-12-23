"use client";

import {
  Fragment,
  useId,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { useMaintenanceDraftGuard } from "../../app/maintenance/maintenance-draft-guard";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import { copyTextToClipboard } from "../../lib/clipboard";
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
  "watching",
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
  inline = false,
}: {
  row: BetaAdminRow;
  busy: boolean;
  perform: (change: BetaAdminAction) => Promise<boolean>;
  draft: AccountDraft;
  onDraft: (draft: AccountDraft) => void;
  inline?: boolean;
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
  const contents = (
    <>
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
    </>
  );
  return inline ? (
    <div className="maintenanceAccountActions">{contents}</div>
  ) : (
    <details>
      <summary>{t("manage")}</summary>
      {contents}
    </details>
  );
}

function MatchIdentifier({ value }: { value: string }) {
  const t = useTranslations("BetaAdministration");
  const [result, setResult] = useState<"copied" | "copyFailed">();
  return (
    <div className="maintenanceMatchIdentifier">
      <code>{value}</code>
      <button
        className="button"
        type="button"
        onClick={async () => {
          let copied = false;
          try {
            copied = await copyTextToClipboard(value);
          } catch {
            /* report failure below */
          }
          setResult(copied ? "copied" : "copyFailed");
        }}
      >
        {t("copyMatchId")}
      </button>
      {result && <small role="status">{t(result)}</small>}
    </div>
  );
}

export function BetaPlayerAccounts({
  accounts,
  baseAccounts = [],
  now = Date.now(),
  busy,
  perform,
  renderLocalAction,
  presentation,
}: {
  accounts?: readonly BetaAdminRow[] | undefined;
  baseAccounts?: readonly BasicBetaAdminAccount[] | undefined;
  now?: number;
  busy: boolean;
  perform?: (change: BetaAdminAction) => Promise<boolean>;
  renderLocalAction?: (accountId: string) => ReactNode;
  presentation?: "maintenance" | undefined;
}) {
  const locale = useLocale();
  const t = useTranslations("BetaAdministration");
  const accountText = useTranslations("Account.panel");
  const activeText = useTranslations("Maintenance.accounts")("active");
  const date = useDate();
  const maintenance = presentation === "maintenance";
  const compact = maintenance && accounts !== undefined;
  const detailsId = useId();
  const [openAccount, setOpenAccount] = useState<string>();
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
      : compact
        ? ([
            "account",
            "email",
            "status",
            "area",
            "activity",
            "queue",
            "edit",
          ] as const)
        : ([
            "account",
            "email",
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
  const visibleRows = visibleBetaAccounts(rows, {
    query,
    filter,
    sort,
    locale,
  });
  const label = (key: (typeof columns)[number]) =>
    maintenance ? (
      <span className="maintenanceCellLabel" aria-hidden="true">
        {t(`columns.${key}`)}
      </span>
    ) : null;
  return (
    <>
      <div
        className={
          maintenance ? "maintenanceAccountFilters" : "accountHeaderActions"
        }
      >
        <label>
          {t("search")}{" "}
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setOpenAccount(undefined);
              setQuery(event.target.value);
            }}
          />
        </label>
        <label>
          {t("filter")}{" "}
          <select
            value={filter}
            onChange={(event) => {
              setOpenAccount(undefined);
              setFilter(event.target.value as BetaRowFilter);
            }}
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
        {maintenance && (
          <p className="maintenanceAccountCount">
            {t("accountCount", {
              count: visibleRows.length,
              total: rows.length,
            })}
          </p>
        )}
      </div>
      <div
        className="betaAdminTableScroll"
        tabIndex={0}
        role="region"
        aria-label={t("players")}
      >
        <table
          role={maintenance ? "table" : undefined}
          className={
            maintenance
              ? "betaAdminTable maintenanceAccountTable"
              : "betaAdminTable"
          }
        >
          <thead role={maintenance ? "rowgroup" : undefined}>
            <tr role={maintenance ? "row" : undefined}>
              {columns.map((key) => (
                <th
                  key={key}
                  scope="col"
                  className={key === "email" ? "betaAdminEmail" : undefined}
                  role={maintenance ? "columnheader" : undefined}
                >
                  {t(`columns.${key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role={maintenance ? "rowgroup" : undefined}>
            {visibleRows.map((row) => {
              const when = timestampMs(row.queuedAt);
              const minutes =
                when === undefined
                  ? null
                  : Math.floor(Math.max(0, now - when) / 60000);
              const open = openAccount === row.accountId;
              const panelId = `${detailsId}-${row.accountId}`;
              const canManage = richRows.has(row.accountId) && perform;
              const region = row.area;
              const cellRole = maintenance ? "cell" : undefined;
              return (
                <Fragment key={row.accountId}>
                  <tr
                    role={maintenance ? "row" : undefined}
                    className={
                      maintenance ? "maintenanceAccountSummary" : undefined
                    }
                  >
                    <th
                      scope="row"
                      role={maintenance ? "rowheader" : undefined}
                    >
                      <bdi>{row.displayName}</bdi>
                      <br />
                      <small>{row.loginName}</small>
                      {roles.get(row.accountId) === "admin" && (
                        <>
                          <br />
                          <small>{accountText("admin")}</small>
                        </>
                      )}
                    </th>
                    {accounts !== undefined && (
                      <td role={cellRole} className="betaAdminEmail">
                        {label("email")}
                        {row.email ?? t("noEmail")}
                      </td>
                    )}
                    <td role={cellRole}>
                      {label("status")}
                      {!compact && richRows.has(row.accountId)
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
                        <td role={cellRole}>
                          {label("area")}
                          {compact && richRows.has(row.accountId) && (
                            <>
                              {t(`filters.${row.state}`)}
                              <br />
                            </>
                          )}
                          {isArea(region) ? t(`areas.${region}`) : t("missing")}
                        </td>
                        {!compact && (
                          <>
                            <td>{date(row.lastLoginAt)}</td>
                            <td>{date(row.sessionStartedAt)}</td>
                            <td>{date(row.seatedAt)}</td>
                          </>
                        )}
                        <td role={cellRole}>
                          {label("activity")}
                          {date(row.lastActivityAt)}
                        </td>
                        {!compact && <td>{row.matchId ?? t("missing")}</td>}
                        <td role={cellRole}>
                          {label("queue")}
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
                    {!compact && (
                      <td role={cellRole}>
                        {label("created")}
                        {date(row.createdAt)}
                      </td>
                    )}
                    <td role={cellRole}>
                      {canManage && compact ? (
                        <button
                          className="button"
                          type="button"
                          aria-label={t("manageAccount", {
                            name: row.displayName,
                          })}
                          aria-expanded={open}
                          aria-controls={panelId}
                          onClick={() =>
                            setOpenAccount(open ? undefined : row.accountId)
                          }
                        >
                          {t("manage")}
                        </button>
                      ) : canManage ? (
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
                  {compact && canManage && (
                    <tr role="row" hidden={!open}>
                      <td
                        role="cell"
                        colSpan={columns.length}
                        id={panelId}
                        className="maintenanceAccountDetail"
                      >
                        {open && (
                          <>
                            <dl className="maintenanceAccountFacts">
                              <div>
                                <dt>{t("columns.created")}</dt>
                                <dd>{date(row.createdAt)}</dd>
                              </div>
                              <div>
                                <dt>{t("columns.lastLogin")}</dt>
                                <dd>{date(row.lastLoginAt)}</dd>
                              </div>
                              <div>
                                <dt>{t("columns.session")}</dt>
                                <dd>{date(row.sessionStartedAt)}</dd>
                              </div>
                              <div>
                                <dt>{t("columns.seated")}</dt>
                                <dd>{date(row.seatedAt)}</dd>
                              </div>
                              <div className="maintenanceAccountMatch">
                                <dt>{t("columns.match")}</dt>
                                <dd>
                                  {row.matchId ? (
                                    <MatchIdentifier
                                      key={row.matchId}
                                      value={row.matchId}
                                    />
                                  ) : (
                                    t("missing")
                                  )}
                                </dd>
                              </div>
                            </dl>
                            <AccountActions
                              inline
                              row={row}
                              busy={busy}
                              perform={perform}
                              draft={drafts[row.accountId] ?? {}}
                              onDraft={(draft) =>
                                updateDraft(row.accountId, draft)
                              }
                            />
                          </>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
