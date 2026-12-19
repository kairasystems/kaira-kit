#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF_SCRIPTS_DIR = (() => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  try {
    return fs.realpathSync(dir);
  } catch {
    return path.resolve(dir);
  }
})();
const SELF_GUARD_FILES = new Set([
  path.join(SELF_SCRIPTS_DIR, 'floor-guard.mjs'),
  path.join(SELF_SCRIPTS_DIR, 'test-guards.mjs'),
]);

function parseArgs(argv) {
  let base = null;
  let cwd = process.cwd();
  let json = false;
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--base' && argv[i + 1]) {
      base = argv[++i];
    } else if (argv[i] === '--cwd' && argv[i + 1]) {
      cwd = argv[++i];
    } else if (argv[i] === '--json') {
      json = true;
    }
  }
  return { base, cwd, json };
}

const jsonModeGlobal = process.argv.includes('--json');

function bail(msg) {
  if (jsonModeGlobal) {
    console.log(
      JSON.stringify(
        {
          schemaVersion: 1,
          ok: false,
          errorKind: 'infra',
          error: msg,
          findings: [],
          next: [{ command: 'node scripts/floor-guard.mjs --base <ref> --json', why: 'Pass a valid git base ref inside a work tree', agent: 'safe' }],
        },
        null,
        2
      )
    );
  } else {
    console.error(`floor-guard: ${msg}`);
  }
  process.exit(2);
}

function git(args, cwd) {
  try {
    return execFileSync('git', ['-c', 'core.fsmonitor=false', ...args], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    return null;
  }
}

function resolveBase(explicitBase, top) {
  if (explicitBase) {
    if (explicitBase.startsWith('-')) bail(`invalid base ref: ${explicitBase}`);
    const ok = git(['rev-parse', '--verify', explicitBase], top);
    if (!ok) bail(`base ref not found: ${explicitBase}`);
    return explicitBase;
  }
  for (const candidate of ['origin/main', 'main', 'origin/master', 'master', 'HEAD~1']) {
    if (git(['rev-parse', '--verify', candidate], top)) {
      return candidate;
    }
  }
  bail('no base ref found (tried origin/main, main, origin/master, master, HEAD~1); pass --base <ref>');
}

function tokenizeGlob(pattern) {
  const tokens = [];
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        while (pattern[i + 1] === '*') i++;
        if (tokens.length === 0 || tokens[tokens.length - 1].type !== 'globstar') {
          tokens.push({ type: 'globstar' });
        }
      } else if (tokens.length === 0 || tokens[tokens.length - 1].type !== 'star') {
        tokens.push({ type: 'star' });
      }
    } else if (ch === '?') {
      tokens.push({ type: 'any' });
    } else {
      tokens.push({ type: 'char', ch });
    }
  }
  return tokens;
}

function matchGlobTokens(tokens, text) {
  const m = tokens.length;
  let dp = new Uint8Array(m + 1);
  dp[0] = 1;
  for (let j = 1; j <= m; j++) {
    if (tokens[j - 1].type === 'globstar' || tokens[j - 1].type === 'star') {
      dp[j] = dp[j - 1];
    }
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = new Uint8Array(m + 1);
    for (let j = 1; j <= m; j++) {
      const tok = tokens[j - 1];
      if (tok.type === 'globstar') {
        next[j] = dp[j] || next[j - 1] ? 1 : 0;
      } else if (tok.type === 'star') {
        next[j] = (ch !== '/' && dp[j]) || next[j - 1] ? 1 : 0;
      } else if (tok.type === 'any') {
        next[j] = dp[j - 1];
      } else if (tok.ch === ch) {
        next[j] = dp[j - 1];
      }
    }
    dp = next;
  }
  return dp[m] === 1;
}

function isBroadIgnorePattern(tokens) {
  return (
    matchGlobTokens(tokens, 'CONSTRAINTS.md') ||
    matchGlobTokens(tokens, 'pkg/CONSTRAINTS.md') ||
    matchGlobTokens(tokens, '.constraintsignore') ||
    matchGlobTokens(tokens, 'tests/sample.test.ts') ||
    (matchGlobTokens(tokens, 'src/__probe__.ts') && matchGlobTokens(tokens, 'pkg/sub/file.test.ts'))
  );
}

