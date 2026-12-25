import { test, expect, type Page } from "@playwright/test";
import type {
  ApiSidePayload,
  ApiJoinMatchResponse,
} from "../../packages/shared/src/index";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import {
  BASE_URL,
  createHumanVsHumanLobby,
  createHumanVsAiGame,
  joinHumanVsHumanLobby,
  readyAndWaitForActive,
} from "./helpers/match-flow";

const server = process.env.NETGRID_E2E_SERVER_URL;
async function profiles(
  admin: Page,
  players: Array<{ page: Page; loginName: string; displayName: string }>,
) {
  if (!server) throw new Error("isolated_e2e_server_url_missing");
  const login = await admin.request.post(server + "/api/account/login", {
    headers: { origin: BASE_URL },
    data: {
      loginName: "stats_alpha",
      password: "Statistik Browser Alpha 2026!",
    },
  });
  expect(login.ok()).toBe(true);
  const account = await login.json();
  for (const { page, loginName, displayName } of players) {
    const invited = await admin.request.post(
      server + "/api/account/admin/invites",
      {
        headers: { origin: BASE_URL, "x-netgrid-csrf": account.csrfToken },
        data: { note: "Isolated pause/return E2E" },
      },
    );
    expect(invited.ok()).toBe(true);
    const invitation = await invited.json();
    const accepted = await page.request.post(
      server +
        `/api/account/invites/${encodeURIComponent(invitation.inviteToken)}/accept`,
      {
        headers: { origin: BASE_URL },
        data: {
          loginName,
          displayName,
          password: "Statistik Browser Beta 2026!",
        },
      },
    );
    expect(accepted.ok()).toBe(true);
    await page
      .context()
      .addCookies([{ name: "netgrid.locale", value: "de", url: BASE_URL }]);
  }
}
function watchReady(page: Page) {
  const frames: string[] = [];
  let readyId: string | undefined;
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      try {
        const message = JSON.parse(String(payload));
        if (typeof message.type === "string") frames.push(message.type);
        if (message.type === "account_ready") readyId = message.payload.readyId;
      } catch {
        /* not a JSON frame */
      }
    }),
  );
  return { frames, readyId: () => readyId };
}
async function pauseRequest(page: Page) {
  await page
    .getByRole("button", { name: de.MatchInterruption.partie, exact: true })
    .click();
  await page
    .getByRole("button", {
      name: de.MatchInterruption.requestPause,
      exact: true,
    })
    .click();
}
async function pauseResponse(
  page: Page,
  action: "accept" | "decline" | "withdraw",
) {
  const response = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/pause") &&
      response.request().postDataJSON().action === action,
  );
  await page
    .getByRole("button", { name: de.MatchInterruption[action], exact: true })
    .click();
  const result = await response;
  expect(result.ok()).toBe(true);
  return (await result.json()).actorPayload as ApiSidePayload;
}

