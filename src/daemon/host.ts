// Who a request comes from (fl-vfyf, fl-yatv i-5cc2): the one place the daemon decides it, before
// it reads an X-Flume header or routes the request. It allows by list: anything not named is 403.
import type { IncomingMessage } from "node:http";

/**
 * "local": a command or a browser on this computer, served in full. "ui": the host of the
 * workspace's ui_url, served only what reading the documents needs.
 */
export type Caller = "local" | "ui";

/** The headers a proxy adds. A request that carries one was passed on, so it is never local. */
const PROXIED = /^(forwarded$|x-forwarded-|tailscale-)/;

/** A Host header: a name (or a bracketed IPv6 address) and perhaps a port. */
const HOST = /^(\[[0-9a-f:.]+\]|[a-z0-9._-]+)(:\d+)?$/i;

/** Names that mean this computer: a ui_url naming one opens nothing to a proxied request. */
const LOOPBACK = new Set(["127.0.0.1", "localhost", "localhost.", "[::1]", "0.0.0.0"]);

/**
 * The caller of `req`, or undefined when the daemon does not answer it. `port` is the daemon's own;
 * `uiHost` gives the host name of ui_url in lower case, if one is set.
 */
export function callerOf(
  req: IncomingMessage,
  port: number,
  uiHost: () => string | undefined,
): Caller | undefined {
  const hosts = req.headersDistinct.host ?? [];
  const host = hosts.length === 1 ? (hosts[0] as string) : "";
  const proxied = Object.keys(req.headers).some((name) => PROXIED.test(name));
  if (!proxied && (host === `127.0.0.1:${port}` || host === `localhost:${port}`)) return "local";
  const name = HOST.exec(host)?.[1]?.toLowerCase();
  if (name === undefined || LOOPBACK.has(name)) return undefined;
  return name === uiHost() ? "ui" : undefined;
}
