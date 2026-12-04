'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const linkRules = require('../src/link-rules');

const root = path.resolve(__dirname, '..');
const rulesSrc = fs.readFileSync(path.join(root, 'src', 'link-rules.js'), 'utf8');
const preloadSrc = fs.readFileSync(path.join(root, 'preload-chat-export.js'), 'utf8');

function extractArray(src, varName) {
  const re = new RegExp(`const\\s+${varName}\\s*=\\s*(\\[[\\s\\S]*?\\]);`);
  const m = src.match(re);
  assert(m, `Could not find ${varName}`);
  return eval(m[1]); // eslint-disable-line no-eval
}

// 1. Parity checks between src/link-rules.js and preload-chat-export.js
for (const arrName of ['FIRST_SEGMENTS', 'ANY_SEGMENTS', 'thirdPartyOAuthHosts']) {
  const a = extractArray(rulesSrc, arrName);
  const b = extractArray(preloadSrc, arrName);
  assert.deepStrictEqual(a, b, `Mismatch in ${arrName} between src/link-rules.js and preload-chat-export.js`);
}

// 2. Unit tests on link classification
assert.strictEqual(linkRules.isInternalSiteUrl('https://muse.ai/chat'), true);
assert.strictEqual(linkRules.isInternalSiteUrl('https://www.meta.ai/'), true);
assert.strictEqual(linkRules.isInternalSiteUrl('https://muse.ai/docs/help'), true);
assert.strictEqual(linkRules.isShareOrDocumentUrl('https://muse.ai/share/abc123'), true);
assert.strictEqual(linkRules.isShareOrDocumentUrl('https://muse.ai/docs/help'), false);
assert.strictEqual(linkRules.isInternalSiteUrl('https://muse.ai/share/abc123'), false);
assert.strictEqual(
  linkRules.extractExternalTargetUrl('https://l.meta.ai/?u=https%3A%2F%2Fgithub.com%2Fopenai'),
  'https://github.com/openai'
);
assert.strictEqual(linkRules.isAuthOrConnectorUrl('https://accounts.google.com/o/oauth2/auth'), true);
assert.strictEqual(linkRules.isAuthOrConnectorUrl('https://github.com/washingtonwdc/muse-desktop-ptbr'), false);
assert.strictEqual(linkRules.isAuthOrConnectorUrl('https://github.com/login/oauth/authorize?client_id=1'), true);

console.log('LINK_RULES_CHECK_OK');
