'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const worker = read('sw.js');
const phase3 = read('phase3.js');
const phase4 = read('phase4.js');

test('CSP keeps the application deny-by-default and limits API connections', () => {
  const match = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i);
  assert.ok(match, 'CSP meta policy must exist');
  const csp = match[1];
  for (const directive of [
    "default-src 'none'", "script-src 'self'", "script-src-attr 'none'",
    "object-src 'none'", "base-uri 'none'", "form-action 'none'",
    "frame-src 'none'", "connect-src 'self' https://rafayel-notion-api.krystaloyukling.workers.dev"
  ]) assert.ok(csp.includes(directive), `missing CSP directive: ${directive}`);
  assert.ok(!/connect-src[^;]*https?:\/\/(?!rafayel-notion-api\.krystaloyukling\.workers\.dev)/i.test(csp),
    'connect-src must not allow additional external origins');
});

test('referrer policy is explicitly no-referrer', () => {
  assert.match(html, /<meta name="referrer" content="no-referrer">/i);
});

test('browser API requests do not persist or forward credentials by default', () => {
  const all = html + '\n' + phase3 + '\n' + phase4;
  assert.match(all, /cache\s*:\s*['"]no-store['"]/);
  assert.match(all, /credentials\s*:\s*['"]omit['"]/);
  assert.match(all, /redirect\s*:\s*['"]error['"]/);
  assert.match(all, /referrerPolicy\s*:\s*['"]no-referrer['"]/);
});

test('Companion Key is stored only in sessionStorage, not localStorage', () => {
  const all = html + '\n' + phase3 + '\n' + phase4;
  assert.match(all, /sessionStorage\.getItem\(['"]rafayel-companion-session-v2['"]\)/);
  assert.match(all, /sessionStorage\\.setItem\\((?:storageKey|SESSION_KEY),\\s*key\\)/);
  assert.doesNotMatch(all, /localStorage\.(?:getItem|setItem)\(['"]rafayel-companion-session-v2['"]/);
});

test('service worker bypasses cross-origin, authorization-bearing and mutating requests', () => {
  assert.match(worker, /req\.method\s*!==\s*['"]GET['"]/);
  assert.match(worker, /url\.origin\s*!==\s*BASE\.origin/);
  assert.match(worker, /req\.headers\.has\(['"]Authorization['"]\)/);
  assert.match(worker, /credentials\s*:\s*['"]omit['"]/);
  assert.match(worker, /referrerPolicy\s*:\s*['"]no-referrer['"]/);
});

test('application source does not contain common live credential assignments', () => {
  const all = [html, phase3, phase4, worker].join('\n');
  assert.doesNotMatch(all, /(?:NOTION_TOKEN|COMPANION_KEY)\s*[:=]\s*['"][^'"]{12,}['"]/i);
  assert.doesNotMatch(all, /Authorization\s*:\s*['"]Bearer\s+[A-Za-z0-9._~-]{20,}['"]/i);
});
