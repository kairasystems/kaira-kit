#!/usr/bin/env node
import fs from 'node:fs';

const MAX_STDIN_BYTES = 256 * 1024;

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

const SUDO_VALUE_FLAGS = new Set(['-u', '-g', '-p', '-C', '-T', '-h', '-r', '-t', '-U']);
const ENV_VALUE_FLAGS = new Set(['-u', '-C', '--unset', '--chdir']);
const NICE_VALUE_FLAGS = new Set(['-n', '--adjustment']);
const EXEC_VALUE_FLAGS = new Set(['-a']);

const PROTECTED_BRANCHES = new Set(['main', 'master', 'prod', 'production']);

const SHELL_EXECUTABLES = new Set([
  'sh',
  'bash',
  'zsh',
  'dash',
  'ksh',
  'fish',
  'eval',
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

const PS_COMMON_VALUE_FLAGS = new Set([
  '-ea', '-erroraction',
  '-wa', '-warningaction',
  '-infa', '-informationaction',
  '-ov', '-outvariable',
  '-ev', '-errorvariable',
  '-pv', '-pipelinevariable',
  '-ob', '-outbuffer',
]);

const PS_COMMON_SWITCH_FLAGS = new Set([
  '-vb', '-verbose',
  '-db', '-debug',
  '-wi', '-whatif',
  '-cf', '-confirm',
]);

function baseExe(token) {
  if (!token) return '';
  const cleaned = token.replace(/^.*[\\/]/, '').toLowerCase();
  return cleaned.replace(/\.(?:exe|cmd|bat)$/i, '');
}

function isWinDriveSuffix(str) {
  if (str.length < 2 || str[str.length - 1] !== ':') return false;
  const code = str.charCodeAt(str.length - 2);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isShortFlagWithChar(tok, targetLower) {
  if (!tok || tok.length < 2 || tok[0] !== '-' || tok[1] === '-') return false;
  let found = false;
  for (let i = 1; i < tok.length; i++) {
    const code = tok.charCodeAt(i);
    const isUpper = code >= 65 && code <= 90;
    const isLower = code >= 97 && code <= 122;
    if (!isUpper && !isLower) return false;
    if ((isUpper ? String.fromCharCode(code + 32) : tok[i]) === targetLower) {
      found = true;
    }
  }
  return found;
}

function parseGitSubArgs(subArgs, shortValueFlags = '', longValueFlags = new Set()) {
  const shortFlags = new Set();
  const longFlags = new Set();
  const positionals = [];
  let afterDashDash = false;
  for (let i = 0; i < subArgs.length; i++) {
    const a = subArgs[i];
    if (!afterDashDash && a === '--') {
      afterDashDash = true;
      continue;
    }
    if (!afterDashDash && a.startsWith('--') && a.length > 2) {
      const eq = a.indexOf('=');
      const name = eq === -1 ? a : a.slice(0, eq);
      longFlags.add(name);
      if (eq === -1 && longValueFlags.has(name) && i + 1 < subArgs.length) {
        i++;
      }
      continue;
    }
    if (!afterDashDash && a.startsWith('-') && a.length > 1) {
      const chars = a.slice(1);
      for (let j = 0; j < chars.length; j++) {
        const ch = chars[j];
        shortFlags.add(ch);
        if (shortValueFlags.includes(ch)) {
          if (j === chars.length - 1 && i + 1 < subArgs.length) i++;
          break;
        }
      }
      continue;
    }
    positionals.push(a);
  }
  return { shortFlags, longFlags, positionals };
}

function isWorktreeDot(tok) {
  const t = tok.trim().replace(/\\/g, '/');
  if (t === ':/' || t === ':(top)' || t === ':(top).' || t === ':(top)./') return true;
  const stripped = t.replace(/\/+/g, '/').replace(/\/$/, '');
  if (stripped === '.' || stripped === '..') return true;
  if (!stripped.includes('.') || stripped.startsWith('/')) return false;
  const parts = stripped.split('/').filter((seg) => seg && seg !== '.');
  return parts.length === 0;
}

function findMatchedDelimiters(str) {
  const matched = new Uint8Array(str.length);
  const stack = [];
  let rootSingle = false;
  let rootDouble = false;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const escaped = i > 0 && str[i - 1] === '\\';
    const top = stack[stack.length - 1];

    if (top) {
      if (ch === "'" && !top.inDouble) {
        top.inSingle = !top.inSingle;
        continue;
      }
      if (ch === '"' && !top.inSingle && !escaped) {
        top.inDouble = !top.inDouble;
        continue;
      }
      if (top.inSingle) continue;

      if (ch === '$' && str[i + 1] === '(' && !escaped) {
        stack.push({ openIdx: i + 1, closeCh: ')', inSingle: false, inDouble: false });
        i++;
        continue;
      }
      if (!top.inDouble && !escaped && (ch === '(' || ch === '{')) {
        stack.push({ openIdx: i, closeCh: ch === '(' ? ')' : '}', inSingle: false, inDouble: false });
        continue;
      }
      if (!top.inDouble && !escaped && ch === top.closeCh) {
        const popped = stack.pop();
        matched[popped.openIdx] = 1;
        matched[i] = 1;
      }
      continue;
    }

    if (ch === "'" && !rootDouble) {
      rootSingle = !rootSingle;
      continue;
    }
    if (ch === '"' && !rootSingle && !escaped) {
      rootDouble = !rootDouble;
      continue;
    }
    if (rootSingle) continue;

    if (ch === '$' && str[i + 1] === '(' && !escaped) {
      stack.push({ openIdx: i + 1, closeCh: ')', inSingle: false, inDouble: false });
      i++;
      continue;
    }
    if (!rootDouble && !escaped && (ch === '(' || ch === '{')) {
      stack.push({ openIdx: i, closeCh: ch === '(' ? ')' : '}', inSingle: false, inDouble: false });
    }
  }
  return matched;
}

function splitTopLevel(str, mode) {
  const parts = [];
  const matched = findMatchedDelimiters(str);
  let cur = '';
  let inSingle = false;
  let inAnsiSingle = false;
  let inDouble = false;
  let escaped = false;
  let ansiEscaped = false;
  let parenDepth = 0;
  let braceDepth = 0;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const next = str[i + 1] ?? '';

    if (ansiEscaped) {
      cur += ch;
      ansiEscaped = false;
      continue;
    }
    if (inAnsiSingle) {
      if (ch === '\\') {
        ansiEscaped = true;
        cur += ch;
        continue;
      }
      if (ch === "'") inAnsiSingle = false;
      cur += ch;
      continue;
    }
    if (escaped) {
      cur += ch;
      escaped = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\' && i + 1 < str.length && (next === '"' || next === '\\') && !(next === '"' && isWinDriveSuffix(cur))) {
        cur += ch + str[++i];
        continue;
      }
      if (ch === '`' && i + 1 < str.length && (next === '"' || next === '`' || next === "'")) {
        cur += ch + str[++i];
        continue;
      }
      if (ch === '"') inDouble = false;
      cur += ch;
      continue;
    }
    if (!inSingle && ch === '$' && next === "'") {
      inAnsiSingle = true;
      cur += "$'";
      i++;
      continue;
    }
    if (ch === '\\' && !inSingle) {
      if (next === ' ' || next === '"' || next === "'" || next === ';' || next === '|' || next === '(' || next === '{' || next === '&' || next === '\\' || next === '$') {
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

    if (!inSingle) {
      if (ch === '(' && matched[i]) {
        parenDepth++;
        cur += ch;
        continue;
      }
      if (ch === ')' && matched[i] && parenDepth > 0) {
        parenDepth--;
        cur += ch;
        continue;
      }
      if (ch === '{' && matched[i]) {
        braceDepth++;
        cur += ch;
        continue;
      }
      if (ch === '}' && matched[i] && braceDepth > 0) {
        braceDepth--;
        cur += ch;
        continue;
      }

      if (parenDepth === 0 && braceDepth === 0) {
        if (mode === 'statements') {
          if (ch === ';' || ch === '\n' || ch === '\r') {
            if (cur.trim()) parts.push(cur.trim());
            cur = '';
            continue;
          }
          if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
            if (cur.trim()) parts.push(cur.trim());
            cur = '';
            i++;
            continue;
          }
          const prev = i > 0 ? str[i - 1] : '';
          const trimmedCur = cur.trimEnd();
          if (ch === '&' && next !== '&' && next !== '>' && prev !== '>' && !trimmedCur.endsWith('|') && trimmedCur !== '') {
            parts.push(cur.trim());
            cur = '';
            continue;
          }
        } else if (mode === 'pipeline' && ch === '|') {
          if (cur.trim()) parts.push(cur.trim());
          cur = '';
          if (next === '&') i++;
          continue;
        }
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

const splitStatements = (cmd) => splitTopLevel(cmd, 'statements');
const splitPipeline = (stmt) => splitTopLevel(stmt, 'pipeline');

function tokenizeArgv(stage) {
  const tokens = [];
  let cur = '';
  let hasToken = false;
  let inSingle = false;
  let inAnsiSingle = false;
  let inDouble = false;
  let ansiEscaped = false;

  for (let i = 0; i < stage.length; i++) {
    const ch = stage[i];
    const next = stage[i + 1] ?? '';

    if (ansiEscaped) {
      cur += ch;
      hasToken = true;
      ansiEscaped = false;
      continue;
    }
    if (inAnsiSingle) {
      if (ch === '\\') {
        ansiEscaped = true;
        hasToken = true;
        continue;
      }
      if (ch === "'") {
        inAnsiSingle = false;
        continue;
      }
      cur += ch;
      hasToken = true;
      continue;
    }
    if (
      inDouble &&
      ch === '\\' &&
      !(next === '"' && isWinDriveSuffix(cur)) &&
      i + 1 < stage.length &&
      (next === '"' || next === '\\')
    ) {
      cur += stage[++i];
      hasToken = true;
      continue;
    }
    if (
      inDouble &&
      ch === '`' &&
      i + 1 < stage.length &&
      (next === '"' || next === '`' || next === "'")
    ) {
      cur += stage[++i];
      hasToken = true;
      continue;
    }
    if (!inSingle && !inDouble && ch === '$' && next === "'") {
      inAnsiSingle = true;
      hasToken = true;
      i++;
      continue;
    }
    if (!inSingle && !inDouble && ch === '^' && i + 1 < stage.length && !/\s/.test(next)) {
      cur += stage[++i];
      hasToken = true;
      continue;
    }
    if (
      !inSingle &&
      !inDouble &&
      ch === '\\' &&
      i + 1 < stage.length &&
      !/\s/.test(next) &&
      !((cur === '' || cur.endsWith('=')) && next === '\\') &&
      !/(?:^|=)(?:[A-Za-z]:|\.\.?\\|\\\\)/.test(cur + ch)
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

function unwrapPrefixes(argv) {
  const work = argv.slice();
  let i = 0;
  while (i < work.length) {
    const tok = work[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok)) {
      i++;
      continue;
    }
    if (tok.startsWith('&') && tok.length > 1) {
      work[i] = tok.slice(1);
      continue;
    }
    const exe = baseExe(tok);
    if (WRAPPER_PREFIXES.has(exe)) {
      if (exe === 'env' && work.slice(i + 1).some((a) => a === '-S' || a === '--split-string' || a.startsWith('--split-string='))) {
        break;
      }
      i++;
      while (i < work.length && work[i].startsWith('-')) {
        const flag = work[i];
        i++;
        if (flag === '--') break;
        if (flag.includes('=')) continue;
        if (
          (exe === 'sudo' && SUDO_VALUE_FLAGS.has(flag)) ||
          (exe === 'env' && ENV_VALUE_FLAGS.has(flag)) ||
          (exe === 'nice' && NICE_VALUE_FLAGS.has(flag)) ||
          (exe === 'exec' && EXEC_VALUE_FLAGS.has(flag))
        ) {
          i++;
        }
      }
      continue;
    }
    break;
  }
  return work.slice(i);
}

function extractGroupings(raw) {
  const topLevel = [];
  const allClosed = [];
  const stack = [];
  let rootSingle = false;
  let rootDouble = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const escaped = i > 0 && raw[i - 1] === '\\';
    const top = stack[stack.length - 1];

    if (top) {
      if (ch === "'" && !top.inDouble) {
        top.inSingle = !top.inSingle;
        continue;
      }
      if (ch === '"' && !top.inSingle && !escaped) {
        top.inDouble = !top.inDouble;
        continue;
      }
      if (top.inSingle) continue;

      if (ch === '$' && raw[i + 1] === '(' && !escaped) {
        stack.push({ closeCh: ')', contentStart: i + 2, inSingle: false, inDouble: false });
        i++;
        continue;
      }
      if (!top.inDouble && !escaped && (ch === '(' || ch === '{')) {
        stack.push({ closeCh: ch === '(' ? ')' : '}', contentStart: i + 1, inSingle: false, inDouble: false });
        continue;
      }
      if (!top.inDouble && !escaped && ch === top.closeCh) {
        const popped = stack.pop();
        const inner = raw.slice(popped.contentStart, i).trim();
        if (inner) {
          allClosed.push(inner);
          if (stack.length === 0) topLevel.push(inner);
        }
      }
      continue;
    }

    if (ch === "'" && !rootDouble) {
      rootSingle = !rootSingle;
      continue;
    }
    if (ch === '"' && !rootSingle && !escaped) {
      rootDouble = !rootDouble;
      continue;
    }
    if (rootSingle) continue;

    if (ch === '$' && raw[i + 1] === '(' && !escaped) {
      stack.push({ closeCh: ')', contentStart: i + 2, inSingle: false, inDouble: false });
      i++;
      continue;
    }
    if (!rootDouble && !escaped && (ch === '(' || ch === '{')) {
      stack.push({ closeCh: ch === '(' ? ')' : '}', contentStart: i + 1, inSingle: false, inDouble: false });
    }
  }

  return stack.length === 0 ? topLevel : allClosed;
}

function extractNestedCommands(raw, argv) {
  const nested = [];

  if (argv.length >= 2) {
    const exe = baseExe(argv[0]);
    if (exe === 'env') {
      for (let i = 1; i < argv.length; i++) {
        const tok = argv[i];
        if (tok === '--') break;
        if ((tok === '-S' || tok === '--split-string') && i + 1 < argv.length) {
          nested.push(argv.slice(i + 1).join(' '));
          break;
        }
        if (tok.startsWith('--split-string=')) {
          const rest = [tok.slice('--split-string='.length), ...argv.slice(i + 1)].join(' ').trim();
          if (rest) nested.push(rest);
          break;
        }
      }
    } else if (exe === 'sh' || exe === 'bash' || exe === 'zsh' || exe === 'dash' || exe === 'ksh' || exe === 'fish') {
      for (let i = 1; i < argv.length - 1; i++) {
        if (isShortFlagWithChar(argv[i], 'c')) {
          const targetIdx = argv[i + 1] === '--' && i + 2 < argv.length ? i + 2 : i + 1;
          nested.push(argv[targetIdx]);
          break;
        }
      }
    } else if (exe === 'eval') {
      const rest = argv[1] === '--' ? argv.slice(2) : argv.slice(1);
      if (rest.length > 0) nested.push(rest.join(' '));
    } else if (exe === 'cmd') {
      for (let i = 1; i < argv.length; i++) {
        if (/^\/[ck]$/i.test(argv[i]) && i + 1 < argv.length) {
          nested.push(argv.slice(i + 1).join(' '));
          break;
        }
        const attached = /^\/[ck](.+)$/i.exec(argv[i]);
        if (attached) {
          nested.push([attached[1], ...argv.slice(i + 1)].join(' '));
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
        if (/^-e(?:c|n(?:c(?:o(?:d(?:e(?:d(?:c(?:o(?:m(?:m(?:a(?:nd?)?)?)?)?)?)?)?)?)?)?)?)?$/i.test(argv[i])) {
          const b64 = argv[i + 1];
          if (/^[A-Za-z0-9+/]+=*$/.test(b64)) {
            const decoded = Buffer.from(b64, 'base64')
              .toString('utf16le')
              .replace(/\0/g, '')
              .trim();
            if (decoded) nested.push(decoded);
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
          if (
            /^-(?:ep|ex|exe|exec|executionpolicy|w|windowstyle|of|outputformat|if|inputformat|configurationname|wd|workingdirectory)$/i.test(
              tok
            )
          ) {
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
      const iexArgs = [];
      for (let i = 1; i < argv.length; i++) {
        const a = argv[i];
        const lower = a.toLowerCase();
        if (/^-(?:c|co|com|comm|comma|comman|command)$/i.test(a)) continue;
        if (PS_COMMON_SWITCH_FLAGS.has(lower)) continue;
        if (PS_COMMON_VALUE_FLAGS.has(lower)) {
          i++;
          continue;
        }
        if (a.includes(':') && PS_COMMON_VALUE_FLAGS.has(lower.split(':')[0])) continue;
        iexArgs.push(a);
      }
      if (iexArgs.length > 0) {
        nested.push(iexArgs.join(' '));
      }
    }
  }

  for (const grp of extractGroupings(raw)) {
    nested.push(grp);
  }

  let btInSingle = false;
  let btInDouble = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'" && !btInDouble) {
      btInSingle = !btInSingle;
      continue;
    }
    if (ch === '"' && !btInSingle && (i === 0 || raw[i - 1] !== '\\')) {
      btInDouble = !btInDouble;
      continue;
    }
    if (!btInSingle && ch === '`') {
      const end = raw.indexOf('`', i + 1);
      if (end === -1) break;
      const inner = raw.slice(i + 1, end).trim();
      if (inner) nested.push(inner);
      i = end;
    }
  }

  return nested;
}

function isDestructivePosixTarget(arg) {
  let norm = arg.trim().replace(/\/+/g, '/');
  if (!norm) return false;
  if (norm === '/.' || norm === '/..' || /^\/\.\.(?:\/\*?)?$/.test(norm)) return true;
  if (norm.startsWith('/./')) {
    norm = '/' + norm.slice(3).replace(/^(?:\.\/)+/, '');
  }
  if (norm.endsWith('/.')) norm = norm.slice(0, -1) || '/';
  if (norm === '/' || norm === '/*' || norm === '~' || norm === '~/' || norm === '~/*') return true;
  if (norm === '$HOME' || norm === '$HOME/' || norm === '$HOME/*' || norm === '${HOME}' || norm === '${HOME}/*') {
    return true;
  }
  if (norm === '*' || norm === '..' || norm === '../' || norm === '../*' || /^(?:\.\.\/)+\.\.(?:\/\*?)?$/.test(norm)) {
    return true;
  }
  return false;
}

function isDestructiveWindowsTarget(arg) {
  const norm = arg.trim().replace(/\//g, '\\').replace(/\\+/g, '\\');
  if (!norm) return false;
  if (/^[A-Za-z]:\\?\*?$/.test(norm)) return true;
  if (/^[A-Za-z]:\\windows(?:\\.*)?$/i.test(norm)) return true;
  if (/^[A-Za-z]:\\users\\?\*?$/i.test(norm)) return true;
  if (/^[A-Za-z]:\\users\\[^\\]+(?:\\\*?|\\|\*)?$/i.test(norm)) return true;
  if (/^(?:\$env:USERPROFILE|%USERPROFILE%)(?:\\\*?|\\|\*)?$/i.test(norm)) return true;
  if (/^(?:\$HOME|~)(?:\\\*?|\\|\*)?$/i.test(norm)) return true;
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

  if (exe === 'remove-item' || exe === 'ri' || exe === 'del' || exe === 'rd' || exe === 'rmdir' || exe === 'erase') {
    let hasRF = false;
    const targets = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (/^(?:-r(?:e(?:c(?:u(?:r(?:s(?:e)?)?)?)?)?)?|-f(?:o(?:r(?:c(?:e)?)?)?)?|\/s|\/q|\/s\/q|\/q\/s)$/i.test(a)) {
        hasRF = true;
        continue;
      }
      if (/^-(?:path|literalpath)$/i.test(a) && i + 1 < args.length) {
        targets.push(args[++i]);
        continue;
      }
      const colonPath = /^-(?:path|literalpath):(.+)$/i.exec(a);
      if (colonPath) {
        targets.push(colonPath[1]);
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

  if (exe === 'git') {
    let subIdx = 0;
    while (subIdx < args.length && args[subIdx].startsWith('-')) {
      const f = args[subIdx++];
      if (f.includes('=')) continue;
      if (
        f === '-C' ||
        f === '-c' ||
        f === '--git-dir' ||
        f === '--work-tree' ||
        f === '--namespace' ||
        f === '--super-prefix' ||
        f === '--config-env'
      ) {
        subIdx++;
      }
    }
    if (args[subIdx] === 'push') {
      const { shortFlags, longFlags, positionals } = parseGitSubArgs(
        args.slice(subIdx + 1),
        'o',
        new Set(['--push-option', '--repo', '--receive-pack', '--exec'])
      );
      if (longFlags.has('--mirror')) {
        return {
          id: 'remote-history-wipe',
          why: 'mirror-pushing can overwrite all remote refs and history',
        };
      }
      const hasForceFlag = longFlags.has('--force') || longFlags.has('--force-if-includes') || shortFlags.has('f');
      const hasDeleteFlag = longFlags.has('--delete') || shortFlags.has('d');
      const hasAllOrBranches = longFlags.has('--all') || longFlags.has('--branches');

      const hasRepoFlag = longFlags.has('--repo');
      const refspecs = !hasRepoFlag && positionals.length >= 2 ? positionals.slice(1) : positionals;
      const hasPlusRefspecProtected = refspecs.some((a) => a.startsWith('+') && isProtectedBranchRef(a));
      const hasColonDeleteProtected = refspecs.some((a) => a.startsWith(':') && isProtectedBranchRef(a));
      const targetsProtected = refspecs.some((a) => isProtectedBranchRef(a));
      if (
        ((hasForceFlag || hasDeleteFlag) && targetsProtected) ||
        (hasForceFlag && hasAllOrBranches) ||
        hasPlusRefspecProtected ||
        hasColonDeleteProtected
      ) {
        return {
          id: 'force-push-protected',
          why: 'force-pushing or deleting a protected branch (main/master/prod)',
        };
      }
    } else if (args[subIdx] === 'reset') {
      const { longFlags } = parseGitSubArgs(args.slice(subIdx + 1));
      if ([...longFlags].some((f) => /^--ha(?:r(?:d)?)?$/.test(f))) {
        return {
          id: 'local-git-wipe',
          why: 'git reset --hard discards uncommitted working-tree and index changes',
        };
      }
    } else if (args[subIdx] === 'clean') {
      const { shortFlags, longFlags } = parseGitSubArgs(
        args.slice(subIdx + 1),
        'e',
        new Set(['--exclude'])
      );
      const hasForce = longFlags.has('--force') || shortFlags.has('f');
      const hasDryRun = longFlags.has('--dry-run') || shortFlags.has('n');
      if (hasForce && !hasDryRun) {
        return {
          id: 'local-git-wipe',
          why: 'git clean -f permanently deletes untracked files',
        };
      }
    } else if (args[subIdx] === 'checkout') {
      const { positionals } = parseGitSubArgs(
        args.slice(subIdx + 1),
        'bBU',
        new Set(['--orphan', '--conflict', '--pathspec-from-file', '--unified'])
      );
      if (positionals.some(isWorktreeDot)) {
        return {
          id: 'local-git-wipe',
          why: 'git checkout . discards all unstaged changes in the working tree',
        };
      }
    } else if (args[subIdx] === 'restore') {
      const { shortFlags, longFlags, positionals } = parseGitSubArgs(
        args.slice(subIdx + 1),
        's',
        new Set(['--source', '--conflict', '--pathspec-from-file'])
      );
      const hasStaged = longFlags.has('--staged') || shortFlags.has('S');
      const hasWorktree = longFlags.has('--worktree') || shortFlags.has('W');
      if ((!hasStaged || hasWorktree) && positionals.some(isWorktreeDot)) {
        return {
          id: 'local-git-wipe',
          why: 'git restore . discards all unstaged changes in the working tree',
        };
      }
    } else if (args[subIdx] === 'branch') {
      const { shortFlags, longFlags } = parseGitSubArgs(
        args.slice(subIdx + 1),
        'u',
        new Set(['--set-upstream-to', '--format', '--sort', '--contains', '--no-contains', '--merged', '--no-merged', '--points-at', '--color', '--column'])
      );
      const hasUpperD = shortFlags.has('D');
      const hasDelete = longFlags.has('--delete') || shortFlags.has('d');
      const hasForce = longFlags.has('--force') || shortFlags.has('f');
      if (hasUpperD || (hasDelete && hasForce)) {
        return {
          id: 'local-git-wipe',
          why: 'git branch -D force-deletes a branch even if unmerged',
        };
      }
    } else if (args[subIdx] === 'stash') {
      const { positionals } = parseGitSubArgs(args.slice(subIdx + 1));
      if (positionals[0] === 'drop' || positionals[0] === 'clear') {
        return {
          id: 'local-git-wipe',
          why: 'git stash drop/clear permanently discards stashed changes',
        };
      }
    }
  }

  if (exe === 'gh') {
    const pos = [];
    let gi = 0;
    while (gi < args.length) {
      const a = args[gi];
      if (a === '--') {
        pos.push(...args.slice(gi + 1));
        break;
      }
      if (a.startsWith('-')) {
        if (!a.includes('=') && (a === '-R' || a === '--repo' || a === '--hostname')) {
          gi++;
        }
        gi++;
        continue;
      }
      pos.push(a);
      if (pos.length === 1 && a === 'api') {
        const subArgs = args.slice(gi + 1);
        let method = '';
        let hasBody = false;
        const endpoints = [];
        for (let si = 0; si < subArgs.length; si++) {
          const sa = subArgs[si];
          if (sa === '--') {
            endpoints.push(...subArgs.slice(si + 1));
            break;
          }
          if (sa === '-X' || sa === '--method') {
            if (si + 1 < subArgs.length) method = subArgs[++si];
            continue;
          }
          if (sa.startsWith('--method=')) {
            method = sa.slice('--method='.length);
            continue;
          }
          if (sa.startsWith('-X') && sa.length > 2) {
            method = sa.slice(2);
            continue;
          }
          if (sa === '-f' || sa === '-F' || sa === '--field' || sa === '--raw-field' || sa === '--input') {
            hasBody = true;
            if (si + 1 < subArgs.length) si++;
            continue;
          }
          if (
            sa.startsWith('--field=') ||
            sa.startsWith('--raw-field=') ||
            sa.startsWith('--input=') ||
            (sa.startsWith('-f') && sa.length > 2) ||
            (sa.startsWith('-F') && sa.length > 2)
          ) {
            hasBody = true;
            continue;
          }
          if (
            sa === '-H' || sa === '--header' ||
            sa === '-q' || sa === '--jq' ||
            sa === '-t' || sa === '--template' ||
            sa === '--hostname' || sa === '--cache' || sa === '--preview'
          ) {
            if (si + 1 < subArgs.length) si++;
            continue;
          }
          if (sa.startsWith('-')) continue;
          endpoints.push(sa);
        }
        const mutatesMergeEndpoint =
          endpoints.some((ep) => /(?:^|\/)(?:merges|merge)(?:$|[/?#])/i.test(ep)) &&
          ((method !== '' && method.toUpperCase() !== 'GET') || hasBody);
        const mutatesMergeGraphql = hasBody && /\bmergePullRequest\b/.test(subArgs.join(' '));
        if (mutatesMergeEndpoint || mutatesMergeGraphql) {
          return {
            id: 'remote-merge',
            why: 'gh api merge endpoint or mutation merges code on the remote repository',
          };
        }
        break;
      }
      gi++;
    }
    if (pos[0] === 'pr' && pos[1] === 'merge') {
      return {
        id: 'remote-merge',
        why: 'gh pr merge merges a pull request on the remote repository',
      };
    }
  }

  if (exe === 'npm') {
    const npmValueFlags = new Set([
      '-w', '--workspace', '--prefix', '-C', '--registry', '--tag', '--otp',
      '--access', '--cache', '--userconfig', '--loglevel',
    ]);
    let cmdToken = '';
    let dryRun = false;
    for (let ni = 0; ni < args.length; ni++) {
      const a = args[ni];
      if (a === '--') break;
      if (a === '--dry-run' || a === '--dry-run=true') {
        dryRun = true;
        continue;
      }
      if (a === '--dry-run=false') {
        dryRun = false;
        continue;
      }
      if (a.startsWith('-')) {
        if (!a.includes('=') && npmValueFlags.has(a)) ni++;
        continue;
      }
      if (!cmdToken) cmdToken = a;
    }
    if (cmdToken === 'publish' && !dryRun) {
      return {
        id: 'package-publish',
        why: 'npm publish releases a package irreversibly to a registry',
      };
    }
  }

  if (
    /^mkfs(?:\.\w+)?$/.test(exe) ||
    exe === 'diskpart' ||
    (exe === 'format' && args.some((a) => /^[A-Za-z]:[\\/]?$/.test(a))) ||
    (exe === 'dd' && args.some((a) => /^(?:of|--output)=(?:\/dev\/|\\\\\.\\physicaldrive)/i.test(a)))
  ) {
    return {
      id: 'disk-wipe',
      why: 'raw disk formatting or block device overwrite',
    };
  }

  if (exe !== 'git' && exe !== 'echo' && exe !== 'write-output') {
    if (/\b(?:DROP\s+(?:DATABASE|SCHEMA|TABLE)|TRUNCATE\s+TABLE)\b/i.test(stageRaw)) {
      return {
        id: 'destructive-sql',
        why: 'irreversible SQL schema/data destruction',
      };
    }
  }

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

function collectGroupedStageExes(st, depth = 0) {
  const exes = [baseExe(st.argv[0])];
  if (depth >= 4 || !/^(?:\$\(|&?\s*[({])/.test(st.raw)) {
    return exes;
  }
  for (const inner of st.nested) {
    for (const innerStmt of splitStatements(inner)) {
      for (const innerStage of splitPipeline(innerStmt)) {
        const innerArgv = unwrapPrefixes(tokenizeArgv(innerStage));
        const innerNested = extractNestedCommands(innerStage, innerArgv);
        exes.push(...collectGroupedStageExes({ raw: innerStage, argv: innerArgv, nested: innerNested }, depth + 1));
      }
    }
  }
  return exes;
}

function evaluateCommand(cmd, depth = 0) {
  if (!cmd) return null;
  if (depth > 4) {
    return {
      id: 'nesting-depth-exceeded',
      why: 'command nesting depth exceeded safe inspection limit',
    };
  }

  if (/:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;/.test(cmd)) {
    return { id: 'fork-bomb', why: 'shell fork bomb' };
  }

  for (const stmt of splitStatements(cmd)) {
    const stages = splitPipeline(stmt);
    const parsedStages = stages.map((s) => {
      const argv = unwrapPrefixes(tokenizeArgv(s));
      return {
        raw: s,
        argv,
        nested: extractNestedCommands(s, argv),
      };
    });

    let sawDownloader = false;
    for (const st of parsedStages) {
      const stageExes = collectGroupedStageExes(st);
      if (stageExes.some((e) => DOWNLOAD_EXECUTABLES.has(e))) {
        sawDownloader = true;
      } else if (sawDownloader && stageExes.some((e) => SHELL_EXECUTABLES.has(e))) {
        return {
          id: 'pipe-to-shell',
          why: 'piping unverified remote content directly into a shell',
        };
      }
    }

    for (const st of parsedStages) {
      const hit = evaluateStage(st.raw, st.argv);
      if (hit) return hit;

      for (const sub of st.nested) {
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

function deny(violation) {
  process.stdout.write(
    JSON.stringify({
      decision: 'deny',
      reason: `Blocked by kaira-command-guard [${violation.id}]: ${violation.why}. Do not work around this block; ask the user to run it manually if intended.`,
    }) + '\n'
  );
  process.exit(0);
}

function readBoundedStdin() {
  const chunks = [];
  const buf = Buffer.allocUnsafe(64 * 1024);
  let total = 0;
  while (true) {
    const n = fs.readSync(0, buf, 0, buf.length, null);
    if (n === 0) break;
    total += n;
    if (total > MAX_STDIN_BYTES) {
      return { oversized: true, raw: '' };
    }
    chunks.push(Buffer.from(buf.subarray(0, n)));
  }
  return { oversized: false, raw: Buffer.concat(chunks, total).toString('utf8') };
}

let stdinRes;
try {
  stdinRes = readBoundedStdin();
} catch {
  allow();
}

if (stdinRes.oversized) {
  deny({
    id: 'oversized-command',
    why: `command payload exceeds ${MAX_STDIN_BYTES} byte inspection limit`,
  });
}

const raw = stdinRes.raw;
if (!raw || !raw.trim()) {
  allow();
}

let payload;
try {
  payload = JSON.parse(raw);
} catch {
  allow();
}

function parseMaybeJsonObj(val) {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return null;
    }
  }
  return val && typeof val === 'object' ? val : null;
}

const toolArgs = parseMaybeJsonObj(payload?.toolCall?.args);
const preToolArgs = parseMaybeJsonObj(payload?.preToolHookArgs?.toolArgs);

const cmd = String(
  toolArgs?.CommandLine ??
    toolArgs?.command ??
    preToolArgs?.CommandLine ??
    preToolArgs?.command ??
    payload?.tool_input?.CommandLine ??
    payload?.tool_input?.command ??
    payload?.CommandLine ??
    payload?.command ??
    ''
).trim();

if (!cmd) {
  allow();
}

const violation = evaluateCommand(cmd);
if (violation) {
  deny(violation);
}

allow();
