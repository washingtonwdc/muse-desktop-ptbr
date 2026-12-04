'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile, spawn } = require('child_process');

const MAX_OUTPUT_CHARS = 12000;
const MAX_READ_BYTES = 128 * 1024;
const DEFAULT_TIMEOUT_MS = 30000;
const MAX_TIMEOUT_MS = 120000;
const MAX_LOG_ENTRIES = 50;

const DESTRUCTIVE_PATTERNS = [
  /\bformat(?:\.com)?\s+[a-z]:/i,
  /\bdiskpart\b/i,
  /\bbcdedit\b/i,
  /\bcipher\s+\/w/i,
  /\breg\s+delete\s+hklm\b/i,
  /\bshutdown\s+[/-][srpf]/i,
  /\bremove-item\b[^\n]*-recurse[^\n]*\b([a-z]:\\?\s*$|\\windows|\\system32|\/\*)/i,
  /\brm\s+-[a-z]*r[a-z]*f[a-z]*\s+(\/|\*|c:\\)/i,
  /\bdel\s+\/[a-z]*s[a-z]*\s+[a-z]:\\(\s|$)/i,
  /\brd\s+\/s\s+\/q\s+[a-z]:\\(\s|$)/i,
];

const executionLog = [];

function defaultLocalAgentConfig() {
  return {
    enabled: false,
    autoExecute: false,
    maxAutoSteps: 10,
    workingDir: '',
    allowShell: true,
    allowFileWrite: true,
  };
}

function sanitizeLocalAgentConfig(raw) {
  const base = defaultLocalAgentConfig();
  if (!raw || typeof raw !== 'object') return base;
  const maxSteps = Number(raw.maxAutoSteps);
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : base.enabled,
    autoExecute: typeof raw.autoExecute === 'boolean' ? raw.autoExecute : base.autoExecute,
    maxAutoSteps: Number.isFinite(maxSteps) ? Math.max(1, Math.min(30, Math.round(maxSteps))) : base.maxAutoSteps,
    workingDir: typeof raw.workingDir === 'string' ? raw.workingDir.trim().slice(0, 500) : '',
    allowShell: typeof raw.allowShell === 'boolean' ? raw.allowShell : base.allowShell,
    allowFileWrite: typeof raw.allowFileWrite === 'boolean' ? raw.allowFileWrite : base.allowFileWrite,
  };
}

function isDestructiveCommand(cmd) {
  const s = String(cmd || '');
  return DESTRUCTIVE_PATTERNS.some((re) => re.test(s));
}

function truncateText(str, maxLen = MAX_OUTPUT_CHARS) {
  const s = String(str || '');
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen) + `\n...[truncated ${s.length - maxLen} chars]`;
}

function resolveWorkDir(cfg, requestedCwd) {
  const candidates = [requestedCwd, cfg && cfg.workingDir, os.homedir()];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      const resolved = path.resolve(c.trim());
      try {
        if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
          return resolved;
        }
      } catch {}
    }
  }
  return os.homedir();
}

function resolveTargetPath(cfg, inputPath) {
  if (typeof inputPath !== 'string' || !inputPath.trim()) {
    throw new Error('Missing path');
  }
  const trimmed = inputPath.trim();
  if (path.isAbsolute(trimmed)) return path.normalize(trimmed);
  return path.resolve(resolveWorkDir(cfg), trimmed);
}

function recordLog(entry) {
  executionLog.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (executionLog.length > MAX_LOG_ENTRIES) {
    executionLog.length = MAX_LOG_ENTRIES;
  }
}

function getExecutionLog() {
  return [...executionLog];
}

function clearExecutionLog() {
  executionLog.length = 0;
}

function runPowerShell(command, cwd, timeoutMs) {
  const isWin = process.platform === 'win32';
  const bin = isWin ? 'powershell.exe' : 'sh';
  const args = isWin
    ? ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command]
    : ['-lc', command];
  return runScriptProcess(bin, args, cwd, timeoutMs);
}

