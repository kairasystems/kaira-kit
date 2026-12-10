#!/usr/bin/env node
/**
 * memory-audit.mjs — Validate `.agent-memory/failures.jsonl` files and aggregate
 * unpromoted evolution signals across local repositories and `<PLUGIN_ROOT>`.
 * Exit codes: 0 = valid, 1 = schema/JSON errors, 2 = CLI usage error.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, '..');

const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
const TARGET_SLUG_RX = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const VALID_STATUSES = new Set(['open', 'resolved']);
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

function usage() {
  return `Usage: node memory-audit.mjs [options]

Options:
  --roots <dir>     Root directory to scan (.agent-memory/failures.jsonl and immediate subdirs). Repeatable.
  --target <slug>   Filter reported items by kit_target slug (e.g. project-only or target package name)
  --all             Include already-promoted items in output (all rows are always schema-validated)
  --json            Emit structured JSON report
  -h, --help        Show this help`;
}

function failUsage(msg) {
  process.stderr.write(`memory-audit: ${msg}\n`);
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

function discoverFailureFiles(roots) {
  const seen = new Set();
  const files = [];

  const maybeAdd = (candidate) => {
    if (!fs.existsSync(candidate)) return;
    try {
      const real = fs.realpathSync(candidate);
      if (seen.has(real)) return;
      if (fs.statSync(real).isFile()) {
        seen.add(real);
        files.push(real);
      }
    } catch {
      // Ignore inaccessible candidate
    }
  };

  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    let stat;
    try {
      stat = fs.statSync(root);
    } catch {
      continue;
    }
    if (!stat.isDirectory()) continue;

    maybeAdd(path.join(root, '.agent-memory', 'failures.jsonl'));
    let entries;
    try {
      entries = fs.readdirSync(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isDirectory() || entry.isSymbolicLink()) {
        maybeAdd(path.join(root, entry.name, '.agent-memory', 'failures.jsonl'));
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
  if (typeof row.date === 'string' && row.date.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
    rowErrors.push(`invalid date "${row.date}" (expected YYYY-MM-DD)`);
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
  const errors = [];
  const items = [];

  for (const filePath of files) {
    const project = path.basename(path.dirname(path.dirname(filePath)));
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    const seenIds = new Set();

    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      const trimmed = lines[i].trim();
      if (!trimmed) continue;

      totalRows++;
      let row;
      try {
        row = JSON.parse(trimmed);
      } catch (err) {
        errors.push({ file: filePath, line: lineNo, reason: `invalid JSON (${err.message})` });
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
      if (!opts.all && row.promoted) continue;

      items.push({
        project,
        file: filePath,
        line: lineNo,
        id: row.id,
        date: row.date,
        severity: row.severity,
        kit_target: row.kit_target,
        skill_or_check: row.skill_or_check,
        status: row.status,
        promoted: row.promoted,
        symptom: row.symptom,
        improvement_idea: row.improvement_idea,
      });
    }
  }

  if (opts.json) {
    process.stdout.write(
      `${JSON.stringify({ filesScanned: files.length, totalRows, unpromotedCount, errors, items }, null, 2)}\n`
    );
  } else {
    process.stdout.write(
      `memory-audit: scanned ${files.length} file(s), ${totalRows} row(s), ${unpromotedCount} unpromoted` +
        (opts.target ? ` (target=${opts.target})` : '') +
        '\n'
    );
    for (const item of items) {
      process.stdout.write(
        `  [${item.kit_target}] ${item.project}#${item.id} (${item.severity}, ${item.status}, promoted=${item.promoted}): ${item.skill_or_check} -> ${item.improvement_idea}\n`
      );
    }
    for (const err of errors) {
      process.stderr.write(`  [schema-error] ${err.file}:${err.line}: ${err.reason}\n`);
    }
  }

  process.exit(errors.length > 0 ? 1 : 0);
}

main();
