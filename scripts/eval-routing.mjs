#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, '..');

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'before', 'by', 'for', 'from',
  'how', 'in', 'is', 'it', 'of', 'on', 'or', 'our', 'that', 'the', 'this',
  'to', 'use', 'using', 'when', 'where', 'with', 'we', 'me', 'my', 'your',
  'even', 'applies', 'whenever',
]);

function normalizeToken(tok) {
  if (tok.length <= 3) return tok;
  if (tok.endsWith('ies') && tok.length > 4) return `${tok.slice(0, -3)}y`;
  if (tok.endsWith('ing') && tok.length > 5) return tok.slice(0, -3);
  if (tok.endsWith('ed') && tok.length > 4) return tok.slice(0, -2);
  if (tok.endsWith('s') && !tok.endsWith('ss')) return tok.slice(0, -1);
  return tok;
}

export function tokenize(text) {
  const words = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, ' ')
    .split(/\s+/)
    .flatMap((w) => {
      const cleaned = w.replace(/^[._-]+|[._-]+$/g, '');
      if (!cleaned) return [];
      const parts = cleaned.split(/[-_/]/).filter(Boolean);
      return parts.length > 1 ? [cleaned, ...parts] : [cleaned];
    })
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w))
    .map(normalizeToken);
  return words;
}

