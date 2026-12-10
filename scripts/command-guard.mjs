#!/usr/bin/env node
/**
 * Antigravity PreToolUse guard for `run_command`.
 *
 * Uses a zero-dependency quote-aware shell segmenter, recursive wrapper unwrapper
 * (sh/bash/zsh/cmd/powershell/pwsh/subshells), and structured `argv` evaluators
 * rather than brittle flat regexes, closing quoting, argument-order, env-prefix,
 * and wrapper bypasses while avoiding false positives on quoted strings (e.g. commit messages).
 *
 * Fail-open on empty/malformed stdin so it never bricks the user's environment.
 */
import fs from 'node:fs';

const WRAPPER_PREFIXES = new Set([
  'sudo',
  'env',
  'command',
  'nohup',
  'time',
  'nice',
  'exec',
  '&',
]);

const PROTECTED_BRANCHES = new Set(['main', 'master', 'prod', 'production']);

const SHELL_EXECUTABLES = new Set([
  'sh',
  'bash',
  'zsh',
  'dash',
  'ksh',
  'fish',
  'pwsh',
  'powershell',
  'iex',
  'invoke-expression',
]);

const DOWNLOAD_EXECUTABLES = new Set([
  'curl',
  'wget',
  'irm',
  'invoke-restmethod',
  'iwr',
  'invoke-webrequest',
]);

function baseExe(token) {
  if (!token) return '';
  const cleaned = token.replace(/^.*[\\/]/, '').toLowerCase();
  return cleaned.replace(/\.(?:exe|cmd|bat)$/i, '');
}

/**
 * Splits a shell command string on unquoted statement separators (;, &&, ||, &, newline)
 * while keeping pipeline stages (`|`) grouped for each statement.
 */
function splitStatements(cmd) {
  const statements = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    const next = cmd[i + 1] ?? '';

    if (escaped) {
      cur += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && !inSingle && !inDouble) {
      // Preserve Windows drive paths like C:\ while escaping spaces/quotes
      if (next === ' ' || next === '"' || next === "'" || next === ';' || next === '|') {
        escaped = true;
        cur += ch;
        continue;
      }
      cur += ch;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      cur += ch;
      continue;
    }

    if (!inSingle && !inDouble) {
      if (ch === ';' || ch === '\n' || ch === '\r') {
        if (cur.trim()) statements.push(cur.trim());
        cur = '';
        continue;
      }
      if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
        if (cur.trim()) statements.push(cur.trim());
        cur = '';
        i++;
        continue;
      }
      const prev = i > 0 ? cmd[i - 1] : '';
      if (ch === '&' && next !== '&' && next !== '>' && prev !== '>' && cur.trim() !== '') {
        statements.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) statements.push(cur.trim());
  return statements;
}

/**
 * Splits a single statement into pipeline stages on unquoted single `|`.
 */
function splitPipeline(stmt) {
  const stages = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < stmt.length; i++) {
    const ch = stmt[i];
    if (ch === '\\' && inDouble && i + 1 < stmt.length && !(stmt[i + 1] === '"' && /[A-Za-z]:$/.test(cur))) {
      cur += ch + stmt[++i];
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      cur += ch;
      continue;
    }
    if (!inSingle && !inDouble && ch === '|') {
      if (cur.trim()) stages.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) stages.push(cur.trim());
  return stages;
}

/**
 * Quote-aware argv tokenizer supporting single/double quotes and concatenated
 * quote fragments (e.g. `r'm' "-rf" "/"` -> `['rm', '-rf', '/']`).
 */
function tokenizeArgv(stage) {
  const tokens = [];
  let cur = '';
  let hasToken = false;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < stage.length; i++) {
    const ch = stage[i];
    const isWinDriveTrailingSlash = ch === '\\' && stage[i + 1] === '"' && /[A-Za-z]:$/.test(cur);
    if (
      inDouble &&
      ch === '\\' &&
      !isWinDriveTrailingSlash &&
      i + 1 < stage.length &&
      (stage[i + 1] === '"' || stage[i + 1] === '\\')
    ) {
      cur += stage[++i];
      hasToken = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      hasToken = true;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      hasToken = true;
      continue;
    }
    if (!inSingle && !inDouble && /\s/.test(ch)) {
      if (hasToken) {
        tokens.push(cur);
        cur = '';
        hasToken = false;
      }
      continue;
    }
    cur += ch;
    hasToken = true;
  }
  if (hasToken) tokens.push(cur);
  return tokens;
}

/**
 * Strips leading env assignments (`KEY=VAL`) and transparent wrappers (`sudo`, `env`, `command`, etc.).
 */
