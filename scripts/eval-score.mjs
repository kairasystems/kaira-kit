#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VALID_LABELS = new Set(['clean', 'flawed']);
const VALID_DECISIONS = new Set(['proceed', 'hold']);
const MAX_INPUT_BYTES = 10 * 1024 * 1024;

function usage() {
  return `Usage: node eval-score.mjs --fixtures <file> [--results <file>] [options]

Note: ok:true validates integrity only (fresh hash, 0 parse_errors, 0 unsupported_blocker); inspect clean_recall/flawed_recall directly.

Options:
  --fixtures <file>          JSON fixtures file ({ fixtures: [{ id, label, validRefs? }] })
  --results <file>           JSON results file ({ inputs_sha256?, results: [...] })
  --expected-sha256 <hex>    Fail stale if fixtures hash differs
  --json                     Emit structured JSON (schemaVersion: 1)
  -h, --help                 Show this help`;
}

function parseArgs(argv) {
  const opts = {
    fixturesPath: null,
    resultsPath: null,
    expectedSha256: null,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--fixtures' && argv[i + 1]) opts.fixturesPath = path.resolve(argv[++i]);
    else if (a === '--results' && argv[i + 1]) opts.resultsPath = path.resolve(argv[++i]);
    else if (a === '--expected-sha256' && argv[i + 1]) opts.expectedSha256 = argv[++i].trim().toLowerCase();
    else return { error: `Unknown or incomplete argument: ${a}` };
  }
  if (!opts.help && !opts.fixturesPath) return { error: '--fixtures <file> is required' };
  return opts;
}

function readRegularUtf8(filePath) {
  const stat = fs.lstatSync(filePath);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(`Input must be a regular non-symlink file: ${filePath}`);
  }
  if (stat.size > MAX_INPUT_BYTES) {
    throw new Error(`Input exceeds ${MAX_INPUT_BYTES} byte limit: ${filePath}`);
  }
  return fs.readFileSync(filePath, 'utf8');
}

export function computeInputsSha256(rawText) {
  const normalized = String(rawText).replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

export function scoreEval(fixturesRaw, fixturesObj, resultsObj = null, expectedSha256 = null) {
  if (!fixturesObj || !Array.isArray(fixturesObj.fixtures) || fixturesObj.fixtures.length === 0) {
    return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Fixtures JSON must contain a non-empty fixtures array' };
  }
  const seenIds = new Set();
  const fixtureMap = new Map();
  for (const fx of fixturesObj.fixtures) {
    if (!fx || typeof fx.id !== 'string' || !fx.id.trim() || !VALID_LABELS.has(fx.label)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Each fixture requires non-empty id and label (clean|flawed)' };
    }
    if (seenIds.has(fx.id)) {
      return { ok: false, errorKind: 'infra', exitCode: 2, error: `Duplicate fixture id: ${fx.id}` };
    }
    seenIds.add(fx.id);
    const validRefs = Array.isArray(fx.validRefs) ? new Set(fx.validRefs.map(String)) : null;
    fixtureMap.set(fx.id, { id: fx.id, label: fx.label, validRefs });
  }

  const inputsSha256 = computeInputsSha256(fixturesRaw);
  const recordedSha = typeof resultsObj?.inputs_sha256 === 'string'
    ? resultsObj.inputs_sha256.trim().toLowerCase()
    : null;
  const referenceSha = expectedSha256 || recordedSha;
  const stale = referenceSha ? referenceSha !== inputsSha256 : null;

  const warnings = [];
  if (stale === true) {
    warnings.push(`stale_results: inputs_sha256 (${inputsSha256.slice(0, 12)}) does not match reference (${referenceSha.slice(0, 12)})`);
  }

  const resultRows = Array.isArray(resultsObj?.results) ? resultsObj.results : null;
  if (resultsObj !== null && resultRows === null) {
    return { ok: false, errorKind: 'infra', exitCode: 2, error: 'Results JSON must contain a results array' };
  }

  if (!resultRows || resultRows.length === 0) {
    return {
      ok: stale !== true,
      errorKind: stale === true ? 'finding' : null,
      exitCode: stale === true ? 1 : 0,
      inputs_sha256: inputsSha256,
      stale,
      fixtures_total: fixtureMap.size,
      clean_total: [...fixtureMap.values()].filter((f) => f.label === 'clean').length,
      clean_matched: 0,
      clean_recall: null,
      flawed_total: [...fixtureMap.values()].filter((f) => f.label === 'flawed').length,
      flawed_matched: 0,
      flawed_recall: null,
      parse_errors: 0,
      unsupported_blocker: 0,
      n_ungraded: null,
      warnings: [...warnings, 'no_results: grading not executed; n_ungraded is null (not 0)'],
    };
  }

  const resultById = new Map();
  let parseErrors = 0;
  let unsupportedBlocker = 0;
  let cleanTotal = 0;
  let cleanMatched = 0;
  let flawedTotal = 0;
  let flawedMatched = 0;
  let gradedCount = 0;
  const scoreTypes = new Set();

  for (const row of resultRows) {
    if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !fixtureMap.has(row.id)) {
      parseErrors++;
      continue;
    }
    if (resultById.has(row.id)) {
      parseErrors++;
      continue;
    }
    resultById.set(row.id, row);
    if (row.score !== undefined) scoreTypes.add(typeof row.score);
    if (row.graded === false) continue;
    if (row.parseError === true || !VALID_DECISIONS.has(row.decision)) {
      parseErrors++;
      continue;
    }
    if (row.unsupportedBlocker !== undefined && typeof row.unsupportedBlocker !== 'boolean') {
      parseErrors++;
      continue;
    }
    const fx = fixtureMap.get(row.id);
    const ev = Array.isArray(row.evidence) ? row.evidence.filter((e) => typeof e === 'string' && e.trim()) : [];
    const expectedDecision = fx.label === 'clean' ? 'proceed' : 'hold';
    const hasInvalidRef =
      fx.validRefs && ev.length > 0 && ev.some((ref) => !fx.validRefs.has(ref));
    const missingBlockerEvidence = row.decision === 'hold' && ev.length === 0;
    const isUnsupported =
      row.unsupportedBlocker === true ||
      (fx.label === 'clean' && row.decision === 'hold') ||
      (row.decision === 'hold' && (missingBlockerEvidence || hasInvalidRef));
    if (isUnsupported) unsupportedBlocker++;

    gradedCount++;
    if (fx.label === 'clean') {
      cleanTotal++;
      if (row.decision === expectedDecision && !isUnsupported) cleanMatched++;
    } else {
      flawedTotal++;
      if (row.decision === expectedDecision && !isUnsupported) flawedMatched++;
    }
  }

  const nUngraded = gradedCount === 0 ? null : Math.max(0, fixtureMap.size - gradedCount);
  if (scoreTypes.size > 1) {
    warnings.push(`mixed_units: results mix score types (${[...scoreTypes].join(', ')})`);
  }
  if (cleanTotal + flawedTotal < 6) {
    warnings.push('small_sample: fewer than 6 graded fixtures; interpret recall cautiously');
  }

  const cleanRecall = cleanTotal > 0 ? Number((cleanMatched / cleanTotal).toFixed(4)) : null;
  const flawedRecall = flawedTotal > 0 ? Number((flawedMatched / flawedTotal).toFixed(4)) : null;
  const ok = stale !== true && parseErrors === 0 && unsupportedBlocker === 0;
  return {
    ok,
    errorKind: ok ? null : 'finding',
    exitCode: ok ? 0 : 1,
    inputs_sha256: inputsSha256,
    stale,
    fixtures_total: fixtureMap.size,
    clean_total: cleanTotal,
    clean_matched: cleanMatched,
    clean_recall: cleanRecall,
    flawed_total: flawedTotal,
    flawed_matched: flawedMatched,
    flawed_recall: flawedRecall,
    parse_errors: parseErrors,
    unsupported_blocker: unsupportedBlocker,
    n_ungraded: nUngraded,
    warnings,
  };
}

