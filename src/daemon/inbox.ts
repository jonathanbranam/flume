// Claude Code's inbox (4e5c): a socket that each session opens, and that takes lines for it. The form of
// a line is not documented, and no answer says that one was taken, so a line that was sent proves
// nothing (docs/research/agent-notifications.md). Flume leaves the session's message token alone.
import { connect } from "node:net";

/** How long to try. */
const GIVE_UP_MS = 2_000;

/** Send one line to the inbox at `address`; rejects when it cannot be sent, or `stop` is aborted. */
export function sendToInbox(address: string, line: string, stop: AbortSignal): Promise<void> {
  return new Promise((done, fail) => {
    const signal = AbortSignal.any([stop, AbortSignal.timeout(GIVE_UP_MS)]);
    const socket = connect({ path: address, signal });
    socket.on("error", fail);
    socket.on("close", () => fail(new Error("the connection ended")));
    socket.on("connect", () => {
      const message = { type: "user", message: { role: "user", content: line } };
      socket.end(`${JSON.stringify(message)}\n`, () => {
        done();
        socket.destroy();
      });
    });
  });
}
