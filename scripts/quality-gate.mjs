#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_INPUT_BYTES = 10 * 1024 * 1024;
const VALID_TOOLS = new Set(['auto', 'semgrep', 'axe', 'generic']);
const TOOL_SEVERITIES = {
  semgrep: new Set(['info', 'warning', 'error', 'low', 'medium', 'high', 'critical', 'inventory', 'experiment']),
  axe: new Set(['minor', 'moderate', 'serious', 'critical']),
  generic: new Set(['info', 'low', 'medium', 'high', 'warning', 'error', 'serious', 'critical', 'unknown']),
};

function usage() {
  return `Usage: node quality-gate.mjs [options]

Options:
  --input <path|->      Scanner JSON report file, or - for stdin (default: -)
  --tool <name>         auto | semgrep | axe | generic (default: auto)
  --min-scanned <n>     Minimum scanned items/paths required (default: 1)
  --max-findings <n>    Maximum allowed findings (default: 0)
  --severity <csv>      Optional comma-separated severity allowlist to count (e.g. error,high,critical)
  --json                Emit structured JSON (schemaVersion: 1)
  -h, --help            Show this help`;
}

function parseArgs(argv) {
  const opts = {
    input: '-',
    tool: 'auto',
    minScanned: 1,
    maxFindings: 0,
    severities: null,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--input' && argv[i + 1]) {
      const val = argv[++i];
      if (val !== '-' && val.startsWith('-')) return { error: `Invalid --input value: ${val}` };
      opts.input = val;
    } else if (a === '--tool' && argv[i + 1]) {
      const val = argv[++i];
      if (val.startsWith('-')) return { error: `Invalid --tool value: ${val}` };
      opts.tool = val.toLowerCase();
    } else if (a === '--min-scanned' && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (!Number.isInteger(n) || n < 0) return { error: '--min-scanned must be a non-negative integer' };
      opts.minScanned = n;
    } else if (a === '--max-findings' && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (!Number.isInteger(n) || n < 0) return { error: '--max-findings must be a non-negative integer' };
      opts.maxFindings = n;
    } else if (a === '--severity' && argv[i + 1]) {
      const rawSev = argv[++i];
      if (rawSev.startsWith('-')) return { error: `Invalid --severity value: ${rawSev}` };
      const set = new Set(rawSev.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
      if (set.size === 0) return { error: '--severity must include at least one non-empty severity name' };
      opts.severities = set;
    } else {
      return { error: `Unknown or incomplete argument: ${a}` };
    }
  }
  if (!VALID_TOOLS.has(opts.tool)) {
    return { error: `Invalid --tool "${opts.tool}". Allowed: ${[...VALID_TOOLS].join(', ')}` };
  }
  return opts;
}

function readInput(inputArg) {
  if (inputArg === '-') {
    const chunks = [];
    const buf = Buffer.allocUnsafe(64 * 1024);
    let total = 0;
    while (true) {
      const n = fs.readSync(0, buf, 0, buf.length, null);
      if (n === 0) break;
      total += n;
      if (total > MAX_INPUT_BYTES) {
        throw new Error(`stdin exceeds ${MAX_INPUT_BYTES} byte limit`);
      }
      chunks.push(Buffer.from(buf.subarray(0, n)));
    }
    return Buffer.concat(chunks, total).toString('utf8');
  }
  const resolved = path.resolve(inputArg);
  const stat = fs.lstatSync(resolved);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(`--input must be a regular non-symlink file: ${resolved}`);
  }
  if (stat.size > MAX_INPUT_BYTES) {
    throw new Error(`--input exceeds ${MAX_INPUT_BYTES} byte limit: ${resolved}`);
  }
  return fs.readFileSync(resolved, 'utf8');
}

function detectTool(data) {
  if (Array.isArray(data.results) && data.paths && typeof data.paths === 'object') return 'semgrep';
  if (Array.isArray(data.violations) && Array.isArray(data.passes)) return 'axe';
  if (Array.isArray(data.findings)) return 'generic';
  return null;
}