function loadIgnoreMatchers(top) {
  const ignoreFile = path.join(top, '.constraintsignore');
  let stat;
  try {
    stat = fs.lstatSync(ignoreFile);
  } catch {
    return { matchers: [], broadLines: [], invalidReason: null };
  }
  if (stat.isSymbolicLink() || !stat.isFile()) {
    return { matchers: [], broadLines: [], invalidReason: '.constraintsignore (must be a regular non-symlink file)' };
  }
  if (stat.size > 64 * 1024) {
    return { matchers: [], broadLines: [], invalidReason: '.constraintsignore (exceeds 64 KiB)' };
  }
  const lines = fs.readFileSync(ignoreFile, 'utf8').split(/\r?\n/);
  const matchers = [];
  const broadLines = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim().replace(/\\/g, '/');
    if (!trimmed || trimmed.startsWith('#')) continue;
    const tokens = tokenizeGlob(trimmed);
    if (isBroadIgnorePattern(tokens)) {
      broadLines.push(i + 1);
      continue;
    }
    matchers.push(tokens);
  }
  return { matchers, broadLines, invalidReason: null };
}

const { base: argBase, cwd: argCwd, json: argJson } = parseArgs(process.argv);
const top = git(['rev-parse', '--show-toplevel'], argCwd)?.trim();
if (!top) bail('not inside a git work tree');

const baseRef = resolveBase(argBase, top);
let mergeBase = git(['merge-base', baseRef, 'HEAD'], top)?.trim();
if (!mergeBase && baseRef === 'HEAD~1') {
  mergeBase = git(['rev-parse', 'HEAD~1'], top)?.trim();
}
if (!mergeBase) bail(`no merge base against ${baseRef}`);

const trackedDiff = git(
  [
    '-c',
    'core.quotePath=false',
    '-c',
    'diff.mnemonicPrefix=false',
    '-c',
    'diff.noprefix=false',
    '-c',
    'diff.renames=false',
    'diff',
    '--no-ext-diff',
    '--no-textconv',
    '--no-renames',
    '--unified=0',
    mergeBase,
    '--',
  ],
  top
);
if (trackedDiff === null) bail(`could not diff against ${mergeBase}`);

const numstatRaw = git(
  [
    '-c',
    'core.quotePath=false',
    '-c',
    'diff.renames=false',
    'diff',
    '--no-ext-diff',
    '--no-textconv',
    '--no-renames',
    '--numstat',
    '-z',
    mergeBase,
    '--',
  ],
  top
);

const exactTestRenameRaw = git(
  [
    '-c',
    'core.quotePath=false',
    '-c',
    'diff.renames=true',
    'diff',
    '--no-ext-diff',
    '--no-textconv',
    '--diff-filter=R',
    '--find-renames=100%',
    '--name-status',
    '-z',
    mergeBase,
    '--',
  ],
  top
);

const untrackedRaw = git(['ls-files', '-z', '--others', '--exclude-standard'], top);
if (untrackedRaw === null) bail('could not list untracked files');

const isTest = (f) => /(?:^|\/)(?:test|tests|__tests__)\/|(?:\.(?:test|spec)\.|_test\.|test_)/i.test(f);
const isConstraints = (f) => /(?:^|\/)CONSTRAINTS\.md$/.test(f);
const { matchers: ignoreMatchers, broadLines: broadIgnoreLines, invalidReason: invalidIgnoreReason } = loadIgnoreMatchers(top);
const isIgnored = (rel) => {
  if (!rel || isConstraints(rel) || rel === '.constraintsignore' || isTest(rel)) return false;
  return ignoreMatchers.some((tokens) => matchGlobTokens(tokens, rel));
};

const renamedTests = new Set();
if (exactTestRenameRaw) {
  const parts = exactTestRenameRaw.split('\0');
  for (let i = 0; i + 2 < parts.length; i += 3) {
    const status = parts[i];
    const oldP = parts[i + 1].replace(/\\/g, '/');
    const newP = parts[i + 2].replace(/\\/g, '/');
    if (status === 'R100' && isTest(oldP) && isTest(newP)) {
      renamedTests.add(oldP);
    }
  }
}

const added = [];
const removed = [];
const deleted = [];
const unscannedUntracked = [];
const unscannedBinaryDiff = [];