function runScriptProcess(bin, args, cwd, timeoutMs) {
  return new Promise((resolve) => {
    const start = Date.now();
    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve({ ...result, durationMs: Date.now() - start });
    };

    let child;
    try {
      child = spawn(bin, args, {
        cwd,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      return finish({ ok: false, exitCode: -1, stdout: '', stderr: String((err && err.message) || err) });
    }

    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      finish({
        ok: false,
        timedOut: true,
        exitCode: -1,
        stdout: truncateText(stdout),
        stderr: truncateText((stderr ? stderr + '\n' : '') + `Command timed out after ${timeoutMs}ms`),
      });
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_OUTPUT_CHARS * 2) stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < MAX_OUTPUT_CHARS * 2) stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      finish({ ok: false, exitCode: -1, stdout: truncateText(stdout), stderr: truncateText(String((err && err.message) || err)) });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      finish({
        ok: code === 0,
        exitCode: typeof code === 'number' ? code : -1,
        stdout: truncateText(stdout.trimEnd()),
        stderr: truncateText(stderr.trimEnd()),
      });
    });
  });
}

async function runTempScript(ext, content, buildCmd, cwd, timeoutMs) {
  const tmpFile = path.join(os.tmpdir(), `muse-agent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`);
  await fs.promises.writeFile(tmpFile, content, 'utf8');
  try {
    const { bin, args } = buildCmd(tmpFile);
    return await runScriptProcess(bin, args, cwd, timeoutMs);
  } finally {
    fs.promises.unlink(tmpFile).catch(() => {});
  }
}

