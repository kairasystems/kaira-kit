#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SUPPORTED_CLIENTS = Object.freeze({
  agents: '.agents/skills',
  claude: '.claude/skills',
  gemini: '.gemini/skills',
  github: '.github/skills',
});

const SHARED_REF_RX = /(?:\.\.\/){2}(references|scripts|agents)\/([A-Za-z0-9_./-]+)/g;

export class ExportCliError extends Error {
  constructor(message, exitCode = 2) {
    super(message);
    this.name = 'ExportCliError';
    this.exitCode = exitCode;
  }
}

function normalizeTextToLf(rawText) {
  const withoutBom = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  return withoutBom.replace(/\r\n/g, '\n');
}

function discoverSkills(sourceRoot) {
  const skillsRoot = path.join(sourceRoot, 'skills');
  if (!fs.existsSync(skillsRoot) || !fs.statSync(skillsRoot).isDirectory()) {
    throw new ExportCliError(`Skills directory not found at ${skillsRoot}`, 2);
  }
  return fs
    .readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsRoot, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
    .sort();
}

function assertContainedSource(sourceRoot, targetPath, label) {
  const rootStat = fs.lstatSync(sourceRoot);
  if (rootStat.isSymbolicLink()) {
    throw new ExportCliError(`Refusing symlinked source root: ${sourceRoot}`, 2);
  }
  const realSource = fs.realpathSync(sourceRoot);
  let lstat;
  try {
    lstat = fs.lstatSync(targetPath);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      throw new ExportCliError(`Source path not found: ${label}`, 2);
    }
    throw err;
  }
  if (lstat.isSymbolicLink()) {
    throw new ExportCliError(`Refusing symbolic link in source: ${label}`, 2);
  }
  const realTarget = fs.realpathSync(targetPath);
  const rel = path.relative(realSource, realTarget);
  if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new ExportCliError(`Source path escapes plugin root: ${label}`, 2);
  }
  return realTarget;
}

function assertNoSymlinkPath(baseDir, relPath) {
  if (fs.existsSync(baseDir) && fs.lstatSync(baseDir).isSymbolicLink()) {
    throw new ExportCliError(`Refusing symbolic link in destination root: ${baseDir}`, 2);
  }
  const parts = relPath.split(/[\\/]/).filter(Boolean);
  let cur = baseDir;
  for (const part of parts) {
    cur = path.join(cur, part);
    try {
      if (fs.lstatSync(cur).isSymbolicLink()) {
        throw new ExportCliError(`Refusing symbolic link in destination: ${cur}`, 2);
      }
    } catch (err) {
      if (err && err.code === 'ENOENT') break;
      throw err;
    }
  }
}

function lstatOrNull(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    throw err;
  }
}

function buildSkillBundle(sourceRoot, skillName) {
  const skillSrc = path.join(sourceRoot, 'skills', skillName, 'SKILL.md');
  const realSkill = assertContainedSource(sourceRoot, skillSrc, `skills/${skillName}/SKILL.md`);
  const raw = normalizeTextToLf(fs.readFileSync(realSkill, 'utf8'));

  const files = new Map();
  const rewritten = raw.replace(SHARED_REF_RX, (_m, bucket, relPath) => {
    const cleanRel = relPath.replace(/\\/g, '/');
    if (cleanRel.split('/').some((seg) => seg === '..' || seg === '.')) {
      throw new ExportCliError(`Refusing relative traversal in shared reference: ${bucket}/${cleanRel}`, 2);
    }
    const bucketRoot = path.resolve(sourceRoot, bucket);
    const assetSrc = path.join(bucketRoot, cleanRel);
    const realAsset = assertContainedSource(bucketRoot, assetSrc, `${bucket}/${cleanRel}`);
    const assetText = normalizeTextToLf(fs.readFileSync(realAsset, 'utf8'));
    files.set(`assets/${bucket}/${cleanRel}`, Buffer.from(assetText, 'utf8'));
    return `assets/${bucket}/${cleanRel}`;
  });
  files.set('SKILL.md', Buffer.from(rewritten, 'utf8'));
  return files;
}

function listFilesRecursive(dirAbs, prefix = '') {
  if (!fs.existsSync(dirAbs)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const abs = path.join(dirAbs, entry.name);
    if (entry.isSymbolicLink()) {
      throw new ExportCliError(`Unexpected symlink in exported skill directory: ${abs}`, 2);
    }
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(abs, rel));
    } else if (entry.isFile()) {
      results.push(rel);
    }
  }
  return results.sort();
}

