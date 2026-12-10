// Claude Code's PreToolUse hook: stops Claude from changing .env, where this computer's own
// keys belong. It covers the file tools and shell commands that name the file. Like
// .gitignore, it treats .env.local and the other variants the same, and leaves .env.example.

import path from "node:path";
import { text } from "node:stream/consumers";

const input = JSON.parse(await text(process.stdin));
const envFile = envFileIn(input);

if (envFile) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `${envFile} holds this computer's own keys, so only the owner changes it. Ask them to make the change.`,
      },
    }),
  );
}

function envFileIn({ tool_name: tool, tool_input: toolInput }) {
  const paths =
    tool === "Bash" ? words(toolInput.command) : [toolInput.file_path];
  return paths.find((filePath) => filePath && isEnvFile(filePath));
}

// Splits on the characters that can sit next to a file name in a shell command.
function words(command = "") {
  return command.split(/[\s'"`=<>|;&()]+/);
}

function isEnvFile(filePath) {
  // Lowercase, since .ENV is the same file on a Mac or Windows.
  const name = path.basename(filePath).toLowerCase();
  return (
    (name === ".env" || name.startsWith(".env.")) && name !== ".env.example"
  );
}
