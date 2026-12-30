// Parent side. Only observation reconnects; no failed input, original task or
// continuation is ever replayed on a replacement link.
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { validateActivity, type ActivityReadResult } from "./activity.ts";
import { displayText } from "./human-control.ts";
import { isQuestionId as uuid, parseQuestionRequest, type QuestionRequest } from "./question-protocol.ts";
import { MAX_CONTROL_BYTES, type Delivery, type PiInput } from "./pi-control.ts";
import { sshOptions, stageSshAssets } from "./ssh-bootstrap.ts";
import { createDetachedSurface, createSurfaceSplit, type SurfaceKind } from "./tmux.ts";
import type { Inference } from "./inference-relay.ts";
import type { SshNameRegistryEntry } from "./session.ts";

type Assets = Awaited<ReturnType<typeof stageSshAssets>>;
export type Snapshot = { activity: ActivityReadResult; question: QuestionRequest | null };
export type RemoteResult = { code: number; expired: boolean; summary: string };

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("SSH control unavailable");
}

function snapshot(reply: any): Snapshot {
  const question = parseQuestionRequest(reply.question);
  check(reply.question === null || (question && question.question.length <= MAX_CONTROL_BYTES));
  return { question, activity: validateActivity(reply.activity?.activity, reply.run) };
}

export function viewer(connection: string, run: string, kind: SurfaceKind) {
  check(uuid(run));
  // tmux executes argv directly. A closed viewer has no completion semantics.
  const argv = ["ssh", "-tt", ...sshOptions, "--", connection, `exec tmux -L pi-${run} attach-session -t =pi-${run}`];
  return kind === "detached" ? createDetachedSurface("ssh", argv) :
    createSurfaceSplit("ssh", "right", process.env.TMUX_PANE, argv);
}

export class SshControl {
  run = randomUUID() as string;
  saved: SshNameRegistryEntry;
  grace: number;
  signal: AbortSignal;
  route: "pending" | "direct" | "relay" = "pending";
  inference?: Inference;
  omitted: string[] = [];
  private link?: Assets;
  private reconnect: () => Promise<Assets>;
  private queue = Promise.resolve();
  private lastContact = performance.now();
  private terminal?: RemoteResult;

  constructor(saved: SshNameRegistryEntry, grace: number, signal: AbortSignal, link: Assets, reconnect: () => Promise<Assets>) {
    this.saved = saved;
    this.grace = grace;
    this.signal = signal;
    this.link = link;
    this.reconnect = reconnect;
    signal.addEventListener("abort", () => this.disconnect(), { once: true });
  }

  disconnect() {
    this.link?.stop();
    this.link = undefined;
  }

  // One bounded exchange at a time. A mismatched reply poisons the link.
  private exchange(op: string, data: object = {}) {
    const link = this.link;
    const request = this.queue.then(async () => {
      check(link && link === this.link && !this.signal.aborted && !this.terminal);
      const id = randomUUID();
      const { sessionId } = this.saved;
      const timeout = setTimeout(link.stop, 4500);
      try {
        link.send({ op, id, run: this.run, ...data });
        const reply = await link.receive();
        check(link === this.link && reply.id === id && reply.version === 1 && reply.sessionId === sessionId);
        if (op === "open" && "resume" in data && data.resume === true && !reply.launched && !reply.terminal) {
          check(uuid(reply.run));
          this.run = reply.run;
        }
        check(reply.run === this.run);
        if (reply.route !== undefined) {
          check((reply.route === "relay" || reply.route === "direct") && (this.route === "pending" || this.route === reply.route));
          this.route = reply.route;
        }
        if (reply.omitted !== undefined) {
          check(Array.isArray(reply.omitted) && reply.omitted.every((s: unknown) =>
            typeof s === "string" && /^[A-Za-z0-9_-]+$/.test(s)));
          this.omitted = reply.omitted;
        }
        if (reply.inference !== undefined) {
          check(op === "poll" && this.inference && reply.route === "relay" && !reply.terminal);
          this.inference.receive(reply.inference);
        }
        this.lastContact = performance.now();
        if (reply.terminal) {
          const { code, expired, summary } = reply.terminal;
          check((code === 0 || code === 1) && typeof expired === "boolean" && typeof summary === "string" && summary.length <= 65536);
          this.terminal = { code, expired, summary: displayText(summary) };
        }
        return reply;
      } catch (error) {
        if (link === this.link) this.disconnect();
        throw error;
      } finally { clearTimeout(timeout); }
    });
    this.queue = request.then(() => {}, () => {});
    return request;
  }

  private openRequest() {
    const { sessionId, digest } = this.saved;
    return { sessionId, digest, grace: this.grace };
  }

  private async restore() {
    this.signal.throwIfAborted();
    const next = await this.reconnect();
    if (this.signal.aborted) { next.stop(); this.signal.throwIfAborted(); }
    this.link = next;
    return this.exchange("open", this.openRequest());
  }

  async start(role: object, task: string, resume: boolean) {
    check(task.trim() && Buffer.byteLength(JSON.stringify(task)) < MAX_CONTROL_BYTES - 256);
    let reply;
    try {
      reply = await this.exchange("open", { ...this.openRequest(), create: !resume, resume, role, task });
    } catch (error) {
      // If the launch receipt was lost, probe only the exact proposed run.
      // Never send the task or a live continuation a second time.
      if (this.link || this.signal.aborted) throw error;
      reply = await this.restore();
      check(!reply.launched);
      return { live: false, first: !reply.terminal ? snapshot(reply) : undefined };
    }
    return { live: resume && !reply.launched && !reply.terminal, first: !reply.terminal ? snapshot(reply) : undefined };
  }

  async watch(observe: (snapshot: Snapshot) => void): Promise<RemoteResult | undefined> {
    let interval = 500;
    while (!this.signal.aborted && !this.terminal) {
      try { await delay(interval, undefined, { signal: this.signal }); } catch { break; }
      if (this.terminal) break;
      try {
        let reply;
        if (!this.link) {
          // Last probe can still recover an offline completion or expiry.
          const end = this.lastContact + this.grace * 1000 + 5000;
          if (performance.now() > end) break;
          reply = await this.restore();
        } else reply = await this.exchange("poll", { inference: this.inference?.poll() });
        if (this.inference?.closed) break;
        if (!this.terminal && !this.signal.aborted) observe(snapshot(reply));
        interval = this.route === "relay" ? 120 : 500;
      } catch {
        this.disconnect();
        interval = Math.min(interval * 2, this.grace * 200, 10000);
      }
    }
    this.inference?.close();
    this.disconnect();
    return this.terminal;
  }

  async input(input: PiInput): Promise<Delivery> {
    if (!this.link || this.terminal || this.signal.aborted) return "unavailable";
    try {
      const { status } = await this.exchange("input", { input });
      if (status === "unavailable" || status === "rejected" ||
          status === (input.type === "steer" ? "submitted" : "delivered")) return status;
    } catch { /* no retry after a possible write */ }
    return "unconfirmed";
  }

  async read(cursor = 0) {
    const { page } = await this.exchange("read", { cursor });
    check(Number.isSafeInteger(page?.cursor) && page.cursor >= cursor && typeof page.more === "boolean" &&
      typeof page.truncated === "boolean" && Array.isArray(page.messages) && page.messages.length <= 32);
    const messages = page.messages.map((entry: any) => {
      check(["user", "assistant", "toolResult"].includes(entry?.role) && typeof entry.text === "string" && entry.text.length <= 8192);
      return { role: entry.role, text: displayText(entry.text) };
    });
    return { messages, cursor: page.cursor, more: page.more, truncated: page.truncated };
  }
}