test("two real account contexts reject, withdraw, pause, and automatically return to the exact saved timed match", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const hostContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const guestContext = await browser.newContext({
    viewport: { width: 430, height: 850 },
  });
  const observerContext = await browser.newContext();
  const adminContext = await browser.newContext();
  try {
    const host = await hostContext.newPage();
    let guest = await guestContext.newPage();
    const hostFrames = watchReady(host);
    let guestFrames = watchReady(guest);
    const admin = await adminContext.newPage();
    await profiles(admin, [
      { page: host, loginName: "pause_host", displayName: "PauseHost" },
      { page: guest, loginName: "pause_guest", displayName: "PauseGuest" },
    ]);
    await adminContext.close();
    const join = await createHumanVsHumanLobby(host, "runner", {
      visibility: "public",
      playerClock: true,
    });
    const matchId = new URL(join).searchParams.get("matchId")!;
    await joinHumanVsHumanLobby(guest, join);
    await readyAndWaitForActive(host, guest);
    expect(matchId).toBeTruthy();
    await observerContext.addCookies([
      { name: "netgrid.locale", value: "fr", url: BASE_URL },
    ]);
    const observer = await observerContext.newPage();
    await observer.goto(
      BASE_URL + `/spectate?matchId=${encodeURIComponent(matchId)}`,
    );
    await expect(observer.getByTestId("active-board")).toBeVisible();
    await pauseRequest(host);
    await expect(
      guest.getByRole("button", {
        name: de.MatchInterruption.accept,
        exact: true,
      }),
    ).toBeVisible();
    const declined = await pauseResponse(guest, "decline");
    expect(declined.matchInterruption).toBeUndefined();
    await expect(host.getByTestId("active-game")).toBeVisible();
    await expect(guest.getByTestId("active-game")).toBeVisible();
    await expect(
      host.getByRole("button", {
        name: de.MatchInterruption.withdraw,
        exact: true,
      }),
    ).toHaveCount(0);
    await pauseRequest(guest);
    const withdrawn = await pauseResponse(guest, "withdraw");
    expect(withdrawn.matchInterruption).toBeUndefined();
    await expect(
      host.getByRole("button", {
        name: de.MatchInterruption.accept,
        exact: true,
      }),
    ).toHaveCount(0);
    await pauseRequest(host);
    const hostReadyBefore = hostFrames.frames.filter(
      (event) => event === "account_ready",
    ).length;
    const guestReadyBefore = guestFrames.frames.filter(
      (event) => event === "account_ready",
    ).length;
    const saved = await pauseResponse(guest, "accept");
    expect(saved.matchInterruption?.reason).toBe("agreed_pause");
    expect(saved.matchInterruption?.clockFrozen).toBe(true);
    expect(saved.matchInterruption?.storage).toBe("saved");
    for (const page of [host, guest]) {
      await expect(page.getByTestId("active-game")).toHaveCount(0);
      await expect(
        page
          .locator(".continueGames")
          .getByText(de.MatchInterruption.reason.agreed_pause, {
            exact: false,
          }),
      ).toBeVisible();
      await expect(
        page
          .locator(".continueGames")
          .getByText(de.MatchInterruption.clockFrozen, { exact: false }),
      ).toBeVisible();
    }
    await expect(
      observer.getByText(fr.Spectate.matchInterrupted, { exact: true }),
    ).toBeVisible();
    await expect(observer.getByTestId("active-board")).toHaveCount(0);
    const storedDeadline = saved.matchInterruption!.resumeDeadline;
    const assertSaved = async () => {
      const response = await host.request.get(
        server + "/api/account/active-matches",
      );
      expect(response.ok()).toBe(true);
      const list = await response.json();
      const entry = list.matches.find(
        (item: { matchId: string }) => item.matchId === matchId,
      );
      expect(entry.matchInterruption.reason).toBe("agreed_pause");
      expect(entry.matchInterruption.resumeDeadline).toBe(storedDeadline);
      expect(entry.matchResumePending).toBeUndefined();
      expect(list.capacity.storedHuman.used).toBe(1);
      return entry.matchVersion as number;
    };
    await expect
      .poll(
        () =>
          hostFrames.frames.filter((event) => event === "account_ready").length,
      )
      .toBeGreaterThan(hostReadyBefore);
    await expect
      .poll(
        () =>
          guestFrames.frames.filter((event) => event === "account_ready")
            .length,
      )
      .toBeGreaterThan(guestReadyBefore);
    const knownVersion = await assertSaved();
    const account = await (
      await host.request.get(server + "/api/account/session")
    ).json();
    const stale = await host.request.post(
      server + `/api/account/matches/${matchId}/resume`,
      {
        headers: { origin: BASE_URL, "x-netgrid-csrf": account.csrfToken },
        data: {
          knownMatchVersion: knownVersion - 1,
          readyId: hostFrames.readyId(),
        },
      },
    );
    expect(stale.status()).toBe(409);
    expect((await stale.json()).error.code).toBe("stale_match");
    await assertSaved();
    const wrongGeneration = await host.request.post(
      server + `/api/account/matches/${matchId}/resume`,
      {
        headers: { origin: BASE_URL, "x-netgrid-csrf": account.csrfToken },
        data: {
          knownMatchVersion: knownVersion,
          readyId: "foreign-ready-generation",
        },
      },
    );
    expect(wrongGeneration.status()).toBe(409);
    expect((await wrongGeneration.json()).error.code).toBe(
      "match_resume_offline",
    );
    await assertSaved();
    const rejectResume = async (
      reason: "match_resume_busy" | "match_resume_offline",
    ) => {
      const response = host.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
          `/api/account/matches/${matchId}/resume`,
      );
      await host
        .locator(".continueGames")
        .getByRole("button", { name: de.MatchInterruption.resume, exact: true })
        .click();
      const failed = await response;
      expect(failed.status()).toBe(409);
      expect((await failed.json()).error.code).toBe(reason);
      await expect(host.getByTestId("active-game")).toHaveCount(0);
      await assertSaved();
    };
    await guest.close();
    await rejectResume("match_resume_offline");
    guest = await guestContext.newPage();
    guestFrames = watchReady(guest);
    await createHumanVsAiGame(guest, "pause-busy-counterexample", "runner");
    await rejectResume("match_resume_busy");
    await expect(guest.getByTestId("active-game")).toBeVisible();
    await guest
      .getByRole("button", { name: de.AppShell.topbar.forfeit, exact: true })
      .click();
    await guest
      .getByRole("alertdialog", { name: de.Notices.forfeitTitle })
      .getByRole("button", { name: de.Notices.forfeitConfirm })
      .click();
    await guest
      .getByRole("button", { name: "Board ansehen", exact: true })
      .click();
    await guest
      .getByRole("button", {
        name: de.AppShell.topbar.startScreen,
        exact: true,
      })
      .click();
    await expect(guest.getByTestId("setup-screen")).toBeVisible();
    // New language on a saved, explicitly non-active page. Device still has its account, not an old match socket.
    await guestContext.addCookies([
      { name: "netgrid.locale", value: "en", url: BASE_URL },
    ]);
    await guest.reload();
    await expect(
      guest.getByRole("button", {
        name: en.AppShell.navigation.recent,
        exact: true,
      }),
    ).toBeVisible();
    await guest
      .getByRole("button", { name: en.AppShell.navigation.recent, exact: true })
      .click();
    await expect(
      guest
        .locator(".continueGames")
        .getByText(en.MatchInterruption.reason.agreed_pause, { exact: false }),
    ).toBeVisible();
    await expect
      .poll(
        () =>
          guestFrames.frames.filter((event) => event === "account_ready")
            .length,
      )
      .toBeGreaterThan(0);
    await expect
      .poll(
        () =>
          hostFrames.frames.filter((event) => event === "account_ready").length,
      )
      .toBeGreaterThan(0);
    const resumedResponse = host.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
        `/api/account/matches/${matchId}/resume`,
    );
    await host
      .locator(".continueGames")
      .getByRole("button", { name: de.MatchInterruption.resume, exact: true })
      .click();
    const resumeResponse = await resumedResponse;
    expect(resumeResponse.ok()).toBe(true);
    const resumed = (await resumeResponse.json()) as ApiJoinMatchResponse;
    expect(resumed.matchId).toBe(matchId);
    expect(resumed.playerView?.stateVersion).toBe(
      saved.playerView.stateVersion,
    );
    expect(resumed.matchInterruption).toBeUndefined();
    await expect(host.getByTestId("active-game")).toBeVisible();
    await expect(guest.getByTestId("active-game")).toBeVisible();
    expect(guestFrames.frames).toContain("account_resume_probe");
    expect(
      guestFrames.frames.filter((event) => event === "account_match_resumed"),
    ).toHaveLength(1);
    await expect(observer.getByTestId("active-board")).toBeVisible();
    await guest.close();
    const notice = host.locator(".matchInterruptionNotice");
    await expect(
      notice.getByText(de.MatchInterruption.disconnectGrace, { exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      notice.getByText(de.MatchInterruption.technicalClock, { exact: true }),
    ).toBeVisible();
    await expect(
      notice.getByText(de.MatchInterruption.activeHold, { exact: true }),
    ).toHaveCount(0);
    await expect(
      notice.getByRole("button", {
        name: de.MatchInterruption.abort,
        exact: true,
      }),
    ).toHaveCount(0);
    await notice.locator("summary").click();
    await expect(notice.locator("details")).not.toHaveAttribute("open", "");
    await notice.locator("summary").click();
    await expect(
      notice.getByText(de.MatchInterruption.technicalClock, { exact: true }),
    ).toBeVisible();
    await expect(
      observer.getByText(fr.Spectate.matchInterrupted, { exact: true }),
    ).toBeVisible({ timeout: 60_000 });
    await expect(observer.getByTestId("active-board")).toHaveCount(0);
  } finally {
    await hostContext.close();
    await guestContext.close();
    await observerContext.close();
    await adminContext.close().catch(() => {});
  }
});
