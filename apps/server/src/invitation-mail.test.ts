import { createServer } from "node:net";
import { describe, expect, it } from "vitest";
import { isInvitationAddress } from "@netgrid/shared";
import {
  configuredAccountMailer,
  configuredInvitationMailer,
  isMailRequest,
} from "./invitation-mail";
import { loadDeploymentConfig } from "./internet-hardening";

const lan = loadDeploymentConfig({} as NodeJS.ProcessEnv);
const cfg = {
  ...lan,
  profile: "private_internet" as const,
  webBaseUrl: "https://play.example.org",
};
const env = {
  NETGRID_SMTP_HOST: "127.0.0.1",
  NETGRID_SMTP_FROM: "einladung@example.org",
  NETGRID_SMTP_BOUNCE: "bounces@example.org",
};
const token = "a".repeat(43);

describe("invitation SMTP", () => {
  it("requires explicit private deployment and SMTP for account verification", () => {
    const send = async () => {};
    expect(
      configuredAccountMailer("private_internet", send, "off"),
    ).toBeUndefined();
    expect(() =>
      configuredAccountMailer("private_internet", undefined, "optional"),
    ).toThrow("invalid_account_email_config");
    expect(
      configuredAccountMailer("private_internet", send, "optional"),
    ).toEqual({ mode: "optional", send });
    expect(() =>
      configuredAccountMailer("private_internet", undefined, "required"),
    ).toThrow("invalid_account_email_config");
    expect(() =>
      configuredAccountMailer(lan.profile, send, "required"),
    ).toThrow("invalid_account_email_config");
    expect(() =>
      configuredAccountMailer("private_internet", send, "yes"),
    ).toThrow("invalid_account_email_config");
  });
  it("is opt-in and accepts a single address and a supported language only", () => {
    expect(
      configuredInvitationMailer(cfg, {} as NodeJS.ProcessEnv),
    ).toBeUndefined();
    expect(() =>
      configuredInvitationMailer(cfg, env as NodeJS.ProcessEnv),
    ).toThrow("invalid_invitation_mail_config");
    expect(() =>
      configuredInvitationMailer(cfg, {
        ...env,
        NETGRID_SMTP_PORT: "25",
        NETGRID_SMTP_USER: "test",
      } as NodeJS.ProcessEnv),
    ).toThrow("invalid_invitation_mail_config");
    expect(isInvitationAddress("netgrid+test@example.com")).toBe(true);
    for (const email of [
      "",
      "a@b",
      "two..dots@example.org",
      "a@b.example,c@d.example",
      "a@example.org\r\nBcc: other@example.org",
      "a@example.org\n",
      "Name <a@example.org>",
    ])
      expect(isInvitationAddress(email)).toBe(false);
    expect(
      isMailRequest({
        email: "a@example.org",
        inviteToken: token,
        locale: "it",
      }),
    ).toBe(false);
    expect(
      isMailRequest({
        email: "a@example.org",
        inviteToken: token + "\n",
        locale: "en",
      }),
    ).toBe(false);
  });
  it("sends multipart invitations over loopback and surfaces a rejected delivery", async () => {
    const captures: string[] = [];
    const commands: string[] = [];
    let reject = false;
    const server = createServer((socket) => {
      socket.setEncoding("utf8");
      socket.write("220 local.test ESMTP\r\n");
      let buffer = "";
      let data = false;
      socket.on("data", (chunk) => {
        buffer += chunk;
        while (buffer.includes("\r\n")) {
          if (data) {
            const end = buffer.indexOf("\r\n.\r\n");
            if (end < 0) return;
            captures.push(buffer.slice(0, end));
            buffer = buffer.slice(end + 5);
            data = false;
            socket.write(
              reject ? "550 delivery refused\r\n" : "250 queued\r\n",
            );
            continue;
          }
          const end = buffer.indexOf("\r\n");
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          commands.push(line);
          if (line === "DATA") {
            data = true;
            socket.write("354 continue\r\n");
          } else if (line === "QUIT") socket.end("221 done\r\n");
          else socket.write("250 OK\r\n");
        }
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    try {
      const addr = server.address();
      if (!addr || typeof addr === "string") throw Error("missing smtp port");
      const settings = {
        ...env,
        NETGRID_SMTP_PORT: String(addr.port),
      } as NodeJS.ProcessEnv;
      for (const [locale, button] of [
        ["de", "Konto aktivieren"],
        ["en", "Activate account"],
        ["fr", "Activer mon compte"],
      ] as const) {
        const mail = configuredInvitationMailer(cfg, settings)!;
        const email = `player-${locale}@example.org`;
        const beforeCommands = commands.length;
        const beforeCaptures = captures.length;
        await mail({
          email,
          locale,
          inviteToken: token,
          expiresAt: null,
        });
        expect(
          commands
            .slice(beforeCommands)
            .filter((line) => line.startsWith("RCPT TO:")),
        ).toEqual([`RCPT TO:<${email}>`]);
        expect(captures).toHaveLength(beforeCaptures + 1);
        const msg = captures.at(-1)!.replace(/=\r\n/g, "").replace(/=3D/g, "=");
        expect(msg).toContain("From: NETGRID <einladung@example.org>");
        expect(msg).toContain(`\r\nTo: ${email}\r\n`);
        expect(msg).toContain("multipart/alternative");
        expect(msg).toContain("text/plain");
        expect(msg).toContain("text/html");
        expect(msg).toContain("cid:netgrid-wordmark");
        expect(msg).toContain("Content-ID: <netgrid-wordmark>");
        expect(msg).toContain("Content-Type: image/png");
        expect(msg).toContain(button);
        expect(
          msg.split("https://play.example.org/#invite=" + token),
        ).toHaveLength(3);
        expect(msg.split(token)).toHaveLength(5);
      }
      const mailer = configuredAccountMailer(
        "private_internet",
        configuredInvitationMailer(cfg, settings),
        "required",
      )!;
      for (const kind of ["verify", "recover", "bind", "changed"] as const) {
        const email = "player@example.org";
        await mailer.send(
          kind === "changed"
            ? { kind, email }
            : { kind, email, token: kind === "bind" ? "12345678" : token },
        );
        const msg = captures.at(-1)!.replace(/=\r\n/g, "").replace(/=3D/g, "=");
        expect(msg).not.toContain("image/png");
        if (kind === "verify" || kind === "recover")
          expect(msg).toContain(
            "https://play.example.org/account-access#" + kind + "=" + token,
          );
        else if (kind === "bind") expect(msg).toContain("12345678");
        else expect(msg).not.toContain(token);
      }
      expect(configuredInvitationMailer(lan, settings)).toBeUndefined();
      const send = configuredInvitationMailer(cfg, settings)!;
      const message = {
        email: "player@example.org",
        locale: "en" as const,
        inviteToken: token,
        expiresAt: "2030-01-01T14:00:00Z",
      };
      await send(message);
      const msg = captures.at(-1)!.replace(/=\r\n/g, "").replace(/=3D/g, "=");
      expect(msg).toContain(cfg.webBaseUrl + "/#invite=" + token);
      expect(msg).toContain("Valid until");
      expect(commands).toContain("MAIL FROM:<bounces@example.org>");
      expect(commands).toContain("RCPT TO:<player@example.org>");
      reject = true;
      await expect(send(message)).rejects.toThrow();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
