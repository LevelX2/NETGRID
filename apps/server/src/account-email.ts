import { randomBytes, randomInt } from "node:crypto";
import type { AccountStorage } from "./account-session";
import type { AccountMailer, AccountMailConfig } from "./invitation-mail";

type RegistrationProof = {
  /** Absent when the player registers without an invitation. */
  inviteHash?: string;
  email: string;
  until: number;
};
type Binding = {
  version: number;
  digest: string;
  email: string;
  until: number;
  attempts: number;
};

// Anyone may request these mails. The cap protects the sender's reputation
// against address lists that stay below the limits per client and address.
export const SELF_REGISTRATION_MAILS_PER_HOUR = 60;

// Short-lived proofs are process-local. A restart requires a fresh request,
// never a password or invitation stored in clear text.
export class AccountEmail {
  private readonly registrations = new Map<string, RegistrationProof>();
  private readonly bindings = new Map<string, Binding>();
  private readonly deliveries = new Map<string, number[]>();
  private selfRegistrationMails: number[] = [];
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(
    private readonly storage: AccountStorage,
    readonly configuredMode: AccountMailConfig["mode"],
    private readonly send: AccountMailer,
    private readonly hash: (token: string) => string,
    private readonly now: () => number,
  ) {
    this.timer = setInterval(() => this.expire(), 60_000);
    this.timer.unref();
  }

  /** Server control may demand an address, but never waive a required one. */
  registrationWithoutEmailOpen: () => boolean = () => true;

  get mode(): AccountMailConfig["mode"] {
    return this.registrationWithoutEmailOpen()
      ? this.configuredMode
      : "required";
  }

  close() {
    clearInterval(this.timer);
  }

  private expire() {
    const now = this.now();
    for (const [key, proof] of this.registrations)
      if (proof.until <= now) this.registrations.delete(key);
    for (const [key, proof] of this.bindings)
      if (proof.until <= now) this.bindings.delete(key);
    for (const [key, times] of this.deliveries) {
      while (times.length && times[0]! <= now - 3600000) times.shift();
      if (!times.length) this.deliveries.delete(key);
    }
  }

  private allow(
    email: string,
    purpose: "verify" | "recover",
    subject?: string,
  ) {
    this.expire();
    const keys = [this.hash(purpose + ":" + email)];
    if (subject) keys.push(subject);
    const now = this.now();
    if (
      this.deliveries.size >= 5000 ||
      keys.some((key) => {
        const times = this.deliveries.get(key);
        return times && (times.length >= 4 || times.at(-1)! > now - 60_000);
      })
    )
      return false;
    for (const key of keys)
      this.deliveries.set(key, [...(this.deliveries.get(key) ?? []), now]);
    return true;
  }

  selfRegistrationMailsExhausted() {
    const since = this.now() - 3600000;
    this.selfRegistrationMails = this.selfRegistrationMails.filter(
      (time) => time > since,
    );
    return (
      this.selfRegistrationMails.length >= SELF_REGISTRATION_MAILS_PER_HOUR
    );
  }

  async registration(inviteHash: string | undefined, email: string) {
    if (!this.allow(email, "verify", inviteHash)) return;
    if (inviteHash) this.invalidateRegistration(inviteHash);
    else this.invalidateSelfRegistration(email);
    if (await this.storage.emailOwner(email)) return;
    if (!inviteHash) {
      if (this.selfRegistrationMailsExhausted()) return;
      this.selfRegistrationMails.push(this.now());
    }
    const token = randomBytes(32).toString("base64url");
    const until = this.now() + 30 * 60_000;
    const digest = this.hash(token);
    this.registrations.set(digest, {
      email,
      until,
      ...(inviteHash ? { inviteHash } : {}),
    });
    try {
      await this.send({ kind: "verify", email, token });
    } catch (error) {
      this.registrations.delete(digest);
      throw error;
    }
  }

  registrationProof(token: string) {
    const proof = this.registrations.get(this.hash(token));
    return proof && proof.until > this.now() ? proof : undefined;
  }

  invalidateRegistration(inviteHash: string) {
    for (const [key, proof] of this.registrations)
      if (proof.inviteHash === inviteHash) this.registrations.delete(key);
  }

  invalidateSelfRegistration(email: string) {
    for (const [key, proof] of this.registrations)
      if (!proof.inviteHash && proof.email === email)
        this.registrations.delete(key);
  }

  async bind(id: string, version: number, email: string) {
    if (
      !this.allow(email, "verify", id) ||
      (await this.storage.verifiedEmail(id)) ||
      (await this.storage.emailOwner(email))
    )
      return;
    const token = randomInt(100_000_000).toString().padStart(8, "0");
    const proof = {
      email,
      version,
      digest: this.hash(id + ":" + token),
      attempts: 0,
      until: this.now() + 15 * 60_000,
    };
    this.bindings.set(id, proof);
    try {
      await this.send({ kind: "bind", email, token });
    } catch (error) {
      if (this.bindings.get(id) === proof) this.bindings.delete(id);
      throw error;
    }
  }

  async confirm(id: string, token: string) {
    const proof = this.bindings.get(id);
    if (!proof || proof.until <= this.now()) return false;
    if (++proof.attempts >= 5) this.bindings.delete(id);
    if (this.hash(id + ":" + token) !== proof.digest) return false;
    this.bindings.delete(id);
    return this.storage.verifyEmail(
      id,
      proof.version,
      proof.email,
      new Date(this.now()).toISOString(),
    );
  }

  async recover(
    email: string,
    issue: (id: string) => Promise<string | undefined>,
  ) {
    if (!this.allow(email, "recover")) return;
    const id = await this.storage.emailOwner(email);
    if (!id) return;
    const token = await issue(id);
    if (token) await this.send({ kind: "recover", email, token });
  }

  async passwordChanged(id: string) {
    this.bindings.delete(id);
    const email = await this.storage.verifiedEmail(id);
    if (email) await this.send({ kind: "changed", email });
  }
}
