// The web UI's login for the human's other devices (htdj, i-af3e): design/specs/documents.md.
// This computer itself needs none (host.ts says who asks).
import {
  type BinaryLike,
  createHash,
  randomBytes,
  type ScryptOptions,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { lstatSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { join, resolve } from "node:path";
import { parseEnv } from "node:util";
import type { DocumentReply } from "./documents.ts";
import { ensureFlumeDir, uiUrlSetting } from "./record.ts";

/** The two settings of the login, in `.flume/.env`. */
export const USERNAME = "FLUME_UI_USERNAME";
export const PASSWORD_HASH = "FLUME_UI_PASSWORD_HASH";

/** scrypt's cost: 32 MB and about 0.2 s. They are written in each hash, so they can be raised. */
const COST = { N: 32_768, r: 8, p: 3 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;
/** A hash that needs more than this is a typing mistake, and would stall the daemon. */
const MAX_MEMORY_BYTES = 128 * 1024 * 1024;
const MAX_P = 16;

interface Hash {
  cost: typeof COST;
  salt: Buffer;
  key: Buffer;
}

const derive = (password: string, salt: BinaryLike, cost: typeof COST) =>
  new Promise<Buffer>((resolve, reject) => {
    // Node's own limit is 32 MB, just too little for COST; scrypt needs some more than N * r * 128.
    const options: ScryptOptions = { ...cost, maxmem: 2 * MAX_MEMORY_BYTES };
    // One form of each accented letter: a phone and a terminal may send different ones.
    scrypt(password.normalize("NFC"), salt, KEY_BYTES, options, (e, key) =>
      e ? reject(e) : resolve(key),
    );
  });

/** A hash of `password` with a salt of its own: `scrypt:N:r:p:SALT:KEY`, in base64url. */
export async function hashPassword(password: string, cost = COST): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, cost);
  const { N, r, p } = cost;
  return ["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join(":");
}

/** The parts of a hash as hashPassword writes it; undefined when it is not one. */
function readHash(text: string): Hash | undefined {
  const m = /^scrypt:([1-9]\d{0,8}):([1-9]\d{0,8}):([1-9]\d{0,8}):([\w-]+):([\w-]+)$/.exec(text);
  if (!m) return undefined;
  const [N, r, p] = m.slice(1, 4).map(Number) as [number, number, number];
  const [salt, key] = m.slice(4).map((s) => Buffer.from(s, "base64url")) as [Buffer, Buffer];
  // scrypt itself wants N to be a power of 2, and below 2^(16r).
  const cost = Number.isInteger(Math.log2(N)) && N > 1 && Math.log2(N) < 16 * r;
  if (!cost || 128 * N * r > MAX_MEMORY_BYTES || p > MAX_P) return undefined;
  if (salt.length !== SALT_BYTES || key.length !== KEY_BYTES) return undefined;
  return { cost: { N, r, p }, salt, key };
}

/** Whether `text` is a hash that a password can be checked against. */
export const isHash = (text: string): boolean => readHash(text) !== undefined;

/** Whether `password` is the one `hash` was made from; false when `hash` is not a hash. */
export async function checkPassword(password: string, hash: string): Promise<boolean> {
  const h = readHash(hash);
  return h !== undefined && timingSafeEqual(await derive(password, h.salt, h.cost), h.key);
}

export type LoginState =
  | { state: "none" }
  | { state: "set"; username: string; hash: string }
  /** `message` names the file and the setting, and never holds a value. */
  | { state: "wrong"; message: string };
type Login = Extract<LoginState, { state: "set" }>;

/** The login of a workspace, as `.flume/.env` says now. Nothing of the file reaches process.env. */
export function loginState(ws: string | undefined): LoginState {
  if (ws === undefined) return { state: "none" };
  const file = join(ws, ".flume", ".env");
  const wrong = (message: string): LoginState => ({ state: "wrong", message });
  let text: string;
  try {
    text = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  } catch (e) {
    const { code } = e as NodeJS.ErrnoException;
    // A link that leads nowhere is a file that cannot be read, not a missing one.
    if (code === "ENOENT" && !lstatSync(file, { throwIfNoEntry: false })) return { state: "none" };
    return wrong(`cannot read ${file} (${code})`);
  }
  if (text.includes("\0")) return wrong(`${file} is not plain text (UTF-8)`);
  const values = parseEnv(text);
  const named = (name: string) => name.startsWith("FLUME_UI_");
  // parseEnv drops a line that has a name and no "=", so the lines are looked at too.
  const inLines = text
    .split("\n")
    .map((line, i) => ({ name: /^\s*(?:export\s+)?(FLUME_UI_\w*)/.exec(line)?.[1], at: i + 1 }))
    .filter((l): l is { name: string; at: number } => l.name !== undefined);
  if (inLines.length === 0 && !Object.keys(values).some(named)) return { state: "none" };
  const known = (name: string) => name === USERNAME || name === PASSWORD_HASH;
  const other = inLines.find((l) => !known(l.name));
  if (other || Object.keys(values).some((name) => named(name) && !known(name)))
    return wrong(
      `${other ? `line ${other.at} of ` : "a line of "}${file} starts with FLUME_UI_ but is neither ${USERNAME}= nor ${PASSWORD_HASH}=`,
    );
  const { [USERNAME]: username, [PASSWORD_HASH]: hash } = values;
  if (!username) return wrong(`${USERNAME} is missing or empty in ${file}`);
  if (!hash) return wrong(`${PASSWORD_HASH} is missing or empty in ${file}`);
  if (!isHash(hash))
    return wrong(`${PASSWORD_HASH} in ${file} is not a hash that flume ui hash-password made`);
  return { state: "set", username, hash };
}

/** What the human is told of a login that is wrong, on this computer only. */
export const wrongLogin = (message: string): string =>
  `the web UI's login lets no other device in: ${message}`;

const sha256 = (text: string) => createHash("sha256").update(text).digest();

/** Whether these log in. The password is checked also for a wrong username: both take as long. */
export async function opens(
  login: Login,
  username: string,
  password: string,
  check = checkPassword,
): Promise<boolean> {
  const right = await check(password, login.hash);
  const same = timingSafeEqual(
    sha256(username.normalize("NFC")),
    sha256(login.username.normalize("NFC")),
  );
  return right && same;
}

const DAY_MS = 86_400_000;
/** A session ends this long after its last use. */
const SESSION_DAYS = 30;
/** How many posted passwords may wait while one is checked. */
const MAX_WAITING = 5;

/** `.flume/ui-sessions.json`: who is logged in, under which login. */
interface Sessions {
  /** The SHA-256 of the username and hash the sessions were made under. */
  login: string;
  /** The SHA-256 of each cookie's value, and its last written use. */
  sessions: { cookie: string; used: string }[];
}

const loginPage = (message = "") => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Log in - flume</title>
<style>
:root { color-scheme: light dark; }
body { font: 1rem/1.5 system-ui, sans-serif; max-width: 20rem; margin: 3rem auto; padding: 0 1rem; }
label, input, button { display: block; width: 100%; box-sizing: border-box; }
input, button { font: inherit; min-height: 2.75rem; margin: 0.25rem 0 1rem; padding: 0 0.75rem; }
</style>
<h1>flume</h1>
${message ? `<p role="alert">${message}</p>\n` : ""}<form method="post">
<label>Username <input name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>
<label>Password <input name="password" type="password" autocomplete="current-password" required></label>
<button>Log in</button>
</form>
</html>
`;

const WRONG_PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>flume</title>
<h1>The login is not set up correctly</h1>
<p>On the computer flume runs on, flume doctor says what is wrong.</p>
</html>
`;

/**
 * The headers of the login's own pages. Not the UI's (documents.ts): its policy forbids forms, and
 * with its no-referrer a browser posts a form with the Origin null.
 */
const HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "same-origin",
  "cache-control": "no-store",
  "content-security-policy":
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};
const html = (status: number, body: string): DocumentReply => ({
  status,
  headers: { ...HEADERS, "content-type": "text/html; charset=utf-8" },
  body,
});
const json = (status: number, value: unknown, more = {}): DocumentReply => ({
  status,
  headers: { ...HEADERS, "content-type": "application/json; charset=utf-8", ...more },
  body: JSON.stringify(value),
});

/** Whether the request's Origin is the page it was sent to: the same host and port as its Host. */
export function fromOwnPage(req: IncomingMessage): boolean {
  const origin = req.headers.origin ?? "";
  try {
    const { protocol, host, origin: clean } = new URL(origin);
    if (clean !== origin || !/^https?:$/.test(protocol)) return false;
    // Through URL, so that the port a browser leaves out (80, 443) is left out of both.
    return new URL(`${protocol}//${req.headers.host}`).host === host;
  } catch {
    return false;
  }
}

/** What the daemon asks before it answers the host of ui_url. */
export interface LoginGate {
  /**
   * For a request that reads: the `reply` to give instead, or the `headers` to add to what was
   * asked for. `page` says whether a page or data is wanted.
   */
  read(
    req: IncomingMessage,
    page: boolean,
  ): { reply: DocumentReply } | { headers: Record<string, string> };
  /**
   * For the answer to a request, the one change that the host of ui_url may make: as read, but when
   * no login is set there is none to let through.
   */
  answer(req: IncomingMessage): { reply: DocumentReply } | { headers: Record<string, string> };
  /** Answer a login posted to `target`; undefined when none is set or its own page did not post it. */
  post(req: IncomingMessage, target: string, body: string): Promise<DocumentReply> | undefined;
  /** Say whether the browser is logged in, for the pages' "Log out". */
  status(req: IncomingMessage): DocumentReply;
  /** End the request's session; undefined when it has none or its own page did not ask. */
  logOut(req: IncomingMessage): DocumentReply | undefined;
}

/**
 * The login of workspace `ws`. Its sessions are files only: a restart changes nothing. `say` tells
 * the human a problem with it, once; one that is there at the start is flume serve's to tell.
 */
export function createLogin(
  ws: string | undefined,
  say: (line: string) => void,
  wrongPasswordWaitMs = 1000,
): LoginGate {
  const problem = (login: LoginState) => (login.state === "wrong" ? login.message : undefined);
  // With no address set, flume serve said nothing of it.
  let told = uiUrlSetting(ws).url ? problem(loginState(ws)) : undefined;
  const current = (): LoginState => {
    const login = loginState(ws);
    const message = problem(login);
    if (message && message !== told) say(wrongLogin(message));
    told = message;
    return login;
  };
  const file = ws === undefined ? "" : join(ws, ".flume", "ui-sessions.json");
  // Browsers share cookies between the ports of a host: each workspace has a name of its own.
  const cookieName = `flume_${sha256(resolve(ws ?? "."))
    .toString("hex")
    .slice(0, 8)}`;
  const madeUnder = (login: Login) =>
    sha256(JSON.stringify([login.username, login.hash])).toString("hex");

  /** The sessions that count: made under this login, and not ended. */
  const read = (login: Login): Sessions => {
    const now = { login: madeUnder(login), sessions: [] as Sessions["sessions"] };
    try {
      const stored = JSON.parse(readFileSync(file, "utf8")) as Sessions;
      if (stored.login !== now.login) return now;
      now.sessions = stored.sessions.filter(
        (s) =>
          typeof s.cookie === "string" && Date.now() - Date.parse(s.used) < SESSION_DAYS * DAY_MS,
      );
    } catch {
      // Missing or damaged: no one is logged in, and the next login writes it anew.
    }
    return now;
  };
  const write = (sessions: Sessions) => {
    ensureFlumeDir(ws as string);
    const next = `${file}.new`;
    rmSync(next, { force: true });
    writeFileSync(next, `${JSON.stringify(sessions, null, 2)}\n`, { mode: 0o600 });
    renameSync(next, file);
  };

  const cookieLine = (value: string, maxAgeSeconds = SESSION_DAYS * 86_400) => {
    const secure = uiUrlSetting(ws).url?.protocol === "https:" ? "; Secure" : "";
    return `${cookieName}=${value}; Max-Age=${maxAgeSeconds}; Path=/; HttpOnly; SameSite=Lax${secure}`;
  };
  /** The values the request carries under this workspace's cookie name. */
  const cookies = (req: IncomingMessage) =>
    (req.headers.cookie ?? "")
      .split(";")
      .map((c) => c.trim())
      .filter((c) => c.startsWith(`${cookieName}=`))
      .map((c) => c.slice(cookieName.length + 1));

  /** Whether the request is logged in, and the headers that keep it so. */
  const session = (
    req: IncomingMessage,
    login: Login,
  ): { headers: Record<string, string> } | undefined => {
    const now = read(login);
    for (const value of cookies(req)) {
      const cookie = sha256(value).toString("hex");
      const found = now.sessions.find((s) => s.cookie === cookie);
      if (!found) continue;
      if (Date.now() - Date.parse(found.used) < DAY_MS) return { headers: {} };
      found.used = new Date().toISOString();
      try {
        write(now);
      } catch {
        return { headers: {} }; // Still logged in; the next use tries again.
      }
      return { headers: { "set-cookie": cookieLine(value) } };
    }
    return undefined;
  };

  // One password at a time: each waits for `last`, which a wrong one holds up.
  let last = Promise.resolve();
  let inTurn = 0;
  const attempt = async (username: string, password: string): Promise<Login | undefined> => {
    const before = last;
    let free = () => {};
    last = new Promise((done) => {
      free = done;
    });
    inTurn++;
    const done = () => {
      inTurn--;
      free();
    };
    let login: LoginState | undefined;
    try {
      await before;
      login = current(); // as it is when its turn comes
      if (login.state !== "set" || !(await opens(login, username, password))) login = undefined;
    } catch (e) {
      login = undefined;
      throw e;
    } finally {
      if (login) done();
      else setTimeout(done, wrongPasswordWaitMs).unref();
    }
    return login;
  };

  const logIn = async (target: string, body: string): Promise<DocumentReply> => {
    if (inTurn > MAX_WAITING)
      return html(429, loginPage("Too many logins at once. Try again in a few seconds."));
    const form = new URLSearchParams(body);
    const login = await attempt(form.get("username") ?? "", form.get("password") ?? "");
    if (!login) return html(401, loginPage("Wrong username or password."));
    const value = randomBytes(32).toString("base64url");
    const now = read(login);
    now.sessions.push({
      cookie: sha256(value).toString("hex"),
      used: new Date().toISOString(),
    });
    write(now);
    return {
      status: 303,
      headers: { ...HEADERS, location: target, "set-cookie": cookieLine(value) },
      body: "",
    };
  };

  const notSetUp = (page: boolean) =>
    page ? html(503, WRONG_PAGE) : json(503, { error: "the login is not set up correctly" });

  const gate = (req: IncomingMessage, login: LoginState, page: boolean) => {
    if (login.state === "none") return { headers: {} };
    if (login.state === "wrong") return { reply: notSetUp(page) };
    const found = session(req, login);
    if (found) return found;
    return { reply: page ? html(401, loginPage()) : json(401, { error: "log in first" }) };
  };

  return {
    read: (req, page) => gate(req, current(), page),
    answer(req) {
      const login = current();
      if (login.state !== "none") return gate(req, login, false);
      return { reply: json(403, { error: "answering from here needs a login: flume help web" }) };
    },
    post(req, target, body) {
      const { state } = current();
      if (state === "none" || !fromOwnPage(req)) return undefined;
      return state === "wrong" ? Promise.resolve(notSetUp(true)) : logIn(target, body);
    },
    status(req) {
      const login = current();
      const found = gate(req, login, false);
      if ("reply" in found) return found.reply;
      return json(200, { logged_in: login.state === "set" }, found.headers);
    },
    logOut(req) {
      const login = current();
      if (login.state !== "set" || !fromOwnPage(req)) return undefined;
      const ended = cookies(req).map((value) => sha256(value).toString("hex"));
      const now = read(login);
      const others = now.sessions.filter((s) => !ended.includes(s.cookie));
      if (others.length === now.sessions.length) return undefined;
      write({ ...now, sessions: others });
      return json(200, { logged_in: false }, { "set-cookie": cookieLine("", 0) });
    },
  };
}
