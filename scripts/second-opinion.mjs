#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PRESETS = {
  diff: { provider: 'codex', model: 'gpt-6.2-sol', effort: 'medium' },
  fast: { provider: 'codex', model: 'gpt-6.2-sol', effort: 'low' },
  deep: { provider: 'codex', model: 'gpt-6.3-astra', effort: 'high' },
  visual: { provider: 'codex', model: 'gpt-6.1-terra', effort: 'medium' },
  triage: { provider: 'codex', model: 'gpt-6-luna', effort: 'low' },
  'claude-fast': { provider: 'claude', model: 'claude-sonnet-5-5', effort: 'medium' },
  'claude-deep': { provider: 'claude', model: 'claude-sonnet-5-5', effort: 'high' },
  'claude-opus': { provider: 'claude', model: 'claude-opus-5-5', effort: 'medium' },
};

const CODEX_EFFORTS = new Set(['low', 'medium', 'high', 'xhigh', 'max', 'ultra']);
const CLAUDE_EFFORTS = new Set(['low', 'medium', 'high']);
const MODEL_ID_RX = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,127}$/;

const SAFE_ENV_EXACT = new Set([
  'PATH',
  'PATHEXT',
  'SYSTEMROOT',
  'COMSPEC',
  'WINDIR',
  'OS',
  'NUMBER_OF_PROCESSORS',
  'PROCESSOR_ARCHITECTURE',
  'PROGRAMFILES',
  'PROGRAMFILES(X86)',
  'PROGRAMDATA',
  'HOME',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'APPDATA',
  'LOCALAPPDATA',
  'TEMP',
  'TMP',
  'TMPDIR',
  'SHELL',
  'TERM',
  'COLORTERM',
  'NO_COLOR',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  'NODE_EXTRA_CA_CERTS',
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'ALL_PROXY',
]);
const SAFE_ENV_PREFIXES = [
  'LC_',
  'XDG_',
  'OPENAI_',
  'CODEX_',
  'ANTHROPIC_',
  'CLAUDE_',
  'GEMINI_',
  'AGY_',
  'GOOGLE_',
  'CHATGPT_',
];

function buildSafeSubprocessEnv() {
  const clean = {};
  for (const [key, val] of Object.entries(process.env)) {
    if (val === undefined) continue;
    const upper = key.toUpperCase();
    if (SAFE_ENV_EXACT.has(upper) || SAFE_ENV_PREFIXES.some((p) => upper.startsWith(p))) {
      clean[key] = val;
    }
  }
  return clean;
}

function isInsideDir(parentReal, childReal) {
  const rel = path.relative(parentReal, childReal);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function makeFence(text) {
  let maxRun = 0;
  let cur = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '`') {
      cur++;
      if (cur > maxRun) maxRun = cur;
    } else {
      cur = 0;
    }
  }
  return '`'.repeat(Math.max(3, maxRun + 1));
}

function sanitizeHeaderLabel(text) {
  return String(text).replace(/[\r\n\x00-\x1f\x7f]/g, ' ').trim();
}

function buildPreamble(allowTools) {
  const lines = [
    'ROLE: Read-only cross-family second-opinion reviewer.',
    'RULES:',
    '- Do NOT modify files or assume you should apply patches.',
  ];
  if (!allowTools) {
    lines.push('- All required context is provided inline below. Answer directly without running shell commands or inspecting external tools.');
  }
  lines.push(
    '- Assume the primary author may have blind spots; do NOT flatter or pad.',
    '- Report only concrete defects, missing edge cases, hidden coupling, contract violations, or simpler alternatives.',
    '- Cite exact file paths/lines when present. If there are no material issues, say "NO_MATERIAL_ISSUES" in one line.'
  );
  return lines.join('\n');
}