function unquoteGitHeaderPath(raw) {
  let s = raw;
  if (s.startsWith('"')) {
    const bytes = [];
    let i = 1;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"') break;
      if (ch === '\\' && i + 1 < s.length) {
        const rest = s.slice(i + 1);
        const oct = /^[0-7]{3}/.exec(rest);
        if (oct) {
          bytes.push(parseInt(oct[0], 8));
          i += 4;
          continue;
        }
        const escMap = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '\\': 92, '"': 34 };
        if (s[i + 1] in escMap) {
          bytes.push(escMap[s[i + 1]]);
          i += 2;
          continue;
        }
        bytes.push(...Buffer.from(s[i + 1], 'utf8'));
        i += 2;
        continue;
      }
      bytes.push(...Buffer.from(ch, 'utf8'));
      i++;
    }
    s = Buffer.from(bytes).toString('utf8');
  } else {
    const tabIdx = s.indexOf('\t');
    if (tabIdx !== -1) s = s.slice(0, tabIdx);
  }
  s = s.replace(/\\/g, '/');
  if (s === '/dev/null') return '/dev/null';
  return s.replace(/^[ab]\//, '');
}

let file = '';
let oldFile = '';
let inHeader = false;
let oldLine = 0;
let newLine = 0;

for (const line of trackedDiff.split(/\r?\n/)) {
  if (line.startsWith('diff ')) {
    inHeader = true;
  } else if (line.startsWith('@@')) {
    inHeader = false;
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (m) {
      oldLine = Number(m[1]);
      newLine = Number(m[2]);
    }
  } else if (inHeader) {
    if (line.startsWith('--- ')) {
      oldFile = unquoteGitHeaderPath(line.slice(4));
    } else if (line.startsWith('+++ ')) {
      const newFile = unquoteGitHeaderPath(line.slice(4));
      file = newFile === '/dev/null' ? oldFile : newFile;
      if (newFile === '/dev/null' && !isIgnored(file) && !renamedTests.has(file)) {
        deleted.push(file);
      }
    }
  } else if (line.startsWith('+')) {
    if (!isIgnored(file)) added.push({ file, line: newLine, text: line.slice(1) });
    newLine++;
  } else if (line.startsWith('-')) {
    if (!isIgnored(oldFile)) removed.push({ file: oldFile, oldPath: oldFile, line: oldLine, text: line.slice(1) });
    oldLine++;
  }
}

const BINARY_EXT_RX = /\.(?:png|jpe?g|gif|webp|ico|woff2?|ttf|eot|pdf|zip|gz|tar|wasm|exe|dll|so|dylib|bin|mp3|mp4|mov|avi)$/i;

if (numstatRaw) {
  for (const rec of numstatRaw.split('\0')) {
    if (!rec.startsWith('-\t-\t')) continue;
    const rel = rec.slice(3).replace(/\\/g, '/');
    if (rel && !isIgnored(rel) && !BINARY_EXT_RX.test(rel)) {
      unscannedBinaryDiff.push(rel);
    }
  }
}

for (const relRaw of untrackedRaw.split('\0')) {
  const rel = relRaw.replace(/\\/g, '/');
  if (!rel || isIgnored(rel)) continue;
  const full = path.join(top, rel);
  let stat;
  try {
    stat = fs.lstatSync(full);
  } catch {
    continue;
  }
  if (stat.isSymbolicLink() || !stat.isFile()) continue;
  if (stat.size > 1024 * 1024) {
    if (!BINARY_EXT_RX.test(rel)) {
      unscannedUntracked.push(`${rel} (exceeds 1 MiB)`);
    }
    continue;
  }
  const buf = fs.readFileSync(full);
  if (buf.includes(0)) {
    if (!BINARY_EXT_RX.test(rel)) {
      unscannedUntracked.push(`${rel} (contains NUL byte)`);
    }
    continue;
  }
  const lines = buf.toString('utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    added.push({ file: rel, line: i + 1, text: lines[i] });
  }
}

const findings = [];
const flag = (rule, where) => findings.push({ rule, where });
const at = (l) => `${l.file}:${l.line}`;
const atBase = (l) => `${l.oldPath}:${l.line} (removed)`;
const isDoc = (f) => /\.(?:md|mdx|txt)$/i.test(f);
const isSelfGuard = (f) => {
  const candidate = path.resolve(top, f);
  try {
    return SELF_GUARD_FILES.has(fs.realpathSync(candidate));
  } catch {
    return SELF_GUARD_FILES.has(candidate);
  }
};

