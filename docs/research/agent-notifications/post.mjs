// Prototype (fl-upf5): put one message into a running Claude Code session's inbox socket.
//   node post.mjs <socket-path> "text"
// The socket path is CLAUDE_CODE_MESSAGING_SOCKET inside the session (or /status, "Peer address",
// without its uds: prefix). The message line's form was read out of Claude Code 2.1.346; the docs
// give only the optional auth line.
import net from "node:net";

const [path, text] = process.argv.slice(2);
const s = net.connect(path, () => {
  s.write(`${JSON.stringify({ type: "user", message: { role: "user", content: text } })}\n`);
  s.end(() => s.destroy());
  console.log("sent (no reply says whether it was delivered)");
});
s.on("error", (e) => {
  console.log(`could not send: ${e.message}`);
  process.exitCode = 1;
});