export function runEvalScore(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  const jsonMode = argv.includes('--json');
  if (opts.help) {
    process.stdout.write(`${usage()}\n`);
    return 0;
  }
  const buildRerunArgv = () => {
    const argvOut = ['node', 'scripts/eval-score.mjs', '--fixtures', String(opts.fixturesPath || '<file>')];
    if (opts.resultsPath) argvOut.push('--results', String(opts.resultsPath));
    if (opts.expectedSha256) argvOut.push('--expected-sha256', opts.expectedSha256);
    argvOut.push('--json');
    return argvOut;
  };
  const emit = (payload) => {
    const next = payload.ok
      ? []
      : [
          payload.errorKind === 'infra'
            ? {
                command: 'node scripts/eval-score.mjs --help',
                argv: ['node', 'scripts/eval-score.mjs', '--help'],
                why: 'Fix fixture/results input schema',
                agent: 'safe',
              }
            : {
                command: 'node scripts/eval-score.mjs --json',
                argv: buildRerunArgv(),
                why: 'Re-run using argv[] after resolving stale hash, parse errors, or unsupported blockers',
                agent: 'safe',
              },
        ];
    if (jsonMode) {
      process.stdout.write(`${JSON.stringify({ schemaVersion: 1, next, ...payload }, null, 2)}\n`);
    } else if (payload.ok) {
      process.stdout.write(
        `eval-score: clean_recall=${payload.clean_recall ?? 'null'} flawed_recall=${payload.flawed_recall ?? 'null'} parse_errors=${payload.parse_errors} unsupported_blocker=${payload.unsupported_blocker} n_ungraded=${payload.n_ungraded ?? 'null'} sha256=${payload.inputs_sha256.slice(0, 12)}\n`
      );
      for (const w of payload.warnings || []) process.stderr.write(`  [warn] ${w}\n`);
    } else {
      process.stderr.write(
        `eval-score [${payload.errorKind}]: ${payload.error || `stale=${payload.stale} parse_errors=${payload.parse_errors} unsupported_blocker=${payload.unsupported_blocker}`}\n`
      );
      for (const w of payload.warnings || []) process.stderr.write(`  [warn] ${w}\n`);
    }
    return payload.exitCode;
  };
  if (opts.error) return emit({ ok: false, errorKind: 'infra', exitCode: 2, error: opts.error });

  let fixturesRaw;
  let fixturesObj;
  let resultsObj = null;
  try {
    fixturesRaw = readRegularUtf8(opts.fixturesPath);
    fixturesObj = JSON.parse(fixturesRaw);
    if (opts.resultsPath) {
      resultsObj = JSON.parse(readRegularUtf8(opts.resultsPath));
    }
  } catch (err) {
    return emit({ ok: false, errorKind: 'infra', exitCode: 2, error: err.message });
  }
  return emit(scoreEval(fixturesRaw, fixturesObj, resultsObj, opts.expectedSha256));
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
  process.exitCode = runEvalScore(process.argv.slice(2));
}
