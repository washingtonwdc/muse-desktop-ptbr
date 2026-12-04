'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const Module = require('module');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');

// 1. Run link rules & i18n/syntax checks
execFileSync(process.execPath, [path.join(__dirname, 'check-link-rules.js')], { stdio: 'inherit' });
execFileSync(process.execPath, [path.join(__dirname, 'check-i18n.js')], { stdio: 'inherit' });

// 2. Unit-test state.js with mocked electron.app
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'electron') {
    return {
      app: {
        getPath: () => path.join(root, '.tmp-test-userdata'),
        getLocale: () => 'pt-BR',
      },
    };
  }
  return origLoad.apply(this, arguments);
};

try {
  const { sanitizeAvatarDataUrl, sanitizeAndMergeState } = require('../src/state');

  // Avatar sanitization checks
  assert.strictEqual(sanitizeAvatarDataUrl('data:image/webp;base64,UklGRg=='), 'data:image/webp;base64,UklGRg==');
  assert.strictEqual(sanitizeAvatarDataUrl('https://example.com/avatar.png'), 'https://example.com/avatar.png');
  assert.strictEqual(sanitizeAvatarDataUrl('javascript:alert(1)'), '');
  assert.strictEqual(sanitizeAvatarDataUrl('data:text/html;base64,PGgxPg=='), '');
  assert.strictEqual(sanitizeAvatarDataUrl('data:image/png;base64,' + 'A'.repeat(260000)), '');

  // State merge sanitization preserves valid avatars & strips unsafe ones
  const merged = sanitizeAndMergeState({
    locale: 'pt-BR',
    ui: {
      dockPinned: true,
      dockPosition: 'invalid-edge',
      dockFreePos: { x: 140.4, y: 220.6 },
    },
    profiles: [
      { id: 'default', name: 'A1', avatarDataUrl: 'data:image/png;base64,AAAA', avatarManual: true },
      { id: 'acc2', name: 'A2', avatarDataUrl: 'javascript:alert(1)', avatarManual: true },
    ],
  });
  assert.strictEqual(merged.profiles.length, 2);
  assert.strictEqual(merged.profiles[0].avatarDataUrl, 'data:image/png;base64,AAAA');
  assert.strictEqual(merged.profiles[0].avatarManual, true);
  assert.strictEqual(merged.profiles[1].avatarDataUrl, undefined);
  assert.strictEqual(merged.profiles[1].avatarManual, undefined);
  assert.strictEqual(merged.ui.dockPosition, 'bottom');
  assert.deepStrictEqual(merged.ui.dockFreePos, { x: 140, y: 221 });
  const mergedTop = sanitizeAndMergeState({ ui: { dockPosition: 'top', dockFreePos: null } });
  assert.strictEqual(mergedTop.ui.dockPosition, 'top');
  const mergedBadFree = sanitizeAndMergeState({ ui: { dockPosition: 'free', dockFreePos: { x: 'bad', y: 10 } } });
  assert.strictEqual(mergedBadFree.ui.dockPosition, 'bottom');
  assert.strictEqual(mergedBadFree.ui.dockFreePos, null);
  assert.strictEqual(merged.localAgent.enabled, false);
  assert.strictEqual(merged.localAgent.autoExecute, false);

  const { isDestructiveCommand, executeAgentAction } = require('../src/local-agent');
  assert.strictEqual(isDestructiveCommand('format C: /fs:ntfs'), true);
  assert.strictEqual(isDestructiveCommand('diskpart'), true);
  assert.strictEqual(isDestructiveCommand('Remove-Item -Recurse -Force C:\\'), true);
  assert.strictEqual(isDestructiveCommand('Get-Date'), false);
  // Disabled local agent refuses execution
  executeAgentAction({ tool: 'list_dir', path: root }, { enabled: false }).then((res) => {
    assert.strictEqual(res.ok, false);
  });
} finally {
  Module._load = origLoad;
}

// 3. Privacy & hygiene check on tracked source files
const forbiddenPatterns = [
  /ghp_[A-Za-z0-9]{10,}/,
  /gho_[A-Za-z0-9]{10,}/,
  /sk-[A-Za-z0-9]{16,}/,
  /C:\\Users\\[A-Za-z0-9._-]+\\/i,
];
const scanExts = new Set(['.js', '.html', '.json', '.ps1', '.md', '.yml', '.yaml']);
function scanDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'dist', 'build'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) scanDir(full);
    else if (scanExts.has(path.extname(entry.name))) {
      const content = fs.readFileSync(full, 'utf8');
      for (const re of forbiddenPatterns) {
        assert(!re.test(content), `Privacy/secret pattern ${re} matched in ${path.relative(root, full)}`);
      }
    }
  }
}
scanDir(root);

console.log('VERIFY_ALL_OK');