function usage() {
  return `Usage: node second-opinion.mjs [options]

Presets (--preset, default: diff):
  diff         Codex gpt-6.2-sol   @ medium  (everyday diff & code review, 500k ctx)
  fast         Codex gpt-6.2-sol   @ low     (rapid check, 500k ctx)
  deep         Codex gpt-6.3-astra @ high    (hard bugs & architecture critique)
  visual       Codex gpt-6.1-terra @ medium  (UI / screenshot QA with --image)
  triage       Codex gpt-6-luna    @ low     (cheapest bulk read-only check)
  claude-fast  Claude Sonnet 5.5   @ medium  (surgical 2nd-family check, 16 KiB cap)
  claude-deep  Claude Sonnet 5.5   @ high    (deep spec/arch critique, 16 KiB cap)
  claude-opus  Claude Opus 5.5     @ medium  (rare tie-breaker, 16 KiB cap)

Options:
  --preset <name>       Preset name (default: diff)
  --model <id>          Override model id
  --effort <level>      Override reasoning effort (low|medium|high|xhigh|max|ultra)
  --allow-ultra         Required to opt into --effort ultra (blocked by default)
  --allow-tools         Permit read-only workspace inspection in Codex (passes elevated sandbox on Windows)
  --prompt <text>       Review instructions / question
  --prompt-file <path>  Read review prompt from UTF-8 file
  --file <path>         Attach file contents into review payload (repeatable)
  --image <path>        Attach image file (Codex only, repeatable)
  --uncommitted         Extract & review uncommitted working-tree changes (incl. untracked files)
  --base <ref>          Extract & review git diff against <ref> (e.g. main)
  --commit <sha>        Extract & review git diff of a single commit
  --cwd <dir>           Working directory (default: current directory)
  --timeout <sec>       Timeout in seconds (default: 180 codex, 90 claude)
  --max-bytes <n>       Payload byte limit (default: 16384 claude, 262144 codex)
  --out <path>          Also save final review text to <path>
  --dry-run             Print resolved command JSON without calling any model
  -h, --help            Show this help`;
}

