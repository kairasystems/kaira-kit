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

const SHARED_REF_RX = /(?:\.\.\/){2}(references|scripts)\/([A-Za-z0-9_./-]+)/g;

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

function buildSkillBundle(sourceRoot, skillName) {
  const skillSrc = path.join(sourceRoot, 'skills', skillName, 'SKILL.md');
  const realSkill = assertContainedSource(sourceRoot, skillSrc, `skills/${skillName}/SKILL.md`);
  const raw = normalizeTextToLf(fs.readFileSync(realSkill, 'utf8'));

  const files = new Map();
  const rewritten = raw.replace(SHARED_REF_RX, (_m, bucket, relPath) => {
    const cleanRel = relPath.replace(/\\/g, '/');
    const assetSrc = path.join(sourceRoot, bucket, cleanRel);
    const realAsset = assertContainedSource(sourceRoot, assetSrc, `${bucket}/${cleanRel}`);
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
      const skillDest = path.join(clientDir, skillName);

      if (check) {
        if (!fs.existsSync(skillDest)) {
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
          const actualBuf = fs.readFileSync(path.join(skillDest, rel));
          if (!actualBuf.equals(buf)) {
            mismatch = true;
            break;
          }
        }
        if (mismatch) drifted.push(`${client}/${skillName}`);
        continue;
      }

      if (clean && fs.existsSync(skillDest)) {
        fs.rmSync(skillDest, { recursive: true, force: true });
      }
      for (const [rel, buf] of expectedFiles.entries()) {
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
    for (let i = 0; i < argv.length; i++) {
      const arg = argv[i];
      if (arg === '-h' || arg === '--help') {
        opts.help = true;
      } else if (arg === '--check') {
        opts.check = true;
      } else if (arg === '--no-clean') {
        opts.clean = false;
      } else if (arg === '--target' && argv[i + 1]) {
        opts.targetRoot = path.resolve(argv[++i]);
      } else if (arg === '--source' && argv[i + 1]) {
        opts.sourceRoot = path.resolve(argv[++i]);
      } else if (arg === '--clients' && argv[i + 1]) {
        opts.clients = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
      } else if (arg === '--skills' && argv[i + 1]) {
        opts.skills = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
      } else {
        throw new ExportCliError(`Unknown argument: ${arg}`, 2);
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

const isMain =
  process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  process.exitCode = runExportCli();
}
