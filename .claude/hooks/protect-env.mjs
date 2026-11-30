// PreToolUse hook: refuses any edit to a .env file, whether through the file
// tools or a shell command that writes, moves or deletes it.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const ENV_FILE = /(^|[\s'"=/\\])\.env(?![\w.-])/;
const SHELL_WRITE =
  />|\btee\b|\bsed\s+-i|\bperl\s+-i|\b(rm|mv|cp|truncate|touch|dd)\b|\b(Set|Add|Clear)-Content\b|\bOut-File\b|\b(Remove|Move|Copy|Rename|New)-Item\b/i;

const { tool_name: tool, tool_input: args = {} } = JSON.parse(
  readFileSync(0, "utf8") || "{}",
);

if (editsEnv(tool, args)) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          ".env holds local secrets and is off limits to Claude. Ask the user to change it themselves.",
      },
    }),
  );
}

function editsEnv(tool, args) {
  const path = args.file_path ?? args.notebook_path;
  if (path) return basename(path) === ".env";
  const command = args.command ?? "";
  return (
    (tool === "Bash" || tool === "PowerShell") &&
    ENV_FILE.test(command) &&
    SHELL_WRITE.test(command)
  );
}