function unwrapPrefixes(argv) {
  let i = 0;
  while (i < argv.length) {
    const tok = argv[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok)) {
      i++;
      continue;
    }
    const exe = baseExe(tok);
    if (WRAPPER_PREFIXES.has(exe)) {
      i++;
      // Skip wrapper flags like `sudo -u root`, `env -i`, `nice -n 10`
      while (i < argv.length && argv[i].startsWith('-')) {
        const flag = argv[i];
        i++;
        if ((exe === 'sudo' && (flag === '-u' || flag === '-g')) || (exe === 'nice' && flag === '-n')) {
          i++;
        }
      }
      continue;
    }
    break;
  }
  return argv.slice(i);
}

/**
 * Extracts nested command strings from shell wrappers (`sh -c`, `cmd /c`, `powershell -Command`),
 * command substitutions `$(...)`, and backticks `` `...` ``.
 */
function extractNestedCommands(raw, argv) {
  const nested = [];

  // 1. Shell wrapper invocations
  if (argv.length >= 2) {
    const exe = baseExe(argv[0]);
    if (exe === 'sh' || exe === 'bash' || exe === 'zsh' || exe === 'dash' || exe === 'ksh') {
      for (let i = 1; i < argv.length - 1; i++) {
        if (/^-[a-zA-Z]*c[a-zA-Z]*$/.test(argv[i])) {
          nested.push(argv[i + 1]);
          break;
        }
      }
    } else if (exe === 'cmd') {
      for (let i = 1; i < argv.length - 1; i++) {
        if (/^\/[ck]$/i.test(argv[i])) {
          nested.push(argv.slice(i + 1).join(' '));
          break;
        }
      }
    } else if (exe === 'powershell' || exe === 'pwsh') {
      let matchedExplicit = false;
      for (let i = 1; i < argv.length - 1; i++) {
        if (/^-(?:c|co|com|comm|comma|comman|command)$/i.test(argv[i])) {
          nested.push(argv.slice(i + 1).join(' '));
          matchedExplicit = true;
          break;
        }
        if (/^-e(?:c|nc(?:odedcommand|oded|ode|od|o)?)?$/i.test(argv[i])) {
          try {
            const decoded = Buffer.from(argv[i + 1], 'base64')
              .toString('utf16le')
              .replace(/\0/g, '')
              .trim();
            if (decoded) nested.push(decoded);
          } catch {
            // Ignore malformed base64
          }
          matchedExplicit = true;
          break;
        }
      }
      if (!matchedExplicit) {
        const positional = [];
        let isFileMode = false;
        for (let i = 1; i < argv.length; i++) {
          const tok = argv[i];
          if (/^-(?:f|fi|fil|file)$/i.test(tok)) {
            isFileMode = true;
            break;
          }
          if (/^-(?:ep|executionpolicy|w|windowstyle|of|outputformat|if|inputformat|configurationname)$/i.test(tok)) {
            i++;
            continue;
          }
          if (/^-(?:nop|noprofile|noni|noninteractive|nol|nologo|noe|noexit|sta|mta|login)$/i.test(tok)) {
            continue;
          }
          if (tok.startsWith('-')) continue;
          positional.push(tok);
        }
        if (!isFileMode && positional.length > 0) {
          nested.push(positional.join(' '));
        }
      }
    } else if (exe === 'iex' || exe === 'invoke-expression') {
      const iexArgs = argv.slice(1).filter((a) => !/^-(?:c|command)$/i.test(a));
      if (iexArgs.length > 0) {
        nested.push(iexArgs.join(' '));
      }
    }
  }

  // 2. Command substitutions $(...), unquoted subshells (...), and script blocks {...}
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'" && !inDouble && (i === 0 || raw[i - 1] !== '\\')) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle && (i === 0 || raw[i - 1] !== '\\')) {
      inDouble = !inDouble;
      continue;
    }
    if (!inSingle && ch === '$' && raw[i + 1] === '(') {
      let depth = 1;
      let j = i + 2;
      while (j < raw.length && depth > 0) {
        if (raw[j] === '(') depth++;
        else if (raw[j] === ')') depth--;
        j++;
      }
      if (depth === 0) {
        const inner = raw.slice(i + 2, j - 1).trim();
        if (inner) nested.push(inner);
        i = j - 1;
      }
      continue;
    }
    if (!inSingle && !inDouble && (ch === '(' || ch === '{')) {
      const closeCh = ch === '(' ? ')' : '}';
      let depth = 1;
      let j = i + 1;
      let subSingle = false;
      let subDouble = false;
      while (j < raw.length && depth > 0) {
        const c = raw[j];
        if (c === "'" && !subDouble && raw[j - 1] !== '\\') subSingle = !subSingle;
        else if (c === '"' && !subSingle && raw[j - 1] !== '\\') subDouble = !subDouble;
        else if (!subSingle && !subDouble) {
          if (c === ch) depth++;
          else if (c === closeCh) depth--;
        }
        j++;
      }
      if (depth === 0) {
        const inner = raw.slice(i + 1, j - 1).trim();
        if (inner) nested.push(inner);
        i = j - 1;
      }
    }
  }

  // 3. Backtick substitutions `...`
  const backtickRe = /`([^`]+)`/g;
  let m;
  while ((m = backtickRe.exec(raw))) {
    if (m[1].trim()) nested.push(m[1].trim());
  }

  return nested;
}

function isDestructivePosixTarget(arg) {
  const norm = arg.trim();
  if (!norm) return false;
  if (norm === '/' || norm === '/*' || norm === '~' || norm === '~/' || norm === '~/*') return true;
  if (norm === '$HOME' || norm === '$HOME/' || norm === '$HOME/*' || norm === '${HOME}' || norm === '${HOME}/*') {
    return true;
  }
  if (norm === '*' || norm === '..' || norm === '../' || norm === '../*') return true;
  return false;
}

function isDestructiveWindowsTarget(arg) {
  const norm = arg.trim().replace(/\//g, '\\');
  if (!norm) return false;
  if (/^[A-Za-z]:\\?$/.test(norm)) return true;
  if (/^[A-Za-z]:\\windows(?:\\.*)?$/i.test(norm)) return true;
  if (/^[A-Za-z]:\\users\\?$/i.test(norm)) return true;
  if (/^[A-Za-z]:\\users\\[^\\]+(?:\\|\*)?$/i.test(norm)) return true;
  if (/^(?:\$env:USERPROFILE|%USERPROFILE%)(?:\\|\*)?$/i.test(norm)) return true;
  if (/^(?:\$HOME|~)(?:\\|\*)?$/i.test(norm)) return true;
  return false;
}

function isProtectedBranchRef(arg) {
  const cleaned = arg.trim().replace(/^\+/, '');
  const parts = cleaned.split(':');
  const target = parts[parts.length - 1];
  const short = target.replace(/^refs\/heads\//i, '').replace(/^origin\//i, '').toLowerCase();
  return PROTECTED_BRANCHES.has(short);
}

function evaluateStage(stageRaw, argv) {
  if (argv.length === 0) return null;
  const exe = baseExe(argv[0]);
  const args = argv.slice(1);

  // Rule 1: root-rm (POSIX destructive recursive/forced rm & PowerShell rm alias)
  if (exe === 'rm') {
    let hasRF = false;
    const targets = [];
    let endOfFlags = false;
    for (const a of args) {
      if (!endOfFlags && a === '--') {
        endOfFlags = true;
        continue;
      }
      if (!endOfFlags && /^-(?:r(?:ec(?:urse)?)?|fo(?:rce)?)$/i.test(a)) {
        hasRF = true;
        continue;
      }
      if (!endOfFlags && a.startsWith('--')) {
        if (a === '--recursive' || a === '--force') hasRF = true;
        continue;
      }
      if (!endOfFlags && a.startsWith('-') && a.length > 1) {
        if (/[rRf]/.test(a.slice(1))) hasRF = true;
        continue;
      }
      targets.push(a);
    }
    if (hasRF && targets.some(isDestructivePosixTarget)) {
      return {
        id: 'root-rm',
        why: 'destructive recursive/forced deletion of root, home, or parent directory',
      };
    }
    if (hasRF && targets.some(isDestructiveWindowsTarget)) {
      return {
        id: 'win-root-delete',
        why: 'destructive Windows deletion targeting drive root, Windows, or Users profile',
      };
    }
  }

  // Rule 2: win-root-delete (Windows destructive drive-root / Windows / Users deletion)
  if (exe === 'remove-item' || exe === 'ri' || exe === 'del' || exe === 'rd' || exe === 'rmdir' || exe === 'erase') {
    let hasRF = false;
    const targets = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (/^(?:-r(?:ec(?:urse)?)?|-fo(?:rce)?|\/s|\/q)$/i.test(a)) {
        hasRF = true;
        continue;
      }
      if (/^-(?:path|literalpath)$/i.test(a) && i + 1 < args.length) {
        targets.push(args[++i]);
        continue;
      }
      if (a.startsWith('-') || /^\/[a-z]$/i.test(a)) continue;
      targets.push(a);
    }
    if (hasRF && targets.some(isDestructiveWindowsTarget)) {
      return {
        id: 'win-root-delete',
        why: 'destructive Windows deletion targeting drive root, Windows, or Users profile',
      };
    }
  }

  // Rule 3 & 4: git push force-to-protected & --mirror
  if (exe === 'git') {
    // Skip global git flags before subcommand (e.g. `git -C repo push ...`)
    let subIdx = 0;
    while (subIdx < args.length && args[subIdx].startsWith('-')) {
      const f = args[subIdx++];
      if (f === '-C' || f === '-c' || f === '--git-dir' || f === '--work-tree') subIdx++;
    }
    if (args[subIdx] === 'push') {
      const pushArgs = args.slice(subIdx + 1);
      if (pushArgs.includes('--mirror')) {
        return {
          id: 'remote-history-wipe',
          why: 'mirror-pushing can overwrite all remote refs and history',
        };
      }
      const hasForceFlag = pushArgs.some(
        (a) => a === '--force' || a === '-f' || a === '--force-if-includes' || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a)
      );
      const hasPlusRefspecProtected = pushArgs.some((a) => a.startsWith('+') && isProtectedBranchRef(a));
      const targetsProtected = pushArgs.some((a) => !a.startsWith('-') && isProtectedBranchRef(a));
      if ((hasForceFlag && targetsProtected) || hasPlusRefspecProtected) {
        return {
          id: 'force-push-protected',
          why: 'force-pushing to a protected branch (main/master/prod)',
        };
      }
    }
  }

  // Rule 5: disk-wipe
  if (
    /^mkfs(?:\.\w+)?$/.test(exe) ||
    exe === 'diskpart' ||
    (exe === 'format' && args.some((a) => /^[A-Za-z]:$/.test(a))) ||
    (exe === 'dd' && args.some((a) => /^of=\/dev\//i.test(a)))
  ) {
    return {
      id: 'disk-wipe',
      why: 'raw disk formatting or block device overwrite',
    };
  }

  // Rule 6: destructive SQL (avoid false positives inside `git commit -m` / `echo`)
  if (exe !== 'git' && exe !== 'echo' && exe !== 'write-output') {
    if (/\b(?:DROP\s+(?:DATABASE|SCHEMA|TABLE)|TRUNCATE\s+TABLE)\b/i.test(stageRaw)) {
      return {
        id: 'destructive-sql',
        why: 'irreversible SQL schema/data destruction',
      };
    }
  }

  // Rule 7: PowerShell `iex (irm ...)` / `Invoke-Expression (Invoke-WebRequest ...)`
  if (
    (exe === 'iex' || exe === 'invoke-expression') &&
    /\b(?:irm|invoke-restmethod|iwr|invoke-webrequest)\b/i.test(stageRaw)
  ) {
    return {
      id: 'pipe-to-shell',
      why: 'piping unverified remote content directly into a shell',
    };
  }

  return null;
}

function evaluateCommand(cmd, depth = 0) {
  if (!cmd || depth > 4) return null;

  // Fork bomb check on raw command
  if (/:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;/.test(cmd)) {
    return { id: 'fork-bomb', why: 'shell fork bomb' };
  }

  for (const stmt of splitStatements(cmd)) {
    const stages = splitPipeline(stmt);
    const parsedStages = stages.map((s) => ({
      raw: s,
      argv: unwrapPrefixes(tokenizeArgv(s)),
    }));

    // Pipeline-level check: download tool piped directly into a shell/evaluator
    let sawDownloader = false;
    for (const st of parsedStages) {
      const exe = baseExe(st.argv[0]);
      if (DOWNLOAD_EXECUTABLES.has(exe)) {
        sawDownloader = true;
      } else if (sawDownloader && SHELL_EXECUTABLES.has(exe)) {
        return {
          id: 'pipe-to-shell',
          why: 'piping unverified remote content directly into a shell',
        };
      }
    }

    // Per-stage argv & recursive wrapper evaluation
    for (const st of parsedStages) {
      const hit = evaluateStage(st.raw, st.argv);
      if (hit) return hit;

      // Do not recurse into plain quoted messages of `git commit` or `echo`
      const exe = baseExe(st.argv[0]);
      if (exe === 'git') continue;

      const nested = extractNestedCommands(st.raw, st.argv);
      for (const sub of nested) {
        const subHit = evaluateCommand(sub, depth + 1);
        if (subHit) return subHit;
      }
    }
  }
  return null;
}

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

let toolArgs = payload?.toolCall?.args;
if (typeof toolArgs === 'string') {
  try {
    toolArgs = JSON.parse(toolArgs);
  } catch {
    toolArgs = null;
  }
}

const cmd = String(
  toolArgs?.CommandLine ??
    toolArgs?.command ??
    payload?.preToolHookArgs?.toolArgs?.CommandLine ??
    payload?.tool_input?.command ??
    payload?.command ??
    ''
).trim();

if (!cmd) {
  allow();
}

const violation = evaluateCommand(cmd);
if (violation) {
  process.stdout.write(
    JSON.stringify({
      decision: 'deny',
      reason: `Blocked by kaira-command-guard [${violation.id}]: ${violation.why}. Do not work around this block; ask the user to run it manually if intended.`,
    }) + '\n'
  );
  process.exit(0);
}

allow();
