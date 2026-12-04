#!/usr/bin/env node
/**
 * floor-guard.mjs — Cross-platform diff-scoped enforcement of the quality floor.
 * Detects agent shortcuts to green: silenced checkers, unfinished stubs, weakened tests,
 * loosened CONSTRAINTS.md thresholds, and untracked exceptions.
 * Exit codes: 0 = clean, 1 = violations found, 2 = operational error.
 * Never prints matched line content so secrets cannot leak into logs.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  let base = null;
  let cwd = process.cwd();
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--base' && argv[i + 1]) {
      base = argv[++i];
    } else if (argv[i] === '--cwd' && argv[i + 1]) {
      cwd = argv[++i];
    }
  }
  return { base, cwd };
}

function bail(msg) {
  console.error(`floor-guard: ${msg}`);
  process.exit(2);
}

function git(args, cwd) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    return null;
  }
}

function resolveBase(explicitBase, top) {
  if (explicitBase) {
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

function loadIgnoreMatchers(top) {
  const ignoreFile = path.join(top, '.constraintsignore');
  if (!fs.existsSync(ignoreFile)) return [];
  const lines = fs.readFileSync(ignoreFile, 'utf8').split(/\r?\n/);
  const matchers = [];
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const escaped = trimmed
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '::GLOBSTAR::')
      .replace(/\*/g, '[^/]*')
      .replace(/::GLOBSTAR::/g, '.*')
      .replace(/\?/g, '.');
    matchers.push(new RegExp(`^${escaped}$`));
  }
  return matchers;
}

const { base: argBase, cwd: argCwd } = parseArgs(process.argv);
const top = git(['rev-parse', '--show-toplevel'], argCwd)?.trim();
if (!top) bail('not inside a git work tree');

const baseRef = resolveBase(argBase, top);
let mergeBase = git(['merge-base', baseRef, 'HEAD'], top)?.trim();
if (!mergeBase && baseRef === 'HEAD~1') {
  mergeBase = git(['rev-parse', 'HEAD~1'], top)?.trim();
}
if (!mergeBase) bail(`no merge base against ${baseRef}`);

const trackedDiff = git(['diff', '--unified=0', mergeBase, '--'], top);
if (trackedDiff === null) bail(`could not diff against ${mergeBase}`);

const untrackedRaw = git(['ls-files', '--others', '--exclude-standard'], top);
if (untrackedRaw === null) bail('could not list untracked files');

const ignoreMatchers = loadIgnoreMatchers(top);
const isIgnored = (rel) => ignoreMatchers.some((rx) => rx.test(rel));

const added = [];
const removed = [];
const deleted = [];

const pathOf = (s) => s.replace(/^[ab]\//, '').replace(/\t$/, '');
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
      oldFile = pathOf(line.slice(4));
    } else if (line.startsWith('+++ ')) {
      const newFile = pathOf(line.slice(4));
      file = newFile === '/dev/null' ? oldFile : newFile;
      if (newFile === '/dev/null' && !isIgnored(file)) {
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

for (const relRaw of untrackedRaw.split(/\r?\n/)) {
  const rel = relRaw.trim().replace(/\\/g, '/');
  if (!rel || isIgnored(rel)) continue;
  const full = path.join(top, rel);
  let stat;
  try {
    stat = fs.statSync(full);
  } catch {
    continue;
  }
  if (!stat.isFile() || stat.size > 1024 * 1024) continue;
  const buf = fs.readFileSync(full);
  if (buf.includes(0)) continue;
  const lines = buf.toString('utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    added.push({ file: rel, line: i + 1, text: lines[i] });
  }
}

const findings = [];
const flag = (rule, where) => findings.push({ rule, where });
const at = (l) => `${l.file}:${l.line}`;
const atBase = (l) => `${l.oldPath}:${l.line} (removed)`;
const isTest = (f) => /(?:^|\/)(?:test|tests|__tests__)\/|(?:\.(?:test|spec)\.|_test\.|test_)/i.test(f);
const isConstraints = (f) => /(?:^|\/)CONSTRAINTS\.md$/.test(f);
const isDoc = (f) => /\.(?:md|mdx|txt)$/i.test(f);
const isSelfGuard = (f) => /(?:^|\/)(?:floor-guard|test-guards)\.mjs$/.test(f);

const SUPPRESSIONS = /@ts-ignore|@ts-nocheck|@ts-expect-error|eslint-disable|biome-ignore|oxlint-disable|#\s*noqa|#\s*type:\s*ignore|istanbul ignore|c8 ignore|nosemgrep|gitleaks:allow|Stryker disable/;
const STUBS = /throw new (?:Error|NotImplementedError?)\s*\([^)]*not implemented|raise NotImplementedError\b|catch\s*(?:\([^)]*\))?\s*\{\s*\}|\bpass\s*#\s*stub\b|\b(?:TODO|FIXME)\b/i;
const SKIPS = /\.(?:skip|only|todo)\b|\bxit\(|\bxdescribe\(|@pytest\.mark\.skip|@unittest\.skip|\bt\.Skip\(/;

for (const l of added) {
  if (isSelfGuard(l.file) || isConstraints(l.file)) {
    if (isConstraints(l.file) && /^\|\s*(?:W|E)\d+\s*\|/.test(l.text)) {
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
  if (isTest(l.file) && !deleted.includes(l.file) && /\b(?:expect|assert|should)\b/.test(l.text)) {
    flag('assertion-removed', atBase(l));
  }
}

const ruleKey = (t) => {
  const s = t.trim();
  if (s.startsWith('|')) return s.split('|').map((c) => c.trim()).filter(Boolean)[0] ?? '';
  if (/^[-*] /.test(s)) return s.slice(2).split(':')[0].trim();
  return null;
};
const isException = (t) => /^\|\s*(?:W|E)\d+\s*\|/.test(t.trim());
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

for (const r of removedRules) {
  const a = addedRules.find((x) => ruleKey(x.text) === ruleKey(r.text));
  if (!a) {
    if (!isException(r.text)) flag('rule-removed', atBase(r));
    continue;
  }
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
  if (verdict) flag(verdict, `${atBase(r)} -> ${at(a)}`);
}

if (findings.length === 0) {
  console.log('floor-guard: clean');
  process.exit(0);
}

console.error(`floor-guard: ${findings.length} floor violation(s):`);
for (const f of findings) {
  console.error(`  [${f.rule}] ${f.where}`);
}
console.error('\nFix the violations or route intentional exceptions through CONSTRAINTS.md with owner + expiry.');
process.exit(1);