function fail(msg, code = 2) {
  process.stderr.write(`[second-opinion] ERROR: ${msg}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const opts = {
    preset: 'diff',
    model: null,
    effort: null,
    allowUltra: false,
    allowTools: false,
    prompt: null,
    promptFile: null,
    files: [],
    images: [],
    uncommitted: false,
    base: null,
    commit: null,
    cwd: process.cwd(),
    timeout: null,
    maxBytes: null,
    out: null,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) fail(`Missing value for ${arg}`);
      return argv[++i];
    };
    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '--preset':
        opts.preset = next();
        break;
      case '--model':
        opts.model = next();
        break;
      case '--effort':
        opts.effort = next().toLowerCase();
        break;
      case '--allow-ultra':
        opts.allowUltra = true;
        break;
      case '--allow-tools':
        opts.allowTools = true;
        break;
      case '--prompt':
        opts.prompt = next();
        break;
      case '--prompt-file':
        opts.promptFile = next();
        break;
      case '--file':
        opts.files.push(next());
        break;
      case '--image':
        opts.images.push(next());
        break;
      case '--uncommitted':
        opts.uncommitted = true;
        break;
      case '--base':
        opts.base = next();
        break;
      case '--commit':
        opts.commit = next();
        break;
      case '--cwd':
        opts.cwd = path.resolve(next());
        break;
      case '--timeout': {
        const n = Number(next());
        if (!Number.isFinite(n) || n <= 0) fail('--timeout must be a positive number of seconds');
        opts.timeout = Math.floor(n);
        break;
      }
      case '--max-bytes': {
        const n = Number(next());
        if (!Number.isFinite(n) || n <= 0) fail('--max-bytes must be a positive integer');
        opts.maxBytes = Math.floor(n);
        break;
      }
      case '--out':
        opts.out = next();
        break;
      case '--dry-run':
        opts.dryRun = true;
        break;
      default:
        fail(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

function resolveClaudeModelId(baseModel, effort) {
  const cleaned = baseModel.replace(/-(low|medium|high)$/, '');
  return `${cleaned}-${effort}`;
}

function isLikelyText(buf) {
  const limit = Math.min(buf.length, 4096);
  for (let i = 0; i < limit; i++) {
    if (buf[i] === 0) return false;
  }
  return true;
}

function readRegularFileBounded(filePath, maxFileBytes, label) {
  let lstat;
  try {
    lstat = fs.lstatSync(filePath);
  } catch {
    fail(`${label} not found: ${filePath}`);
  }
  if (lstat.isSymbolicLink() || !lstat.isFile()) {
    fail(`${label} must be a regular non-symlink file: ${filePath}`);
  }
  if (lstat.size > maxFileBytes) {
    fail(`${label} (${lstat.size} bytes) exceeds pre-read limit (${maxFileBytes} bytes): ${filePath}`);
  }
  return fs.readFileSync(filePath, 'utf8');
}

function extractGitDiff(opts, maxBytes) {
  const runGit = (args) => {
    try {
      return execFileSync('git', args, {
        cwd: opts.cwd,
        encoding: 'utf8',
        maxBuffer: 10 * 1024 * 1024,
      });
    } catch (err) {
      fail(`git ${args.join(' ')} failed: ${err.stderr || err.message}`);
    }
  };

  let cwdReal;
  try {
    cwdReal = fs.realpathSync(opts.cwd);
  } catch {
    cwdReal = path.resolve(opts.cwd);
  }

  const maxUntrackedRead = Math.max(maxBytes, 1024 * 1024);

  const collectUntracked = () => {
    const raw = runGit(['ls-files', '-z', '--others', '--exclude-standard']);
    const files = raw.split('\0').filter(Boolean);
    const sections = [];
    for (const rel of files) {
      const full = path.resolve(opts.cwd, rel);
      let lstat;
      try {
        lstat = fs.lstatSync(full);
      } catch {
        continue;
      }
      if (lstat.isSymbolicLink() || !lstat.isFile()) continue;
      let real;
      try {
        real = fs.realpathSync(full);
      } catch {
        continue;
      }
      if (!isInsideDir(cwdReal, real)) continue;
      if (lstat.size > maxUntrackedRead) {
        sections.push(`--- /dev/null\n+++ b/${rel}\n(oversized untracked file omitted, ${lstat.size} bytes)`);
        continue;
      }
      const buf = fs.readFileSync(real);
      if (!isLikelyText(buf)) {
        sections.push(`--- /dev/null\n+++ b/${rel}\n(binary untracked file omitted, ${buf.length} bytes)`);
        continue;
      }
      const lines = buf.toString('utf8').split(/\r?\n/).map((l) => `+${l}`).join('\n');
      sections.push(`--- /dev/null\n+++ b/${rel}\n${lines}`);
    }
    return sections.join('\n');
  };

  const GIT_DIFF_SAFE = [
    '-c',
    'core.quotePath=false',
    '-c',
    'diff.mnemonicPrefix=false',
    '-c',
    'diff.noprefix=false',
    '-c',
    'core.fsmonitor=false',
  ];

  if (opts.commit) {
    return runGit([...GIT_DIFF_SAFE, 'show', '--no-ext-diff', '--no-textconv', '--patch', '--stat', opts.commit, '--']);
  }
  if (opts.base) {
    const mergeBase = runGit(['merge-base', opts.base, 'HEAD']).trim();
    const trackedDiff = runGit([...GIT_DIFF_SAFE, 'diff', '--no-ext-diff', '--no-textconv', mergeBase, '--']);
    const untracked = collectUntracked();
    return [trackedDiff, untracked].filter(Boolean).join('\n');
  }
  if (opts.uncommitted) {
    const staged = runGit([...GIT_DIFF_SAFE, 'diff', '--no-ext-diff', '--no-textconv', '--cached']);
    const unstaged = runGit([...GIT_DIFF_SAFE, 'diff', '--no-ext-diff', '--no-textconv']);
    const untracked = collectUntracked();
    return [staged, unstaged, untracked].filter(Boolean).join('\n');
  }
  return '';
}

function buildPayload(opts, customPrompt, diffText, maxFileBytes) {
  const parts = [buildPreamble(opts.allowTools)];

  if (customPrompt) {
    parts.push(`\n## Instructions\n${customPrompt.trim()}`);
  } else if (diffText) {
    parts.push('\n## Instructions\nReview the attached diff for bugs, edge cases, contract breaks, security issues, and unnecessary complexity.');
  }

  for (const filePath of opts.files) {
    const resolved = path.resolve(opts.cwd, filePath);
    const content = readRegularFileBounded(resolved, maxFileBytes, 'Attached --file');
    const rel = sanitizeHeaderLabel(path.relative(opts.cwd, resolved) || path.basename(resolved));
    const fence = makeFence(content);
    parts.push(`\n## File: ${rel}\n${fence}\n${content}\n${fence}`);
  }

  if (diffText) {
    const fence = makeFence(diffText);
    parts.push(`\n## Git Diff\n${fence}diff\n${diffText}\n${fence}`);
  }

  return parts.join('\n');
}