/** Export kaira-kit skills into self-contained, symlink-free client directories. */
export function exportSkills({
  sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  targetRoot = process.cwd(),
  clients = Object.keys(SUPPORTED_CLIENTS),
  skills = null,
  clean = true,
  check = false,
} = {}) {
  for (const client of clients) {
    if (!SUPPORTED_CLIENTS[client]) {
      throw new ExportCliError(
        `Unsupported client "${client}". Expected one of: ${Object.keys(SUPPORTED_CLIENTS).join(', ')}.`,
        2,
      );
    }
  }
  const available = discoverSkills(sourceRoot);
  const selectedSkills = skills ? [...new Set(skills)] : available;
  for (const s of selectedSkills) {
    if (!available.includes(s)) {
      throw new ExportCliError(`Unknown skill "${s}". Available: ${available.join(', ')}.`, 2);
    }
  }

  const bundles = new Map();
  for (const skillName of selectedSkills) {
    bundles.set(skillName, buildSkillBundle(sourceRoot, skillName));
  }

  const drifted = [];
  let writtenFiles = 0;

  for (const client of clients) {
    const clientRel = SUPPORTED_CLIENTS[client];
    assertNoSymlinkPath(targetRoot, clientRel);
    const clientDir = path.join(targetRoot, clientRel);

    for (const skillName of selectedSkills) {
      const expectedFiles = bundles.get(skillName);
      assertNoSymlinkPath(targetRoot, path.join(clientRel, skillName));
      const skillDest = path.join(clientDir, skillName);
      const destStat = lstatOrNull(skillDest);
      if (destStat && destStat.isSymbolicLink()) {
        throw new ExportCliError(`Refusing symbolic link in destination: ${skillDest}`, 2);
      }

      if (check) {
        if (!destStat || !destStat.isDirectory()) {
          drifted.push(`${client}/${skillName}`);
          continue;
        }
        const actualList = listFilesRecursive(skillDest);
        const expectedList = [...expectedFiles.keys()].sort();
        if (actualList.length !== expectedList.length || actualList.some((f, i) => f !== expectedList[i])) {
          drifted.push(`${client}/${skillName}`);
          continue;
        }
        let mismatch = false;
        for (const [rel, buf] of expectedFiles.entries()) {
          assertNoSymlinkPath(skillDest, rel);
          const actualBuf = fs.readFileSync(path.join(skillDest, rel));
          if (!actualBuf.equals(buf)) {
            mismatch = true;
            break;
          }
        }
        if (mismatch) drifted.push(`${client}/${skillName}`);
        continue;
      }

      if (clean && destStat) {
        fs.rmSync(skillDest, { recursive: true, force: true });
      }
      for (const [rel, buf] of expectedFiles.entries()) {
        assertNoSymlinkPath(skillDest, rel);
        const destAbs = path.join(skillDest, rel);
        fs.mkdirSync(path.dirname(destAbs), { recursive: true });
        fs.writeFileSync(destAbs, buf);
        writtenFiles++;
      }
    }
  }

  return {
    clients,
    skills: selectedSkills,
    writtenFiles,
    inSync: drifted.length === 0,
    drifted,
  };
}

const HELP_TEXT = `Usage: node scripts/export-skills.mjs [options]

Options:
  --target <dir>          Destination repository root (default: cwd)
  --source <dir>          Plugin source root (default: kaira-kit root)
  --clients <csv>         Comma-separated clients: agents,claude,gemini,github
  --skills <csv>          Comma-separated skill names (default: all)
  --no-clean              Keep existing destination files instead of clean sync
  --check                 Verify exported bundles match plugin-root SSoT (exit 1 on drift)
  -h, --help              Show this help message
`;

/** CLI entrypoint for multi-client kaira-kit skill export. */
export function runExportCli(
  argv = process.argv.slice(2),
  { stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s) } = {},
) {
  try {
    const opts = { clean: true, check: false, help: false };
    const takeOpt = (flag, inline, idxRef) => {
      const val = inline !== undefined ? inline : argv[++idxRef.i];
      if (!val || (inline === undefined && val.startsWith('--'))) {
        throw new ExportCliError(`Missing value for ${flag}`, 2);
      }
      return val;
    };
    const parseCsv = (flag, val) => {
      const items = val.split(',').map((s) => s.trim()).filter(Boolean);
      if (items.length === 0) {
        throw new ExportCliError(`Flag ${flag} requires at least one non-empty item`, 2);
      }
      return items;
    };
    const idx = { i: 0 };
    for (; idx.i < argv.length; idx.i++) {
      const raw = argv[idx.i];
      if (raw === '-h' || raw === '--help') {
        opts.help = true;
        continue;
      }
      if (raw === '--check') {
        opts.check = true;
        continue;
      }
      if (raw === '--no-clean') {
        opts.clean = false;
        continue;
      }
      const eqIdx = raw.indexOf('=');
      const flag = eqIdx === -1 ? raw : raw.slice(0, eqIdx);
      const inline = eqIdx === -1 ? undefined : raw.slice(eqIdx + 1);
      if (flag === '--target') {
        opts.targetRoot = path.resolve(takeOpt('--target', inline, idx));
      } else if (flag === '--source') {
        opts.sourceRoot = path.resolve(takeOpt('--source', inline, idx));
      } else if (flag === '--clients') {
        opts.clients = parseCsv('--clients', takeOpt('--clients', inline, idx));
      } else if (flag === '--skills') {
        opts.skills = parseCsv('--skills', takeOpt('--skills', inline, idx));
      } else {
        throw new ExportCliError(`Unknown argument: ${raw}`, 2);
      }
    }
    if (opts.help) {
      stdout(HELP_TEXT);
      return 0;
    }
    const result = exportSkills(opts);
    if (opts.check) {
      if (!result.inSync) {
        stderr(`export-skills: drift detected in ${result.drifted.join(', ')}\n`);
        return 1;
      }
      stdout(`export-skills: ${result.skills.length} skill(s) in sync across ${result.clients.join(', ')}\n`);
      return 0;
    }
    stdout(
      `export-skills: exported ${result.skills.join(', ')} to ${result.clients.join(', ')} (${result.writtenFiles} files)\n`,
    );
    return 0;
  } catch (err) {
    const code = err instanceof ExportCliError ? err.exitCode : 2;
    stderr(`export-skills: ${err.message}\n`);
    return code;
  }
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    const self = fs.realpathSync(fileURLToPath(import.meta.url));
    const entry = fs.realpathSync(path.resolve(process.argv[1]));
    return process.platform === 'win32' ? self.toLowerCase() === entry.toLowerCase() : self === entry;
  } catch {
    return false;
  }
}
if (isMainModule()) {
  process.exitCode = runExportCli();
}
