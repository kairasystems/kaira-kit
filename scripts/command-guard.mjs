#!/usr/bin/env node
/**
 * Antigravity PreToolUse guard for `run_command`.
 * Reads camelCase hook payload on stdin and blocks only catastrophic shell commands.
 * Fail-open on empty/malformed stdin so it never bricks the user's environment.
 */
import fs from 'node:fs';

const RULES = [
  {
    id: 'root-rm',
    pattern: /\brm\s+-[a-zA-Z]*[rf][a-zA-Z]*\s+(?:\/\*?|~|\$HOME|\*|\.\.\/)(?:\s|$|;|&&|\|)/m,
    why: 'destructive recursive/forced deletion of root, home, or parent directory',
  },
  {
    id: 'win-root-delete',
    match: (cmd) =>
      /\b(?:Remove-Item|ri|del|rd|rmdir)\b/i.test(cmd) &&
      /(?:^|\s)(?:-Recurse|-r|-Force|\/s|\/q)(?=\s|$)/i.test(cmd) &&
      /(?:^|[\s"'])[A-Za-z]:\\(?:["'\s]|$|Windows\b|Users\\?(?:["'\s]|$))|\$env:USERPROFILE\b(?:["'\s]|$)/i.test(cmd),
    why: 'destructive Windows deletion targeting drive root, Windows, or Users profile',
  },
  {
    id: 'force-push-protected',
    match: (cmd) =>
      /\bgit\s+push\b/i.test(cmd) &&
      /(?:--force(?:-if-includes)?(?=\s|$)|\s-f(?=\s|$))/i.test(cmd) &&
      /\b(?:main|master|prod|production)\b/i.test(cmd),
    why: 'force-pushing to a protected branch (main/master/prod)',
  },
  {
    id: 'remote-history-wipe',
    pattern: /\bgit\s+push\b[^\r\n]*--mirror\b/im,
    why: 'mirror-pushing can overwrite all remote refs and history',
  },
  {
    id: 'destructive-sql',
    pattern: /\b(?:DROP\s+(?:DATABASE|SCHEMA|TABLE)|TRUNCATE\s+TABLE)\b/im,
    why: 'irreversible SQL schema/data destruction',
  },
  {
    id: 'disk-wipe',
    pattern: /\b(?:mkfs(?:\.\w+)?|dd\s+[^\r\n]*of=\/dev\/|format\s+[A-Za-z]:|diskpart)\b/im,
    why: 'raw disk formatting or block device overwrite',
  },
  {
    id: 'pipe-to-shell',
    pattern: /\b(?:curl|wget)\b[^\r\n]*\|\s*(?:ba|z|da|k)?sh\b|\b(?:iex|Invoke-Expression)\s*\(\s*(?:irm|Invoke-RestMethod|iwr|Invoke-WebRequest)\b/im,
    why: 'piping unverified remote content directly into a shell',
  },
  {
    id: 'fork-bomb',
    pattern: /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;/,
    why: 'shell fork bomb',
  },
];

function allow() {
  process.stdout.write(JSON.stringify({ decision: 'allow' }) + '\n');
  process.exit(0);
}

let raw = '';
try {
  raw = fs.readFileSync(0, 'utf8');
} catch {
  allow();
}

if (!raw || !raw.trim()) {
  allow();
}

let payload;
try {
  payload = JSON.parse(raw);
} catch {
  allow();
}

const cmd = String(
  payload?.toolCall?.args?.CommandLine ??
    payload?.toolCall?.args?.command ??
    payload?.tool_input?.command ??
    payload?.command ??
    ''
).trim();

if (!cmd) {
  allow();
}

for (const rule of RULES) {
  const matched = rule.match ? rule.match(cmd) : rule.pattern.test(cmd);
  if (matched) {
    process.stdout.write(
      JSON.stringify({
        decision: 'deny',
        reason: `Blocked by priima-command-guard [${rule.id}]: ${rule.why}. Do not work around this block; ask the user to run it manually if intended.`,
      }) + '\n'
    );
    process.exit(0);
  }
}

allow();
