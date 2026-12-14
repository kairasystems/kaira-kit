#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const MAX_STDIN_BYTES = 256 * 1024;
const MAX_TRACKED_CONVERSATIONS = 50;

function parsePositiveInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const n = Number.parseInt(String(raw), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function isInsideDir(parentReal, childReal) {
  const rel = path.relative(parentReal, childReal);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function readBoundedStdin() {
  const chunks = [];
  let total = 0;
  const buf = Buffer.alloc(4096);
  for (;;) {
    let bytesRead = 0;
    try {
      bytesRead = fs.readSync(0, buf, 0, buf.length, null);
    } catch {
      break;
    }
    if (bytesRead <= 0) break;
    total += bytesRead;
    if (total > MAX_STDIN_BYTES) return null;
    chunks.push(Buffer.from(buf.subarray(0, bytesRead)));
  }
  return Buffer.concat(chunks).toString('utf8');
}

function resolveStateFile(artifactDirectoryPath) {
  let artifactReal;
  try {
    artifactReal = fs.realpathSync(artifactDirectoryPath);
  } catch {
    return null;
  }

  const scratchDir = path.join(artifactReal, 'scratch');
  try {
    if (fs.existsSync(scratchDir)) {
      const st = fs.lstatSync(scratchDir);
      if (st.isSymbolicLink() || !st.isDirectory()) return null;
      const scratchReal = fs.realpathSync(scratchDir);
      if (!isInsideDir(artifactReal, scratchReal)) return null;
    } else {
      fs.mkdirSync(scratchDir, { recursive: true });
    }
  } catch {
    return null;
  }

  const stateFile = path.join(scratchDir, '.kaira-context-nudge.json');
  try {
    if (fs.existsSync(stateFile) && fs.lstatSync(stateFile).isSymbolicLink()) {
      return null;
    }
  } catch {
    return null;
  }
  return stateFile;
}

function loadState(stateFile) {
  try {
    const raw = fs.readFileSync(stateFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.conversations && typeof parsed.conversations === 'object') {
      return parsed;
    }
    return { conversations: {} };
  } catch {
    return { conversations: {} };
  }
}

function saveState(stateFile, state) {
  const entries = Object.entries(state.conversations);
  if (entries.length > MAX_TRACKED_CONVERSATIONS) {
    entries.sort((a, b) => (b[1]?.updatedAt ?? 0) - (a[1]?.updatedAt ?? 0));
    state.conversations = Object.fromEntries(entries.slice(0, MAX_TRACKED_CONVERSATIONS));
  }
  try {
    fs.writeFileSync(stateFile, JSON.stringify(state), 'utf8');
  } catch {
    return false;
  }
  return true;
}

function main() {
  const raw = readBoundedStdin();
  if (!raw) return {};

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return {};
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    payload.invocationNum !== 0 ||
    typeof payload.transcriptPath !== 'string' ||
    typeof payload.artifactDirectoryPath !== 'string' ||
    typeof payload.conversationId !== 'string' ||
    payload.conversationId.length === 0
  ) {
    return {};
  }

  let sizeBytes;
  try {
    sizeBytes = fs.statSync(payload.transcriptPath).size;
  } catch {
    return {};
  }

  const warnKb = parsePositiveInt(process.env.KAIRA_COMPACT_WARN_KB, 200);
  const highKb = Math.max(warnKb + 1, parsePositiveInt(process.env.KAIRA_COMPACT_HIGH_KB, 350));
  const warnBytes = warnKb * 1024;
  const highBytes = highKb * 1024;

  const bucket = sizeBytes >= highBytes ? 2 : sizeBytes >= warnBytes ? 1 : 0;

  const stateFile = resolveStateFile(payload.artifactDirectoryPath);
  if (!stateFile) return {};

  const state = loadState(stateFile);
  const convId = payload.conversationId;
  const prevBucket = Number(state.conversations[convId]?.lastBucket ?? 0);

  if (bucket === 0) {
    if (prevBucket > 0) {
      state.conversations[convId] = { lastBucket: 0, updatedAt: Date.now() };
      saveState(stateFile, state);
    }
    return {};
  }

  if (bucket <= prevBucket) {
    return {};
  }

  state.conversations[convId] = { lastBucket: bucket, updatedAt: Date.now() };
  saveState(stateFile, state);

  const kb = Math.round(sizeBytes / 1024);
  const userMarkdown =
    bucket === 1
      ? `**Kaira Context Nudge (~${kb} KB):** Session transcript is getting heavy. At the next green checkpoint, run \`/compact\` with the 6-slot retention template (\`references/compaction-protocol.md\`) to keep reasoning sharp.`
      : `**Kaira Context Nudge (~${kb} KB):** High context load — risk of auto-compact drift. Externalize state to git/files and run \`/compact\` at the next green checkpoint (or open a fresh chat if already compacted 2-3x).`;

  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: '',
          metadata: {
            user_markdown: userMarkdown,
          },
        },
      },
    ],
    terminationBehavior: '',
  };
}

let output = {};
try {
  output = main();
} catch {
  output = {};
}
process.stdout.write(`${JSON.stringify(output)}\n`);
