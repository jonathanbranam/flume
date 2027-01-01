// The parts of the web UI's login by themselves (htdj): src/daemon/login.ts. How it behaves from
// outside is in login-pages.test.ts and ui.test.ts.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkPassword, hashPassword, isHash, loginState, opens } from "../src/daemon/index.ts";

/** Little work, so that the tests are quick. */
const QUICK = { N: 16, r: 8, p: 1 };

describe("the password's hash", () => {
  it("is right for its password only, and has a salt of its own", async () => {
    const hash = await hashPassword("made up");
    expect(hash).toMatch(/^scrypt:32768:8:3:[\w-]{22}:[\w-]{43}$/);
    expect(await checkPassword("made up", hash)).toBe(true);
    for (const wrong of ["made up ", "Made up", ""])
      expect(await checkPassword(wrong, hash)).toBe(false);
    expect(await hashPassword("made up")).not.toBe(hash);
  });

  it("is checked with the numbers written in it", async () => {
    const hash = await hashPassword("made up", QUICK);
    expect(hash).toMatch(/^scrypt:16:8:1:/);
    expect(await checkPassword("made up", hash)).toBe(true);
    expect(await checkPassword("made up", hash.replace(":16:", ":32:"))).toBe(false);
  });

  it("takes an accented letter in either of its two forms", async () => {
    const hash = await hashPassword("caf\u00e9", QUICK);
    expect(await checkPassword("cafe\u0301", hash)).toBe(true);
  });

  it("is not a hash when malformed, or too much work", async () => {
    const good = await hashPassword("made up", QUICK);
    expect(isHash(good)).toBe(true);
    const [, , , , salt, key] = good.split(":") as string[];
    for (const bad of [
      "",
      "made up",
      "$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA",
      good.replace("scrypt", "argon2"),
      good.slice(0, -1),
      `${good}A`,
      ` ${good}`,
      `${good}:`,
      `scrypt:16:8:1:${salt}:`,
      `scrypt:16:8:1:${salt}`,
      `scrypt:16:8:1::${key}`,
      `scrypt:16:8:1:${salt?.slice(1)}:${key}`,
      `scrypt:0:8:1:${salt}:${key}`,
      `scrypt:1:8:1:${salt}:${key}`,
      `scrypt:17:8:1:${salt}:${key}`,
      `scrypt:16:0:1:${salt}:${key}`,
      `scrypt:16:8:0:${salt}:${key}`,
      `scrypt:65536:1:1:${salt}:${key}`,
      `scrypt:16:8:17:${salt}:${key}`,
      `scrypt:262144:8:1:${salt}:${key}`,
      `scrypt:1e3:8:1:${salt}:${key}`,
    ]) {
      expect(isHash(bad), bad).toBe(false);
      expect(await checkPassword("made up", bad), bad).toBe(false);
    }
    // The most that is allowed still works.
    expect(await checkPassword("x", `scrypt:131072:8:1:${salt}:${key}`)).toBe(false);
  });
});

describe("what .flume/.env says", () => {
  it("is none, set, or wrong with a reason that holds no value", async () => {
    const ws = mkdtempSync(join(tmpdir(), "flume-login-state-"));
    const file = join(ws, ".flume", ".env");
    try {
      expect(loginState(undefined)).toEqual({ state: "none" });
      expect(loginState(ws)).toEqual({ state: "none" });
      mkdirSync(join(ws, ".flume"));
      expect(loginState(ws)).toEqual({ state: "none" });
      const hash = await hashPassword("made up", QUICK);
      const user = "FLUME_UI_USERNAME=someone";
      const key = `FLUME_UI_PASSWORD_HASH=${hash}`;
      const set = { state: "set", username: "someone", hash };
      for (const [text, want] of [
        ["", "none"],
        ["OTHER=someone\n# FLUME_UI_USERNAME=someone\n", "none"],
        [`${user}\n${key}\n`, set],
        [`\uFEFF${user}\r\n${key}\r\n`, set],
        [`OTHER=1\nexport ${user}\n  FLUME_UI_PASSWORD_HASH = "${hash}"`, set],
        // A later line counts, so that new lines can be added below old ones.
        [`FLUME_UI_USERNAME=before\n${key}\n${user}\n`, set],
        [user, /FLUME_UI_PASSWORD_HASH is missing or empty/],
        [key, /FLUME_UI_USERNAME is missing or empty/],
        [`FLUME_UI_USERNAME=\n${key}`, /FLUME_UI_USERNAME is missing or empty/],
        ["FLUME_UI_USERNAME", /FLUME_UI_USERNAME is missing or empty/],
        [`FLUME_UI_USERNAME: someone\n${key}`, /FLUME_UI_USERNAME is missing or empty/],
        [`${user}\n${key}\nFLUME_UI_PASSWORD=someone`, /line 3 of .* is neither/],
        [`${user}\nFLUME_UI_PASSWORD_HASH${hash}`, /line 2 of .* is neither/],
        [`${user}\nFLUME_UI_PASSWORD_HASH=someone`, /FLUME_UI_PASSWORD_HASH in .* is not a hash/],
        [Buffer.from(`${user}\n${key}\n`, "utf16le"), /not plain text/],
      ] as const) {
        writeFileSync(file, text);
        const got = loginState(ws);
        const what = String(text);
        if (want instanceof RegExp) {
          expect(got, what).toMatchObject({ state: "wrong", message: expect.stringMatching(want) });
          const { message } = got as { message: string };
          expect(message, what).toContain(file);
          expect(message, what).not.toMatch(/someone|scrypt/);
        } else expect(got, what).toEqual(want === "none" ? { state: "none" } : want);
      }
      expect(process.env.FLUME_UI_USERNAME).toBeUndefined();
      rmSync(file);
      symlinkSync("nowhere", file);
      expect(loginState(ws)).toMatchObject({ state: "wrong" });
      rmSync(file);
      mkdirSync(file);
      expect(loginState(ws)).toMatchObject({ state: "wrong" });
    } finally {
      rmSync(ws, { recursive: true, force: true });
    }
  });

  it("is checked with the same work for a wrong username", async () => {
    const hash = await hashPassword("made up", QUICK);
    const login = { state: "set", username: "someone", hash } as const;
    const checked: string[] = [];
    const check = (password: string, h: string) => {
      checked.push(h);
      return checkPassword(password, h);
    };
    expect(await opens(login, "someone", "made up", check)).toBe(true);
    expect(await opens(login, "other", "made up", check)).toBe(false);
    expect(await opens(login, "other", "wrong", check)).toBe(false);
    expect(await opens(login, "someone", "wrong", check)).toBe(false);
    expect(checked).toEqual([hash, hash, hash, hash]);
  });
});
