#!/usr/bin/env node
/* D4 静态扫描门槛：违规直接 FAIL(exit 1)。
 * 用法: ROOT=/path/to/source node d4-static-scan.cjs [sourceRoot]
 * 规则:
 *  R1 Key 相关键名字面量只允许出现在 key-store.js
 *  R2 key-store.js 禁止空 catch
 *  R3 异步 Key 操作调用必须 await/return/.then/.catch 处理
 *  R4 key-store 外禁止直接写/删 Key 相关存储键
 *  R5 禁止内置共享 Key 特征
 *  R6 importRecoveryState 必须有界面消费方(batch1/pro-ai)
 *  R7 禁止拆分/拼接的 Key 键名片段绕过 R1 (如 'proai.'+'settings.v1')
 *  R8 禁止动态代码与括号式存储访问 (eval/Function/localStorage[...])
 *  R9 禁止别名解构 __keyStore 异步方法后裸调用 (绕过 R3 的 await 检查)
 *  R10 key-store 外禁止 indexedDB / document.cookie 存放 Key 相关状态
 *
 * 覆盖边界(重要): 本扫描是正则静态检查,不是完整安全保证。无法覆盖:
 *  - 运行时拼接/编码/加密后还原的键名与代码 (变量间接、String.fromCharCode 逐字拼、atob 解码)
 *  - assets/ 下的预构建 bundle (已排除扫描,需另行审计构建产物)
 *  - 第三方 CDN 脚本、浏览器扩展、XSS 注入后运行的代码
 *  - 跨多行/跨函数的异步未等待、Promise 链中途吞错、竞态时序
 *  - 语义层面错误 (逻辑写对了形式但状态不一致), 须靠矩阵/集成/真机测试
 * PASS 只表示未发现上述正则模式,不表示不存在绕过。 */
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2] || process.env.ROOT || path.join(__dirname, '..', 'source');
const KEY_LITERALS = ['proai.settings.v1', 'proai.sessionKey.v1', 'proai.key.enc.v1', 'proai.import.journal.v1'];
const ASYNC_OPS = ['saveSettings', 'clearKey', 'clearAll', 'unlock', 'runImport', 'recoverImport', 'retryMigration'];
let fails = 0;
function report(rule, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + rule + (detail ? ' :: ' + detail : ''));
  if (!ok) fails++;
}
function jsFiles(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'assets' || e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(jsFiles(p));
    else if (e.name.endsWith('.js') || e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
if (!fs.existsSync(ROOT)) { console.log('FAIL ROOT 不存在: ' + ROOT); process.exit(1); }
const files = jsFiles(ROOT);
const rel = p => path.relative(ROOT, p);
const texts = new Map(files.map(p => [p, fs.readFileSync(p, 'utf8')]));

// R1
{
  const hits = [];
  for (const [p, t] of texts) {
    if (path.basename(p) === 'key-store.js') continue;
    t.split('\n').forEach((line, i) => {
      for (const lit of KEY_LITERALS) if (line.includes(lit)) hits.push(rel(p) + ':' + (i + 1) + ' ' + lit);
    });
  }
  report('R1 键名字面量仅 key-store.js', hits.length === 0, hits.join('; ') || 'NONE');
}
// R2
{
  const ks = [...texts.keys()].find(p => path.basename(p) === 'key-store.js');
  const hits = [];
  if (!ks) hits.push('key-store.js 缺失');
  else texts.get(ks).split('\n').forEach((line, i) => {
    if (/catch\s*(\([^)]*\))?\s*\{\s*\}/.test(line)) hits.push('key-store.js:' + (i + 1));
  });
  report('R2 key-store 无空 catch', hits.length === 0, hits.join('; ') || 'NONE');
}
// R3
{
  const hits = [];
  for (const [p, t] of texts) {
    if (path.basename(p) === 'key-store.js') continue;
    const lines = t.split('\n');
    lines.forEach((line, i) => {
      for (const op of ASYNC_OPS) {
        if (!new RegExp('__keyStore\\.' + op + '\\s*\\(').test(line)) continue;
        const ctx = lines.slice(Math.max(0, i - 1), i + 3).join(' ');
        if (!/(await|return|\.then\s*\(|\.catch\s*\()/.test(ctx)) hits.push(rel(p) + ':' + (i + 1) + ' ' + op + ' 未等待/未处理');
      }
    });
  }
  report('R3 异步 Key 操作均 await/return/then/catch', hits.length === 0, hits.join('; ') || 'NONE');
}
// R4
{
  const hits = [];
  const re = /(localStorage|sessionStorage|\bLS\b|\bjset\b)\s*\.\s*(setItem|removeItem)\s*\(([^)]*)\)/g;
  for (const [p, t] of texts) {
    if (path.basename(p) === 'key-store.js') continue;
    let m;
    while ((m = re.exec(t))) {
      if (/apiKey|settingsBackupKey|BACKUP_SETTINGS_KEY|proai\./.test(m[3]))
        hits.push(rel(p) + ' 直接写 Key 键: ' + m[0].slice(0, 80));
    }
    // jset(变量键) 旁路写设置键
    if (/jset\s*\(\s*(sk|settingsBackupKey)/.test(t)) hits.push(rel(p) + ' jset 旁路写设置键');
  }
  report('R4 key-store 外无直接写/删 Key 键', hits.length === 0, hits.join('; ') || 'NONE');
}
// R5
{
  const hits = [];
  for (const [p, t] of texts) {
    const m = t.match(/\bsk-[A-Za-z0-9\-_]{20,}\b/g);
    if (m) hits.push(rel(p) + ' 疑似内置 Key x' + m.length);
  }
  report('R5 无内置共享 Key 特征', hits.length === 0, hits.join('; ') || 'NONE');
}
// R6
{
  const consumers = [];
  for (const name of ['batch1.js', 'pro-ai.js']) {
    const p = [...texts.keys()].find(x => path.basename(x) === name);
    if (p && /importRecoveryState/.test(texts.get(p))) consumers.push(name);
  }
  report('R6 importRecoveryState 有界面消费方', consumers.length >= 2, consumers.join(',') || 'NONE');
}

// R7 拆分键名片段
{
  const FRAG = ['proai.', 'settings.v1', 'sessionKey', 'key.enc', 'import.journal'];
  const hits = [];
  for (const [p, t] of texts) {
    if (path.basename(p) === 'key-store.js') continue;
    t.split('\n').forEach((line, i) => {
      for (const f of FRAG) if (line.includes(f)) hits.push(rel(p) + ':' + (i + 1) + ' 片段 ' + f);
      if (/['"`]\s*\+\s*['"`]/.test(line) && /proai|settings|sessionKey|journal/.test(line)) hits.push(rel(p) + ':' + (i + 1) + ' 疑似拼接键名');
    });
  }
  report('R7 无拆分/拼接 Key 键名片段', hits.length === 0, hits.join('; ') || 'NONE');
}
// R8 动态代码/括号存储访问
{
  const hits = [];
  for (const [p, t] of texts) {
    t.split('\n').forEach((line, i) => {
      if (/\beval\s*\(|new\s+Function\s*\(/.test(line)) hits.push(rel(p) + ':' + (i + 1) + ' eval/Function');
      if (/(localStorage|sessionStorage)\s*\[/.test(line)) hits.push(rel(p) + ':' + (i + 1) + ' 括号式存储访问');
    });
  }
  report('R8 无 eval/Function/括号式存储访问', hits.length === 0, hits.join('; ') || 'NONE');
}
// R9 别名解构异步方法
{
  const hits = [];
  for (const [p, t] of texts) {
    if (path.basename(p) === 'key-store.js') continue;
    t.split('\n').forEach((line, i) => {
      if (/[{,]\s*(saveSettings|clearKey|clearAll|unlock|runImport)\b[^}]*}\s*=\s*[^;]*__keyStore/.test(line))
        hits.push(rel(p) + ':' + (i + 1) + ' 解构别名异步方法');
      if (/\b(var|let|const)\s+\w+\s*=\s*[^;]*__keyStore\.(saveSettings|clearKey|clearAll|unlock|runImport)\b/.test(line))
        hits.push(rel(p) + ':' + (i + 1) + ' 赋值别名异步方法');
    });
  }
  report('R9 无别名解构 __keyStore 异步方法', hits.length === 0, hits.join('; ') || 'NONE');
}
// R10 其他持久化通道
{
  const hits = [];
  for (const [p, t] of texts) {
    if (path.basename(p) === 'key-store.js') continue;
    t.split('\n').forEach((line, i) => {
      if (/indexedDB/.test(line) && /apiKey|proai|settings/i.test(line)) hits.push(rel(p) + ':' + (i + 1) + ' indexedDB Key 状态');
      if (/document\.cookie\s*=/.test(line) && /apiKey|proai/i.test(line)) hits.push(rel(p) + ':' + (i + 1) + ' cookie Key 状态');
    });
  }
  report('R10 无 indexedDB/cookie 存放 Key 状态', hits.length === 0, hits.join('; ') || 'NONE');
}
console.log('NOTE D4 是正则静态扫描,非完整安全保证;无法覆盖运行时拼接/编码键名、assets bundle、CDN/XSS 代码、跨函数异步竞态与语义错误。');

console.log(fails ? ('D4 SCAN FAIL ' + fails) : 'D4 SCAN PASS');
process.exit(fails ? 1 : 0);