async function executeAgentAction(action, rawConfig) {
  const cfg = sanitizeLocalAgentConfig(rawConfig);
  if (!cfg.enabled) {
    return { ok: false, error: 'Local Agent Bridge is disabled in settings.' };
  }
  if (!action || typeof action !== 'object') {
    return { ok: false, error: 'Invalid action payload.' };
  }

  const tool = String(action.tool || action.action || '').trim().toLowerCase();
  const cwd = resolveWorkDir(cfg, action.cwd);

  try {
    if (tool === 'run_powershell' || tool === 'run_command' || tool === 'shell' || tool === 'run_cmd' || tool === 'run_python') {
      if (!cfg.allowShell) {
        return { ok: false, tool, error: 'Shell execution is disabled in Local Agent settings.' };
      }
      const cmd = String(action.command || action.cmd || action.code || '').trim();
      if (!cmd) return { ok: false, tool, error: 'Missing command.' };
      if (isDestructiveCommand(cmd)) {
        const res = { ok: false, tool, blocked: true, error: 'Blocked potentially destructive command by safety guard.' };
        recordLog({ tool, summary: cmd.slice(0, 140), ok: false, error: res.error });
        return res;
      }
      const reqTimeout = Number(action.timeoutMs);
      const timeoutMs = Number.isFinite(reqTimeout)
        ? Math.max(2000, Math.min(MAX_TIMEOUT_MS, Math.round(reqTimeout)))
        : DEFAULT_TIMEOUT_MS;

      let res;
      let resolvedTool = 'run_powershell';
      if (tool === 'run_cmd' && process.platform === 'win32') {
        resolvedTool = 'run_cmd';
        res = await runTempScript('cmd', `@echo off\r\n${cmd}\r\n`, (f) => ({ bin: 'cmd.exe', args: ['/d', '/c', f] }), cwd, timeoutMs);
      } else if (tool === 'run_python') {
        resolvedTool = 'run_python';
        res = await runTempScript('py', cmd, (f) => ({ bin: process.platform === 'win32' ? 'python' : 'python3', args: [f] }), cwd, timeoutMs);
      } else {
        resolvedTool = 'run_powershell';
        if (process.platform === 'win32' && cmd.includes('\n')) {
          res = await runTempScript('ps1', cmd, (f) => ({ bin: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f] }), cwd, timeoutMs);
        } else {
          res = await runPowerShell(cmd, cwd, timeoutMs);
        }
      }
      recordLog({ tool: resolvedTool, summary: cmd.slice(0, 140), ok: res.ok, exitCode: res.exitCode, durationMs: res.durationMs });
      return { tool: resolvedTool, cwd, ...res };
    }

    if (tool === 'read_file') {
      const target = resolveTargetPath(cfg, action.path);
      const st = await fs.promises.stat(target);
      if (!st.isFile()) return { ok: false, tool, error: 'Target is not a regular file.' };
      const fh = await fs.promises.open(target, 'r');
      try {
        const len = Math.min(st.size, MAX_READ_BYTES);
        const buf = Buffer.alloc(len);
        await fh.read(buf, 0, len, 0);
        const content = buf.toString('utf8');
        const truncated = st.size > MAX_READ_BYTES;
        recordLog({ tool, summary: target, ok: true, bytes: len });
        return {
          ok: true,
          tool,
          path: target,
          size: st.size,
          truncated,
          content: truncateText(content),
        };
      } finally {
        await fh.close();
      }
    }

    if (tool === 'write_file') {
      if (!cfg.allowFileWrite) {
        return { ok: false, tool, error: 'File writing is disabled in Local Agent settings.' };
      }
      const target = resolveTargetPath(cfg, action.path);
      const content = String(action.content ?? '');
      const append = !!action.append;
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      if (append) {
        await fs.promises.appendFile(target, content, 'utf8');
      } else {
        await fs.promises.writeFile(target, content, 'utf8');
      }
      recordLog({ tool, summary: `${append ? 'append' : 'write'} ${target}`, ok: true, bytes: Buffer.byteLength(content, 'utf8') });
      return { ok: true, tool, path: target, bytes: Buffer.byteLength(content, 'utf8'), append };
    }

    if (tool === 'list_dir') {
      const target = action.path ? resolveTargetPath(cfg, action.path) : cwd;
      const entries = await fs.promises.readdir(target, { withFileTypes: true });
      const maxItems = Math.max(10, Math.min(300, Number(action.limit) || 120));
      const items = entries.slice(0, maxItems).map((ent) => ({
        name: ent.name,
        type: ent.isDirectory() ? 'dir' : (ent.isFile() ? 'file' : 'other'),
      }));
      recordLog({ tool, summary: target, ok: true, count: items.length });
      return {
        ok: true,
        tool,
        path: target,
        total: entries.length,
        truncated: entries.length > maxItems,
        items,
      };
    }

    if (tool === 'open_app') {
      const target = String(action.target || action.path || '').trim();
      if (!target) return { ok: false, tool, error: 'Missing target to open.' };
      if (isDestructiveCommand(target)) {
        return { ok: false, tool, blocked: true, error: 'Blocked target by safety guard.' };
      }
      if (process.platform === 'win32') {
        await new Promise((resolve, reject) => {
          execFile('cmd.exe', ['/c', 'start', '', target], { windowsHide: true }, (err) => (err ? reject(err) : resolve()));
        });
      } else {
        const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
        await new Promise((resolve, reject) => {
          execFile(opener, [target], (err) => (err ? reject(err) : resolve()));
        });
      }
      recordLog({ tool, summary: target, ok: true });
      return { ok: true, tool, target };
    }

    return { ok: false, tool, error: `Unknown tool "${tool}". Supported: run_powershell, read_file, write_file, list_dir, open_app.` };
  } catch (err) {
    const msg = String((err && err.message) || err);
    recordLog({ tool, summary: String(action.path || action.command || action.target || '').slice(0, 140), ok: false, error: msg });
    return { ok: false, tool, error: msg };
  }
}

module.exports = {
  defaultLocalAgentConfig,
  sanitizeLocalAgentConfig,
  isDestructiveCommand,
  executeAgentAction,
  getExecutionLog,
  clearExecutionLog,
};