function assertNoSymlinkAncestors(targetPath) {
  const resolved = path.resolve(targetPath);
  const parsed = path.parse(resolved);
  const rel = resolved.slice(parsed.root.length);
  const segments = rel.split(path.sep).filter(Boolean);
  let cur = parsed.root;
  for (const seg of segments) {
    cur = path.join(cur, seg);
    try {
      if (fs.lstatSync(cur).isSymbolicLink()) {
        fail(`Refusing to write --out through symlink: ${cur}`);
      }
    } catch (err) {
      if (err && err.code === 'ENOENT') break;
      throw err;
    }
  }
}
function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(`${usage()}\n`);
    process.exit(0);
  }

  if (!Object.hasOwn(PRESETS, opts.preset)) {
    fail(`Unknown preset "${opts.preset}". Valid presets: ${Object.keys(PRESETS).join(', ')}`);
  }
  const presetCfg = PRESETS[opts.preset];

  if (opts.model && !MODEL_ID_RX.test(opts.model)) {
    fail(`Invalid --model identifier "${opts.model}".`);
  }
  if (opts.commit && opts.commit.startsWith('-')) {
    fail(`Invalid --commit ref "${opts.commit}".`);
  }
  if (opts.base && opts.base.startsWith('-')) {
    fail(`Invalid --base ref "${opts.base}".`);
  }

  const provider = presetCfg.provider;
  const model = opts.model || presetCfg.model;
  const effort = opts.effort || presetCfg.effort;

  const gitModes = [opts.uncommitted, Boolean(opts.base), Boolean(opts.commit)].filter(Boolean).length;
  if (gitModes > 1) {
    fail('Use at most one of --uncommitted, --base, or --commit.');
  }

  if (effort === 'ultra' && !opts.allowUltra) {
    fail(
      'Effort "ultra" is blocked by default because it triggers automatic task delegation and burns quota alongside Antigravity. Use "medium" or "high", or pass --allow-ultra explicitly.'
    );
  }
  if (provider === 'codex' && !CODEX_EFFORTS.has(effort)) {
    fail(`Invalid Codex effort "${effort}". Allowed: ${[...CODEX_EFFORTS].join(', ')}`);
  }
  if (provider === 'claude' && !CLAUDE_EFFORTS.has(effort)) {
    fail(`Invalid Claude effort "${effort}". Allowed: ${[...CLAUDE_EFFORTS].join(', ')}`);
  }
  if (provider === 'claude' && opts.images.length > 0) {
    fail('--image attachments are supported on Codex presets (use --preset visual with gpt-6.1-terra).');
  }

  const AGY_READ_ONLY_SETTINGS = JSON.stringify({
    permissions: { deny: ['write_file(*)', 'edit_file(*)', 'command(*)'] },
  });

  const buildPreflightInventory = (inputOpts, limitBytes) => {
    const entries = [];
    const checkOne = (flag, kind, rawPath, enforceMaxBytes) => {
      const resolved = path.resolve(inputOpts.cwd, rawPath);
      let lstat;
      try {
        lstat = fs.lstatSync(resolved);
      } catch {
        fail(`Preflight failed: ${flag} not found: ${resolved}`);
      }
      if (lstat.isSymbolicLink() || !lstat.isFile()) {
        fail(`Preflight failed: ${flag} must be a regular non-symlink file: ${resolved}`);
      }
      try {
        fs.accessSync(resolved, fs.constants.R_OK);
      } catch {
        fail(`Preflight failed: ${flag} is not readable: ${resolved}`);
      }
      if (enforceMaxBytes && lstat.size > limitBytes) {
        fail(`Preflight failed: ${flag} exceeds input cap (${lstat.size} > ${limitBytes} bytes): ${resolved}`);
      }
      entries.push({ kind, flag, path: resolved, bytes: lstat.size, status: 'ok' });
    };
    if (inputOpts.promptFile) checkOne('--prompt-file', 'text', inputOpts.promptFile, true);
    for (const filePath of inputOpts.files) checkOne('--file', 'text', filePath, true);
    for (const imgPath of inputOpts.images) checkOne('--image', 'image', imgPath, false);
    return entries;
  };

  const timeoutSec = opts.timeout ?? (provider === 'claude' ? 90 : 180);
  const maxBytes = opts.maxBytes ?? (provider === 'claude' ? 16384 : 262144);
  const maxInputFileBytes = Math.max(maxBytes * 2, 1024 * 1024);

  const preflight = buildPreflightInventory(opts, maxInputFileBytes);

  let customPrompt = opts.prompt || '';
  if (opts.promptFile) {
    const resolvedPromptFile = path.resolve(opts.cwd, opts.promptFile);
    const fileText = readRegularFileBounded(resolvedPromptFile, maxInputFileBytes, '--prompt-file');
    customPrompt = customPrompt ? `${customPrompt}\n\n${fileText}` : fileText;
  }

  const hasGitReviewMode = gitModes === 1;
  if (!customPrompt && !hasGitReviewMode && opts.files.length === 0 && opts.images.length === 0) {
    fail('Nothing to review. Provide --prompt, --prompt-file, --file, --image, or one of --uncommitted / --base / --commit.');
  }

  const diffText = hasGitReviewMode ? extractGitDiff(opts, maxBytes) : '';
  if (hasGitReviewMode && !diffText.trim() && !customPrompt && opts.files.length === 0) {
    fail('Selected git diff is empty.');
  }

  const payload = buildPayload(opts, customPrompt, diffText, maxInputFileBytes);
  const payloadBytes = Buffer.byteLength(payload, 'utf8');
  if (payloadBytes > maxBytes) {
    const hint =
      provider === 'claude'
        ? 'Narrow the diff/file to protect Claude quota, switch to --preset diff (Codex gpt-6.2-sol, 500k ctx), or pass --max-bytes explicitly.'
        : 'Narrow the input or pass --max-bytes explicitly.';
    fail(`Payload (${payloadBytes} bytes) exceeds ${provider} limit (${maxBytes} bytes). ${hint}`);
  }

  let resolvedModel = model;
  if (provider === 'claude') {
    resolvedModel = resolveClaudeModelId(model, effort);
  }

  const inferModelFamily = (id) => {
    if (/^(gpt-|o[134](?:-|$)|codex)/i.test(id)) return 'openai';
    if (/^claude-/i.test(id)) return 'anthropic';
    if (/^gemini-/i.test(id)) return 'google';
    return 'unknown';
  };
  const modelFamily = inferModelFamily(resolvedModel);
  if (modelFamily === 'google') {
    fail('Same-family substitution blocked: cross-family review must not run on a Gemini model.');
  }
  if ((provider === 'codex' && modelFamily === 'anthropic') || (provider === 'claude' && modelFamily === 'openai')) {
    fail(`Provider/model family mismatch: provider "${provider}" cannot run "${resolvedModel}" (${modelFamily}).`);
  }

  const buildCommandArgs = (tmpOutFile) => {
    if (provider === 'codex') {
      const a = [
        'exec',
        '--ignore-user-config',
        '--ephemeral',
        '--skip-git-repo-check',
        '-s',
        'read-only',
        '-m',
        model,
        '-c',
        `model_reasoning_effort="${effort}"`,
        '-C',
        opts.cwd,
        '-o',
        tmpOutFile,
      ];
      if (opts.allowTools && process.platform === 'win32') {
        a.push('-c', 'windows.sandbox="elevated"');
      }
      for (const imgPath of opts.images) {
        a.push('-i', path.resolve(opts.cwd, imgPath));
      }
      a.push('-');
      return { command: 'codex', args: a };
    }
    return {
      command: 'agy',
      args: [
        '--model',
        resolvedModel,
        '--sandbox',
        '--disable-slash-commands',
        '--settings',
        AGY_READ_ONLY_SETTINGS,
        '--print-timeout',
        `${timeoutSec}s`,
        '-p',
        payload,
      ],
    };
  };

  if (opts.dryRun) {
    const { command, args } = buildCommandArgs('<tmpOutFile>');
    const plan = {
      provider,
      preset: opts.preset,
      model: resolvedModel,
      modelFamily,
      effort,
      mode: `${provider}-inline-read-only`,
      allowTools: opts.allowTools,
      command,
      args: provider === 'claude' ? [...args.slice(0, -1), `<payload:${payloadBytes}B>`] : args,
      cwd: opts.cwd,
      timeoutSec,
      maxBytes,
      payloadBytes,
      preflight,
    };
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
    process.exit(0);
  }

  let tmpOutDir = null;
  let tmpOutFile = null;
  const cleanupTmp = () => {
    if (!tmpOutDir) return;
    const dir = tmpOutDir;
    tmpOutDir = null;
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    } catch (err) {
      if (!err || (err.code !== 'EBUSY' && err.code !== 'EPERM' && err.code !== 'ENOENT')) {
        throw err;
      }
    }
  };

  if (provider === 'codex') {
    tmpOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaira-so-'));
    if (process.platform !== 'win32') {
      fs.chmodSync(tmpOutDir, 0o700);
    }
    tmpOutFile = path.join(tmpOutDir, 'out.txt');
  }

  const { command, args } = buildCommandArgs(tmpOutFile);

  process.stderr.write(
    `[second-opinion] provider=${provider} preset=${opts.preset} model=${resolvedModel} family=${modelFamily} effort=${effort} bytes=${payloadBytes}\n`
  );

  try {
    const spawnOpts = {
      cwd: opts.cwd,
      env: buildSafeSubprocessEnv(),
      encoding: 'utf8',
      timeout: timeoutSec * 1000,
      maxBuffer: 10 * 1024 * 1024,
      stdio: provider === 'claude' ? ['ignore', 'pipe', 'pipe'] : ['pipe', 'pipe', 'pipe'],
    };
    if (provider === 'codex') {
      spawnOpts.input = payload;
    }

    const res = spawnSync(command, args, spawnOpts);

    if (res.error) {
      cleanupTmp();
      if (res.error.code === 'ENOENT') {
        fail(`Executable "${command}" not found on PATH.`);
      }
      fail(`Failed running "${command}": ${res.error.message}`);
    }

    if (res.status !== 0) {
      cleanupTmp();
      const detail = (res.stderr || res.stdout || '').trim();
      fail(`"${command}" exited with status ${res.status}${detail ? `:\n${detail}` : ''}`, res.status || 1);
    }

    let finalText = '';
    if (provider === 'codex' && tmpOutFile && fs.existsSync(tmpOutFile)) {
      const lstat = fs.lstatSync(tmpOutFile);
      if (!lstat.isSymbolicLink() && lstat.isFile()) {
        finalText = fs.readFileSync(tmpOutFile, 'utf8').trim();
      }
    }
    if (!finalText) {
      finalText = (res.stdout || '').trim();
    }

    if (opts.out) {
      const outPath = path.resolve(process.cwd(), opts.out);
      assertNoSymlinkAncestors(outPath);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, `${finalText}\n`, 'utf8');
    }

    process.stdout.write(`${finalText}\n`);
  } finally {
    cleanupTmp();
  }
}

main();