if (invalidIgnoreReason) {
  flag('invalid-constraintsignore', invalidIgnoreReason);
}
for (const lineNo of broadIgnoreLines) {
  flag('broad-constraintsignore', `.constraintsignore:${lineNo}`);
}
for (const entry of unscannedUntracked) {
  flag('unscanned-untracked-file', entry);
}
for (const rel of unscannedBinaryDiff) {
  flag('unscanned-binary-diff', `${rel} (binary diff omitted)`);
}

const SUPPRESSIONS = /@ts-ignore|@ts-nocheck|@ts-expect-error|eslint-disable|biome-ignore|oxlint-disable|#\s*noqa|#\s*type:\s*ignore|istanbul ignore|c8 ignore|nosemgrep|gitleaks:allow|Stryker disable/;
const STUBS = /throw new (?:Error|NotImplementedError?)\s*\([^)]*not implemented|raise NotImplementedError\b|catch\s*(?:\([^)]*\))?\s*\{\s*\}|\bpass\s*#\s*stub\b|\b(?:TODO|FIXME)\b/i;
const SKIPS = /\.(?:skip|only|todo)\b|\bxit\(|\bxdescribe\(|@pytest\.mark\.skip|@unittest\.skip|\bt\.Skip\(/;

const PLACEHOLDER_USERS = new Set([
  'user',
  'username',
  'your-user',
  'your-username',
  'yourname',
  'your_name',
  'name',
  'you',
  'alice',
  'bob',
  'example',
  'runner',
  'ubuntu',
  'root',
  'public',
  'default',
  'default user',
  'all users',
  'git',
  'node',
  'vscode',
  'codespace',
  'containeruser',
  'administrator',
  'admin',
  'dev',
  'developer',
  'test',
]);
const WIN_USER_PATH_RX = /[A-Za-z]:(?:\\\\|\\|\/)[Uu]sers(?:\\\\|\\|\/)([A-Za-z0-9._-]+)(?:\\\\|\\|\/)/g;
const POSIX_USER_PATH_RX = /(?:^|[\s"'`([=]|file:\/\/)\/(?:Users|home)\/([A-Za-z0-9._-]+)\//g;

function hasHardcodedUserPath(text) {
  for (const m of text.matchAll(WIN_USER_PATH_RX)) {
    if (!PLACEHOLDER_USERS.has(m[1].toLowerCase())) return true;
  }
  for (const m of text.matchAll(POSIX_USER_PATH_RX)) {
    if (!PLACEHOLDER_USERS.has(m[1].toLowerCase())) return true;
  }
  return false;
}

const EXCEPTION_ROW_RX = /^\|\s*(?:[WE]\d+|[A-Z]{2,10}-\d+)\s*\|/;

function loadExceptionRowLines(filePath) {
  const full = path.join(top, filePath);
  const rows = new Set();
  try {
    const text = fs.readFileSync(full, 'utf8');
    const lines = text.split(/\r?\n/);
    let inExceptions = false;
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (/^#+\s*exceptions\b/i.test(s)) {
        inExceptions = true;
        continue;
      }
      if (/^#+\s/.test(s)) {
        inExceptions = false;
        continue;
      }
      if (inExceptions && s.startsWith('|') && !/^\|\s*id\s*\|/i.test(s) && !/^\|[\s:|-]+\|$/.test(s)) {
        rows.add(i + 1);
      }
    }
  } catch {
    // Missing/deleted CONSTRAINTS.md
  }
  return rows;
}

const exceptionLinesByFile = new Map();
const isAddedException = (l) => {
  if (EXCEPTION_ROW_RX.test(l.text.trim())) return true;
  if (!exceptionLinesByFile.has(l.file)) {
    exceptionLinesByFile.set(l.file, loadExceptionRowLines(l.file));
  }
  return exceptionLinesByFile.get(l.file).has(l.line);
};

for (const l of added) {
  if (isSelfGuard(l.file)) continue;
  if (hasHardcodedUserPath(l.text)) {
    flag('hardcoded-user-path', at(l));
  }
  if (isConstraints(l.file)) {
    if (isAddedException(l)) {
      flag('new-exception', at(l));
    }
    continue;
  }
  if (!isDoc(l.file) && SUPPRESSIONS.test(l.text)) {
    flag('silenced-checker', at(l));
  }
  if (!isDoc(l.file) && STUBS.test(l.text)) {
    flag('unfinished-work', at(l));
  }
  if (!isDoc(l.file) && SKIPS.test(l.text)) {
    flag('test-made-easier', at(l));
  }
}

for (const f of deleted) {
  if (isTest(f)) flag('test-deleted', `${f} (file deleted)`);
}

for (const l of removed) {
  if (isTest(l.file) && !deleted.includes(l.file) && !renamedTests.has(l.file) && /\b(?:expect|assert|should)\b/.test(l.text)) {
    flag('assertion-removed', atBase(l));
  }
}

const ruleKey = (t) => {
  const s = t.trim();
  if (s.startsWith('|')) return s.split('|').map((c) => c.trim()).filter(Boolean)[0] ?? '';
  if (/^[-*] /.test(s)) return s.slice(2).split(':')[0].trim();
  if (/^\d+\.\s+/.test(s)) return s.replace(/^\d+\.\s+/, '').split(':')[0].trim();
  return null;
};
const isException = (t) => EXCEPTION_ROW_RX.test(t.trim());
const ruleSkeleton = (t) => t.replace(/\d+(?:\.\d+)?/g, '<N>').replace(/\s+/g, ' ').trim();
const MIN_BEFORE = /(?:>=|>|≥|at least|minimum|\bmin\b|no less than|not fall|not drop)\s*$/;
const MAX_BEFORE = /(?:<=|<|≤|at most|maximum|\bmax\b|no more than|under|below|not grow|not exceed)\s*$/;
const MIN_AFTER = /^\s*\S*\s*(?:\|\s*)?(?:or more|or higher|must not fall|must not drop)/;
const MAX_AFTER = /^\s*\S*\s*(?:\|\s*)?(?:or less|or lower|must not grow|must not exceed)/;

function thresholds(t) {
  const out = [];
  const re = /\d+(?:\.\d+)?/g;
  let m;
  while ((m = re.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 40).toLowerCase();
    const dir =
      MIN_BEFORE.test(before) || MIN_AFTER.test(after)
        ? 'min'
        : MAX_BEFORE.test(before) || MAX_AFTER.test(after)
          ? 'max'
          : null;
    out.push({ n: Number(m[0]), dir });
  }
  return out;
}

const removedRules = removed.filter((l) => isConstraints(l.file) && ruleKey(l.text) !== null);
const addedRules = added.filter((l) => isConstraints(l.file) && ruleKey(l.text) !== null);
const matchedAdded = new Set();

for (const r of removedRules) {
  const key = ruleKey(r.text);
  const idx = addedRules.findIndex((x, i) => !matchedAdded.has(i) && x.file === r.file && ruleKey(x.text) === key);
  if (idx === -1) {
    if (!isException(r.text)) flag('rule-removed', atBase(r));
    continue;
  }
  matchedAdded.add(idx);
  const a = addedRules[idx];
  const before = thresholds(r.text);
  const after = thresholds(a.text);
  let verdict = null;
  for (const dir of ['min', 'max', null]) {
    const was = before.filter((x) => x.dir === dir);
    const now = after.filter((x) => x.dir === dir);
    was.forEach((b, i) => {
      const n = now[i];
      if (verdict) return;
      if (!n) verdict = 'threshold-removed';
      else if (n.n === b.n) return;
      else if (dir === 'min' ? n.n < b.n : dir === 'max' ? n.n > b.n : true) {
        verdict = dir ? 'threshold-loosened' : 'threshold-changed';
      }
    });
  }
  if (verdict) {
    flag(verdict, `${atBase(r)} -> ${at(a)}`);
  } else if (ruleSkeleton(r.text) !== ruleSkeleton(a.text)) {
    flag('rule-changed', `${atBase(r)} -> ${at(a)}`);
  }
}

if (findings.length === 0) {
  if (argJson) {
    console.log(JSON.stringify({ schemaVersion: 1, ok: true, errorKind: null, base: baseRef, findings: [], next: [] }, null, 2));
  } else {
    console.log('floor-guard: clean');
  }
  process.exit(0);
}

if (argJson) {
  console.log(
    JSON.stringify(
      {
        schemaVersion: 1,
        ok: false,
        errorKind: 'finding',
        base: baseRef,
        findings,
        next: [{ command: `node scripts/floor-guard.mjs --base ${baseRef} --json`, why: 'Re-run after fixing floor violations', agent: 'safe' }],
      },
      null,
      2
    )
  );
  process.exit(1);
}

console.error(`floor-guard: ${findings.length} floor violation(s):`);
for (const f of findings) {
  console.error(`  [${f.rule}] ${f.where}`);
}
console.error('\nFix the violations or route intentional exceptions through CONSTRAINTS.md with owner + expiry.');
process.exit(1);
