// Stop hook: runs `npm run check:quick` when Claude finishes a turn and sends
// any failure back to Claude to fix. It blocks only once: when Claude stops
// again after fixing (stop_hook_active), it lets it stop, so it can't loop.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAX_CHARS = 20_000;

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
  const output = cleaned(`${error.stdout ?? ""}${error.stderr ?? ""}`);
  console.log(
    JSON.stringify({
      decision: "block",
      reason: `npm run check:quick failed. Fix what it found, without weakening any rule, then finish.\n\n${output}`,
    }),
  );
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
