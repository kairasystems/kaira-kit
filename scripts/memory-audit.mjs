#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const PLUGIN_ROOT_REAL = (() => {
  try {
    return fs.realpathSync(PLUGIN_ROOT);
  } catch {
    return PLUGIN_ROOT;
  }
})();

const MAX_FAILURE_FILE_BYTES = 2 * 1024 * 1024;
const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
const TARGET_SLUG_RX = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const VALID_STATUSES = new Set(['open', 'resolved']);
const VALID_ATTRIBUTIONS = new Set(['verified', 'confounded', 'unverified']);
const REQUIRED_NON_EMPTY_STRINGS = [
  'id',
  'date',
  'area',
  'symptom',
  'root_cause',
  'never_do',
  'skill_or_check',
  'improvement_idea',
  'source',
];

function isInsideDir(parentReal, childReal) {
  const rel = path.relative(parentReal, childReal);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function isValidCalendarDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function sanitizeTerminalText(str) {
  return String(str)
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .trim();
}

function usage() {
  return `Usage: node memory-audit.mjs [options]

Options:
  --roots <dir>     Root directory to scan (.agent-memory/failures.jsonl and immediate subdirs). Repeatable.
  --target <slug>   Filter reported items by kit_target slug (e.g. project-only or target package name)
  --all             Include already-promoted items in output (all rows are always schema-validated)
  --json            Emit structured JSON report
  -h, --help        Show this help`;
}

const jsonModeGlobal = process.argv.includes('--json');

function failUsage(msg) {
  if (jsonModeGlobal) {
    process.stdout.write(
      `${JSON.stringify({ schemaVersion: 1, ok: false, errorKind: 'infra', error: msg, next: [] }, null, 2)}\n`
    );
  } else {
    process.stderr.write(`memory-audit: ${msg}\n`);
  }
  process.exit(2);
}

function parseArgs(argv) {
  const opts = {
    roots: [],
    target: null,
    all: false,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (arg === '--roots') {
      if (i + 1 >= argv.length) failUsage('Missing value for --roots');
      opts.roots.push(path.resolve(argv[++i]));
    } else if (arg === '--target') {
      if (i + 1 >= argv.length) failUsage('Missing value for --target');
      const target = argv[++i];
      if (!TARGET_SLUG_RX.test(target)) {
        failUsage(`Invalid --target "${target}". Expected a lowercase target slug (e.g. project-only or plugin/repo name).`);
      }
      opts.target = target;
    } else if (arg === '--all') {
      opts.all = true;
    } else if (arg === '--json') {
      opts.json = true;
    } else {
      failUsage(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

function isIgnorableFsError(err) {
  return Boolean(
    err && (err.code === 'ENOENT' || err.code === 'ENOTDIR' || err.code === 'EACCES' || err.code === 'ELOOP')
  );
}

function discoverFailureFiles(roots) {
  const seen = new Set();
  const files = [];

  const maybeAddProject = (projectDir, expectedContainerReal) => {
    const memDir = path.join(projectDir, '.agent-memory');
    const candidate = path.join(memDir, 'failures.jsonl');
    let real;
    try {
      const memStat = fs.lstatSync(memDir);
      if (memStat.isSymbolicLink() || !memStat.isDirectory()) return;

      const fileLstat = fs.lstatSync(candidate);
      if (fileLstat.isSymbolicLink() || !fileLstat.isFile()) return;

      real = fs.realpathSync(candidate);
    } catch (err) {
      if (isIgnorableFsError(err)) return;
      throw err;
    }
    if (expectedContainerReal && !isInsideDir(expectedContainerReal, real)) return;
    if (seen.has(real)) return;
    seen.add(real);
    files.push(real);
  };

  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    let rootReal;
    try {
      const stat = fs.statSync(root);
      if (!stat.isDirectory()) continue;
      rootReal = fs.realpathSync(root);
    } catch (err) {
      if (isIgnorableFsError(err)) continue;
      throw err;
    }

    maybeAddProject(root, rootReal);
    let entries;
    try {
      entries = fs.readdirSync(root, { withFileTypes: true });
    } catch (err) {
      if (isIgnorableFsError(err)) continue;
      throw err;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        maybeAddProject(path.join(root, entry.name), rootReal);
      } else if (entry.isSymbolicLink()) {
        const subPath = path.join(root, entry.name);
        let subReal;
        try {
          subReal = fs.realpathSync(subPath);
          if (!fs.statSync(subReal).isDirectory()) continue;
        } catch (err) {
          if (isIgnorableFsError(err)) continue;
          throw err;
        }
        maybeAddProject(subPath, rootReal);
      }
    }
  }

  files.sort();
  return files;
}

function validateRow(row, seenIds) {
  const rowErrors = [];
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    return ['row must be a JSON object'];
  }
  for (const field of REQUIRED_NON_EMPTY_STRINGS) {
    if (typeof row[field] !== 'string' || !row[field].trim()) {
      rowErrors.push(`missing or empty string field "${field}"`);
    }
  }
  if (typeof row.date === 'string' && row.date.trim() && !isValidCalendarDate(row.date)) {
    rowErrors.push(`invalid date "${row.date}" (expected valid YYYY-MM-DD calendar date)`);
  }
  if (!VALID_SEVERITIES.has(row.severity)) {
    rowErrors.push(`invalid severity "${String(row.severity)}"`);
  }
  if (typeof row.kit_target !== 'string' || !TARGET_SLUG_RX.test(row.kit_target)) {
    rowErrors.push(`invalid kit_target "${String(row.kit_target)}" (expected lowercase slug)`);
  }
  if (!VALID_STATUSES.has(row.status)) {
    rowErrors.push(`invalid status "${String(row.status)}"`);
  }
  if (typeof row.promoted !== 'boolean') {
    rowErrors.push('field "promoted" must be a boolean');
  }
  if (row.attribution !== undefined && !VALID_ATTRIBUTIONS.has(row.attribution)) {
    rowErrors.push(`invalid attribution "${String(row.attribution)}" (expected verified|confounded|unverified)`);
  }
  if (typeof row.id === 'string' && row.id.trim()) {
    if (seenIds.has(row.id)) {
      rowErrors.push(`duplicate id "${row.id}"`);
    }
    seenIds.add(row.id);
  }
  return rowErrors;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(`${usage()}\n`);
    process.exit(0);
  }

  const roots = opts.roots.length > 0 ? opts.roots : [process.cwd(), PLUGIN_ROOT];
  const files = discoverFailureFiles(roots);

  let totalRows = 0;
  let unpromotedCount = 0;
  let confoundedCount = 0;
  const errors = [];
  const items = [];

  for (const filePath of files) {
    const project = path.basename(path.dirname(path.dirname(filePath)));
    const provenance = isInsideDir(PLUGIN_ROOT_REAL, filePath) ? 'plugin-root' : 'external-root';

    let rawText;
    try {
      const stat = fs.lstatSync(filePath);
      if (stat.isSymbolicLink() || !stat.isFile() || stat.size > MAX_FAILURE_FILE_BYTES) {
        errors.push({ file: filePath, line: 0, reason: `unreadable or oversized file (> ${MAX_FAILURE_FILE_BYTES} bytes)` });
        continue;
      }
      rawText = fs.readFileSync(filePath, 'utf8');
    } catch {
      errors.push({ file: filePath, line: 0, reason: 'failed to read failures.jsonl' });
      continue;
    }

    const lines = rawText.split(/\r?\n/);
    const seenIds = new Set();

    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      const trimmed = lines[i].trim();
      if (!trimmed) continue;

      totalRows++;
      let row;
      try {
        row = JSON.parse(trimmed);
      } catch {
        errors.push({ file: filePath, line: lineNo, reason: 'invalid JSON syntax' });
        continue;
      }

      const rowErrors = validateRow(row, seenIds);
      if (rowErrors.length > 0) {
        for (const reason of rowErrors) {
          errors.push({ file: filePath, line: lineNo, reason });
        }
        continue;
      }

      if (opts.target && row.kit_target !== opts.target) continue;
      if (!row.promoted) unpromotedCount++;
      const attribution = row.attribution ?? 'unverified';
      const blockedPromotion = attribution === 'confounded' && !row.promoted;
      if (blockedPromotion) confoundedCount++;
      if (!opts.all && row.promoted) continue;

      items.push({
        project,
        provenance,
        file: filePath,
        line: lineNo,
        id: row.id,
        date: row.date,
        severity: row.severity,
        kit_target: row.kit_target,
        skill_or_check: row.skill_or_check,
        status: row.status,
        promoted: row.promoted,
        attribution,
        blockedPromotion,
        symptom: row.symptom,
        improvement_idea: row.improvement_idea,
      });
    }
  }

  if (opts.json) {
    const ok = errors.length === 0;
    const next = ok
      ? []
      : [{ command: 'node scripts/memory-audit.mjs --json', why: 'Fix schema errors in failures.jsonl', agent: 'safe' }];
    process.stdout.write(
      `${JSON.stringify(
        {
          schemaVersion: 1,
          ok,
          errorKind: ok ? null : 'finding',
          next,
          filesScanned: files.length,
          totalRows,
          unpromotedCount,
          confoundedCount,
          errors,
          items,
        },
        null,
        2
      )}\n`
    );
  } else {
    process.stdout.write(
      `memory-audit: scanned ${files.length} file(s), ${totalRows} row(s), ${unpromotedCount} unpromoted` +
        (confoundedCount > 0 ? `, ${confoundedCount} confounded` : '') +
        (opts.target ? ` (target=${opts.target})` : '') +
        '\n'
    );
    for (const item of items) {
      const safeProject = sanitizeTerminalText(item.project);
      const safeId = sanitizeTerminalText(item.id);
      const safeSkill = sanitizeTerminalText(item.skill_or_check);
      const safeIdea = sanitizeTerminalText(item.improvement_idea);
      const attrTag = item.blockedPromotion ? ' [CONFOUNDED: do not promote]' : '';
      process.stdout.write(
        `  [${item.kit_target}|${item.provenance}] ${safeProject}#${safeId} (${item.severity}, ${item.status}, promoted=${item.promoted}, attribution=${item.attribution})${attrTag}: ${safeSkill} -> ${safeIdea}\n`
      );
    }
    for (const err of errors) {
      process.stderr.write(`  [schema-error] ${sanitizeTerminalText(err.file)}:${err.line}: ${sanitizeTerminalText(err.reason)}\n`);
    }
  }

  process.exit(errors.length > 0 ? 1 : 0);
}

main();
