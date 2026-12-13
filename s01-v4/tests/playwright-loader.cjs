/* Portable Playwright loader: no machine-specific absolute path.
 * Resolution order:
 *  1. PLAYWRIGHT_PATH env (module name or path chosen by the reviewer)
 *  2. locally installed 'playwright' (tests/node_modules via package.json)
 *  3. locally installed '@playwright/test'
 *  4. NODE_PATH entries (standard Node resolution)
 * If none found, print exact install commands and exit 2 (not a test PASS/FAIL). */
const Module = require('module'), path = require('path');
function tryReq(name) { try { return require(name); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND' && !/Cannot find module/.test(e.message)) throw e; return null; } }
function loadPlaywright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_PATH) candidates.push(process.env.PLAYWRIGHT_PATH);
  candidates.push('playwright', '@playwright/test');
  for (const c of candidates) { const m = tryReq(c); if (m && m.chromium) { console.log('playwright resolved via: ' + c); return m; } }
  // NODE_PATH manual search (require() does not always honour it for relative entry points)
  for (const dir of (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)) {
    for (const name of ['playwright', '@playwright/test']) {
      const m = tryReq(path.join(dir, name)); if (m && m.chromium) { console.log('playwright resolved via NODE_PATH: ' + path.join(dir, name)); return m; }
    }
  }
  console.error([
    'ERROR: Playwright not found. This is an environment setup issue, not a test result.',
    'Install once (from the unzipped package root):',
    '  cd tests && npm install && npx playwright install chromium && cd ..',
    'Then run:',
    '  node tests/s01-import-integration.cjs',
    'Alternatives: PLAYWRIGHT_PATH=/path/to/node_modules/playwright node tests/s01-import-integration.cjs',
    '              NODE_PATH=/path/to/node_modules node tests/s01-import-integration.cjs'
  ].join('\n'));
  process.exit(2);
}
module.exports = { loadPlaywright };