function isHttpUrl(val) {
  try {
    const u = new URL(val);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch (err) {
    if (err instanceof TypeError) return false;
    throw err;
  }
}

export function evaluateQualityGate(data, opts = {}) {
  const minScanned = opts.minScanned ?? 1;
  const maxFindings = opts.maxFindings ?? 0;
  const severities = opts.severities ?? null;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Scanner report must be a JSON object' };
  }
  const tool = !opts.tool || opts.tool === 'auto' ? detectTool(data) : opts.tool;
  if (!tool) {
    return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Could not detect scanner JSON format; pass --tool' };
  }

  let scanned = 0;
  let scannerErrors = 0;
  let incompleteCount = 0;
  let rawFindings = [];

  if (tool === 'semgrep') {
    if (data.errors !== undefined && data.errors !== null && !Array.isArray(data.errors)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Semgrep errors field must be an array' };
    }
    if (!Array.isArray(data.results)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Semgrep results field must be an array' };
    }
    if (!Array.isArray(data.paths?.scanned)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Semgrep paths.scanned must be an array' };
    }
    scannerErrors = Array.isArray(data.errors) ? data.errors.length : 0;
    scanned = data.paths.scanned.length;
    rawFindings = data.results.map((r) => ({
      severity: String(r?.extra?.severity ?? 'unknown').toLowerCase(),
      rule: String(r?.check_id ?? 'unknown'),
    }));
  } else if (tool === 'axe') {
    if (typeof data.url === 'string' && data.url.trim() && !isHttpUrl(data.url)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: `Invalid axe target URL scheme (expected http/https): ${data.url}` };
    }
    if (!Array.isArray(data.violations) || !Array.isArray(data.passes)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Axe report requires passes and violations arrays' };
    }
    const passes = data.passes.length;
    const violations = data.violations;
    const inapplicable = Array.isArray(data.inapplicable) ? data.inapplicable.length : 0;
    const incomplete = Array.isArray(data.incomplete) ? data.incomplete.length : 0;
    scanned = passes + violations.length + inapplicable + incomplete;
    incompleteCount = incomplete;
    rawFindings = violations.map((v) => ({
      severity: String(v?.impact ?? 'unknown').toLowerCase(),
      rule: String(v?.id ?? 'unknown'),
    }));
  } else {
    if (typeof data.scanned !== 'number' || !Number.isInteger(data.scanned) || data.scanned < 0) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Generic report scanned field must be a non-negative integer' };
    }
    if (data.errors !== undefined && data.errors !== null && !Array.isArray(data.errors)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Generic report errors field must be an array' };
    }
    if (!Array.isArray(data.findings)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Generic report findings field must be an array' };
    }
    scanned = data.scanned;
    scannerErrors = Array.isArray(data.errors) ? data.errors.length : 0;
    rawFindings = data.findings.map((f) => ({
      severity: String(f?.severity ?? 'unknown').toLowerCase(),
      rule: String(f?.rule ?? f?.id ?? 'unknown'),
    }));
  }

  if (scannerErrors > 0) {
    return {
      ok: false,
      errorKind: 'infra',
      exitCode: 2,
      tool,
      scanned,
      scannerErrors,
      incompleteCount,
      error: `Scanner reported ${scannerErrors} error(s); refusing to treat report as clean`,
    };
  }
  if (scanned < minScanned) {
    return {
      ok: false,
      errorKind: 'infra',
      exitCode: 2,
      tool,
      scanned,
      scannerErrors,
      incompleteCount,
      error: `Scanned count (${scanned}) is below required --min-scanned (${minScanned})`,
    };
  }

  if (severities) {
    const allowed = TOOL_SEVERITIES[tool];
    const unknown = [...severities].filter((s) => !allowed.has(s));
    if (unknown.length > 0) {
      return {
        ok: false,
        errorKind: 'infra',
        exitCode: 2,
        tool,
        error: `Unknown severity value(s) for ${tool}: ${unknown.join(', ')} (allowed: ${[...allowed].join(', ')})`,
      };
    }
  }

  const counted = severities ? rawFindings.filter((f) => severities.has(f.severity)) : rawFindings;
  const ok = counted.length <= maxFindings;
  return {
    ok,
    errorKind: ok ? null : 'finding',
    exitCode: ok ? 0 : 1,
    tool,
    scanned,
    scannerErrors,
    incompleteCount,
    findingCount: counted.length,
    totalFindings: rawFindings.length,
    maxFindings,
    findings: counted,
  };
}

export function runQualityGate(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  const jsonMode = argv.includes('--json');
  if (opts.help) {
    process.stdout.write(`${usage()}\n`);
    return 0;
  }
  const buildRerunArgv = () => {
    const argvOut = ['node', 'scripts/quality-gate.mjs', '--input', String(opts.input || '-')];
    if (opts.tool && opts.tool !== 'auto') argvOut.push('--tool', opts.tool);
    if (opts.minScanned !== 1) argvOut.push('--min-scanned', String(opts.minScanned));
    if (opts.maxFindings !== 0) argvOut.push('--max-findings', String(opts.maxFindings));
    if (opts.severities) argvOut.push('--severity', [...opts.severities].join(','));
    argvOut.push('--json');
    return argvOut;
  };
  const emit = (payload) => {
    const next = payload.ok
      ? []
      : [
          payload.errorKind === 'infra'
            ? {
                command: 'node scripts/quality-gate.mjs --help',
                argv: ['node', 'scripts/quality-gate.mjs', '--help'],
                why: 'Fix scanner input/errors before gating',
                agent: 'safe',
              }
            : {
                command: 'node scripts/quality-gate.mjs --json',
                argv: buildRerunArgv(),
                why: 'Re-run using argv[] after resolving findings',
                agent: 'safe',
              },
        ];
    if (jsonMode) {
      process.stdout.write(`${JSON.stringify({ schemaVersion: 1, next, ...payload }, null, 2)}\n`);
    } else if (payload.ok) {
      process.stdout.write(
        `quality-gate: ok (${payload.tool}, scanned=${payload.scanned}, findings=${payload.findingCount}/${payload.maxFindings}` +
          (payload.incompleteCount ? `, incomplete=${payload.incompleteCount}` : '') +
          ')\n'
      );
    } else {
      process.stderr.write(`quality-gate [${payload.errorKind}]: ${payload.error || `${payload.findingCount} finding(s) exceeded max ${payload.maxFindings}`}\n`);
    }
    return payload.exitCode;
  };

  if (opts.error) {
    return emit({ ok: false, errorKind: 'infra', exitCode: 2, error: opts.error });
  }
  let rawText;
  let data;
  try {
    rawText = readInput(opts.input);
    if (!rawText.trim()) throw new Error('Empty scanner report');
    data = JSON.parse(rawText);
  } catch (err) {
    return emit({ ok: false, errorKind: 'infra', exitCode: 2, error: err.message });
  }
  return emit(evaluateQualityGate(data, opts));
}

const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  const canonical = (p) => {
    try {
      return fs.realpathSync(p);
    } catch (err) {
      if (err && (err.code === 'ENOENT' || err.code === 'EINVAL')) return path.resolve(p);
      throw err;
    }
  };
  const entry = canonical(process.argv[1]);
  const self = canonical(fileURLToPath(import.meta.url));
  return process.platform === 'win32' ? entry.toLowerCase() === self.toLowerCase() : entry === self;
})();

if (isDirectRun) {
  process.exitCode = runQualityGate(process.argv.slice(2));
}