export function loadAutoSkills(skillsDir) {
  const skills = [];
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const skillPath = path.join(skillsDir, entry.name, 'SKILL.md');
    if (!fs.existsSync(skillPath)) continue;
    const raw = fs.readFileSync(skillPath, 'utf8');
    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!fm) continue;
    if (/^disable-model-invocation:\s*true\s*$/mi.test(fm[1])) continue;
    const nameMatch = fm[1].match(/^name:\s*(.+)$/m);
    const descMatch = fm[1].match(/^description:\s*(.+)$/m);
    if (!nameMatch || !descMatch) continue;
    const name = nameMatch[1].trim().replace(/^["']|["']$/g, '');
    const description = descMatch[1].trim().replace(/^["']|["']$/g, '');
    skills.push({ name, description });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name));
  return skills;
}

function buildTfIdfIndex(skills) {
  const docs = skills.map((s) => {
    const tokens = tokenize(`${s.name} ${s.name} ${s.description}`);
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return { name: s.name, tf };
  });
  const df = new Map();
  for (const d of docs) {
    for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  }
  const n = docs.length;
  const idf = new Map();
  for (const [t, c] of df.entries()) {
    idf.set(t, Math.log((n + 1) / (c + 1)) + 1);
  }
  const vectors = docs.map((d) => {
    const vec = new Map();
    let normSq = 0;
    for (const [t, count] of d.tf.entries()) {
      const w = count * (idf.get(t) || 1);
      vec.set(t, w);
      normSq += w * w;
    }
    return { name: d.name, vec, norm: Math.sqrt(normSq) || 1 };
  });
  return { idf, vectors };
}

function cosine(vecA, normA, vecB, normB) {
  let dot = 0;
  for (const [t, wa] of vecA.entries()) {
    const wb = vecB.get(t);
    if (wb) dot += wa * wb;
  }
  return dot / ((normA || 1) * (normB || 1));
}

function vectorizePrompt(prompt, idf) {
  const tf = new Map();
  for (const t of tokenize(prompt)) tf.set(t, (tf.get(t) || 0) + 1);
  const vec = new Map();
  let normSq = 0;
  for (const [t, count] of tf.entries()) {
    const w = count * (idf.get(t) || 0);
    if (w === 0) continue;
    vec.set(t, w);
    normSq += w * w;
  }
  return { vec, norm: Math.sqrt(normSq) || 1 };
}

function isUnitNumber(val) {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 1;
}

export function evaluateRouting(skills, suite) {
  const { idf, vectors } = buildTfIdfIndex(skills);
  const skillNames = new Set(skills.map((s) => s.name));
  const minScore = suite.minScore === undefined ? 0.08 : suite.minScore;
  const maxCollision = suite.maxCollision === undefined ? 0.45 : suite.maxCollision;
  const minAccuracy = suite.minAccuracy === undefined ? 0.9 : suite.minAccuracy;
  if (!isUnitNumber(minScore) || !isUnitNumber(maxCollision) || !isUnitNumber(minAccuracy)) {
    throw new Error('Routing suite bounds (minScore, maxCollision, minAccuracy) must be finite numbers in [0, 1]');
  }
  for (const c of suite.cases) {
    if (!c || typeof c.id !== 'string' || !c.id.trim() || typeof c.prompt !== 'string' || !c.prompt.trim()) {
      throw new Error('Each routing case requires non-empty string id and prompt');
    }
    if (c.expected !== null && (typeof c.expected !== 'string' || !skillNames.has(c.expected))) {
      throw new Error(`Routing case "${c.id}" has unknown expected skill "${String(c.expected)}"`);
    }
  }

  const collisions = [];
  for (let i = 0; i < vectors.length; i++) {
    for (let j = i + 1; j < vectors.length; j++) {
      const sim = cosine(vectors[i].vec, vectors[i].norm, vectors[j].vec, vectors[j].norm);
      if (sim >= maxCollision) {
        collisions.push({
          a: vectors[i].name,
          b: vectors[j].name,
          similarity: Number(sim.toFixed(4)),
        });
      }
    }
  }

  const results = [];
  let correct = 0;
  for (const c of suite.cases) {
    const q = vectorizePrompt(c.prompt, idf);
    const ranked = vectors
      .map((v) => ({ name: v.name, rawScore: cosine(q.vec, q.norm, v.vec, v.norm) }))
      .sort((a, b) => b.rawScore - a.rawScore || a.name.localeCompare(b.name));
    const top = ranked[0] || { name: null, rawScore: 0 };
    const predicted = top.rawScore >= minScore ? top.name : null;
    const pass = predicted === c.expected;
    if (pass) correct++;
    results.push({ id: c.id, expected: c.expected, predicted, topScore: Number(top.rawScore.toFixed(4)), pass });
  }

  const total = suite.cases.length;
  const accuracy = total > 0 ? Number((correct / total).toFixed(4)) : 0;
  const ok = accuracy >= minAccuracy && collisions.length === 0;
  return {
    autoSkillCount: skills.length,
    totalCases: total,
    correct,
    accuracy,
    minAccuracy,
    minScore,
    maxCollision,
    collisions,
    failures: results.filter((r) => !r.pass),
    results,
    ok,
  };
}

function parseArgs(argv) {
  const opts = {
    skillsDir: path.join(PLUGIN_ROOT, 'skills'),
    suitePath: path.join(PLUGIN_ROOT, 'evals', 'routing.json'),
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--skills-dir' && argv[i + 1]) opts.skillsDir = path.resolve(argv[++i]);
    else if (arg === '--suite' && argv[i + 1]) opts.suitePath = path.resolve(argv[++i]);
    else return { error: `Unknown or incomplete argument: ${arg}` };
  }
  return opts;
}

function emitInfraError(msg, jsonMode) {
  if (jsonMode) {
    process.stdout.write(
      `${JSON.stringify({ schemaVersion: 1, ok: false, errorKind: 'infra', error: msg, next: [] }, null, 2)}\n`
    );
  } else {
    process.stderr.write(`eval-routing: ERROR: ${msg}\n`);
  }
  return 2;
}

export function runEvalRouting(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.help) {
    process.stdout.write(
      'Usage: node eval-routing.mjs [--skills-dir <dir>] [--suite <file>] [--json] [-h|--help]\n'
    );
    return 0;
  }
  if (opts.error) return emitInfraError(opts.error, argv.includes('--json'));

  let skills;
  let suite;
  try {
    skills = loadAutoSkills(opts.skillsDir);
    suite = JSON.parse(fs.readFileSync(opts.suitePath, 'utf8'));
  } catch (err) {
    return emitInfraError(err.message, opts.json);
  }
  if (skills.length === 0) return emitInfraError(`No auto-triggered skills found in ${opts.skillsDir}`, opts.json);
  if (!suite || !Array.isArray(suite.cases) || suite.cases.length === 0) {
    return emitInfraError(`Invalid routing suite: ${opts.suitePath}`, opts.json);
  }

  let report;
  try {
    report = evaluateRouting(skills, suite);
  } catch (err) {
    return emitInfraError(err.message, opts.json);
  }
  const next = report.ok
    ? []
    : [{ command: 'node scripts/eval-routing.mjs --json', why: 'Inspect misrouted prompts or colliding descriptions', agent: 'safe' }];

  if (opts.json) {
    process.stdout.write(
      `${JSON.stringify({ schemaVersion: 1, errorKind: report.ok ? null : 'finding', next, ...report }, null, 2)}\n`
    );
  } else {
    process.stdout.write(
      `eval-routing: ${report.correct}/${report.totalCases} (${(report.accuracy * 100).toFixed(1)}%, min ${(report.minAccuracy * 100).toFixed(1)}%), ${report.autoSkillCount} auto skills, ${report.collisions.length} collision(s)\n`
    );
    for (const col of report.collisions) {
      process.stderr.write(`  [collision] ${col.a} <-> ${col.b} (cosine=${col.similarity} >= ${report.maxCollision})\n`);
    }
    for (const f of report.failures) {
      process.stderr.write(`  [misroute] ${f.id}: expected=${f.expected} predicted=${f.predicted} score=${f.topScore}\n`);
    }
  }
  return report.ok ? 0 : 1;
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
  process.exitCode = runEvalRouting(process.argv.slice(2));
}
