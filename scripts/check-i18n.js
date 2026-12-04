'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.resolve(__dirname, '..');

function listFiles(dir, ext, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'dist', 'build'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listFiles(full, ext, out);
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

// 1. Validate JS syntax across all .js files and inline HTML <script> tags
const jsFiles = listFiles(root, '.js');
for (const file of jsFiles) {
  const code = fs.readFileSync(file, 'utf8');
  new vm.Script(code, { filename: path.relative(root, file) });
}

const htmlFiles = listFiles(root, '.html');
let scriptBlocks = 0;
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const re = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  let idx = 0;
  while ((m = re.exec(html)) !== null) {
    idx++;
    scriptBlocks++;
    new vm.Script(m[1], { filename: `${path.relative(root, file)}#script-${idx}` });
  }
}

// 2. Validate I18N object key parity (pt-BR, en, zh-CN)
function extractConstObject(src, name) {
  const startRe = new RegExp(`const\\s+${name}\\s*=\\s*\\{`);
  const m = startRe.exec(src);
  assert(m, `Missing const ${name}`);
  let idx = m.index + m[0].length - 1;
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = idx; i < src.length; i++) {
    const ch = src[i];
    if (escaped) { escaped = false; continue; }
    if (quote) {
      if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        const objLiteral = src.slice(idx, i + 1);
        return vm.runInNewContext(`(${objLiteral})`, Object.create(null));
      }
    }
  }
  throw new Error(`Unclosed object literal for ${name}`);
}

function assertLocaleParity(label, obj, requiredLocales = ['pt-BR', 'en', 'zh-CN']) {
  for (const loc of requiredLocales) {
    assert(obj[loc] && typeof obj[loc] === 'object', `${label}: missing locale ${loc}`);
  }
  const baseLoc = requiredLocales[0];
  const baseKeys = Object.keys(obj[baseLoc]).sort();
  for (const loc of requiredLocales.slice(1)) {
    const keys = Object.keys(obj[loc]).sort();
    const missing = baseKeys.filter((k) => !keys.includes(k));
    const extra = keys.filter((k) => !baseKeys.includes(k));
    assert.strictEqual(missing.length, 0, `${label}[${loc}] missing keys vs ${baseLoc}: ${missing.join(', ')}`);
    assert.strictEqual(extra.length, 0, `${label}[${loc}] extra keys vs ${baseLoc}: ${extra.join(', ')}`);
  }
}

const preloadSrc = fs.readFileSync(path.join(root, 'preload-chat-export.js'), 'utf8');
const hotkeysSrc = fs.readFileSync(path.join(root, 'hotkeys.html'), 'utf8');
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');

assertLocaleParity('I18N_RENDERER', extractConstObject(preloadSrc, 'I18N_RENDERER'));
assertLocaleParity('I18N_SETTINGS', extractConstObject(hotkeysSrc, 'I18N_SETTINGS'));
assertLocaleParity('HOTKEY_LABELS', extractConstObject(mainSrc, 'HOTKEY_LABELS'));
assertLocaleParity('I18N_MAIN', extractConstObject(mainSrc, 'I18N_MAIN'));

console.log(`SYNTAX_AND_I18N_OK (js=${jsFiles.length}, htmlScripts=${scriptBlocks})`);
