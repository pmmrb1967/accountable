// Stop hook: runs `npm run check:quick` when Claude finishes a turn and sends
// any failure back to Claude to fix. It blocks only once: when Claude stops
// again after fixing (stop_hook_active), it lets it stop, so it can't loop.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAX_CHARS = 20_000;
/** More slow tests than this at once points at the machine, not the code. */
const MANY_SLOW = 10;

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

try {
  execSync("npm run -s check:quick 2>&1", {
    cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
} catch (error) {
  const raw = `${error.stdout ?? ""}${error.stderr ?? ""}`;
  console.log(
    JSON.stringify({
      decision: "block",
      reason: `npm run check:quick failed. Fix what it found, without weakening any rule, then finish.${loadNote(raw)}\n\n${cleaned(raw)}`,
    }),
  );
}

/** Many tests over their second at once is load (AGENTS.md, Checks): say so. */
function loadNote(text) {
  const slow = text.match(/Test timed out in|a unit test must run in under/g);
  return slow && slow.length > MANY_SLOW
    ? ` ${slow.length} tests went over their second at once, which points at load on the machine: as AGENTS.md says, rerun on a quiet machine before changing any code.`
    : "";
}

/** Drops colours and passing-test lines, and keeps the end if it's long. */
function cleaned(text) {
  const lines = text
    .replace(/\x1b\[[0-9;]*m/g, "")
    .split(/\r?\n/)
    .filter((line) => line.trim() && !/^\s*[✓√]/.test(line));
  const joined = lines.join("\n");
  return joined.length > MAX_CHARS
    ? `…(start cut)\n${joined.slice(-MAX_CHARS)}`
    : joined;
}
