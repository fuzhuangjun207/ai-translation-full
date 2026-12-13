#!/usr/bin/env node
/* S03 方言词库真实数据统计（只读，不改源码）。
   用法: node s03-dialect-stats.cjs [dialect.js 路径] [报告输出.md]
   方法: 词法递归下降解析 JS 字面量，保留重复键（运行时 Object.keys 会静默覆盖重复键，
   无法得到去重前数量）；同时按 JS 语义模拟运行时结果（同键后者胜）做对照。 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SRC = process.argv[2] || path.join(__dirname, '..', 'source', 'dialect.js');
const OUT = process.argv[3] || path.join(__dirname, '..', 'S03_DIALECT_STATS.md');

/* ---------- 字面量解析器：对象保留为 {__obj:[[key,value],...]} ---------- */
function parseLiteral(src, start) {
  let i = start;
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  function parseString() {
    const q = src[i++]; let s = '';
    while (i < src.length && src[i] !== q) {
      if (src[i] === '\\') {
        const c = src[++i];
        if (c === 'u') { s += String.fromCharCode(parseInt(src.substr(i + 1, 4), 16)); i += 5; }
        else if (c === 'n') { s += '\n'; i++; }
        else if (c === 't') { s += '\t'; i++; }
        else if (c === 'r') { s += '\r'; i++; }
        else { s += c; i++; }
      } else s += src[i++];
    }
    i++; return s;
  }
  function parseValue() {
    ws(); const c = src[i];
    if (c === '"' || c === "'") return parseString();
    if (c === '{') {
      i++; const entries = []; ws();
      if (src[i] === '}') { i++; return { __obj: entries }; }
      for (;;) {
        ws();
        const k = (src[i] === '"' || src[i] === "'") ? parseString() : (() => { let s = ''; while (/[\w$]/.test(src[i])) s += src[i++]; return s; })();
        ws(); if (src[i] !== ':') throw new Error('expected : at ' + i); i++;
        entries.push([k, parseValue()]);
        ws(); if (src[i] === ',') { i++; ws(); if (src[i] === '}') { i++; break; } continue; }
        if (src[i] === '}') { i++; break; }
        throw new Error('expected , or } at ' + i + ' got ' + src[i]);
      }
      return { __obj: entries };
    }
    if (c === '[') {
      i++; const arr = []; ws();
      if (src[i] === ']') { i++; return arr; }
      for (;;) {
        arr.push(parseValue()); ws();
        if (src[i] === ',') { i++; ws(); if (src[i] === ']') { i++; break; } continue; }
        if (src[i] === ']') { i++; break; }
        throw new Error('expected , or ] at ' + i);
      }
      return arr;
    }
    let s = ''; while (i < src.length && /[-\w.$]/.test(src[i])) s += src[i++];
    if (s === 'true') return true; if (s === 'false') return false; if (s === 'null') return null;
    const n = Number(s); return Number.isNaN(n) ? s : n;
  }
  const v = parseValue();
  return { value: v, end: i };
}
function extract(src, marker) {
  const at = src.indexOf(marker);
  if (at < 0) return null;
  return parseLiteral(src, at + marker.length).value;
}
const isObj = v => v && typeof v === 'object' && Array.isArray(v.__obj);
const runtimeMap = entries => { const m = new Map(); for (const [k, v] of entries) m.set(k, v); return m; }; // 后者胜，同 JS

function analyze(file) {
  const src = fs.readFileSync(file, 'utf8');
  const dialectsNode = extract(src, 'var DIALECTS=');
  if (!isObj(dialectsNode)) throw new Error('DIALECTS not found in ' + file);
  const rawDialects = dialectsNode.__obj; // [[key,[name,region,mapObj,note]],...] 含重复 key
  const rows = [];
  for (const [key, val] of rawDialects) {
    const [name, region, mapNode, note] = Array.isArray(val) ? val : [String(val), '', { __obj: [] }, ''];
    const pairs = isObj(mapNode) ? mapNode.__obj : [];
    const rt = runtimeMap(pairs);
    const keyCount = new Map(), pairCount = new Map(), valCount = new Map();
    for (const [k, v] of pairs) {
      keyCount.set(k, (keyCount.get(k) || 0) + 1);
      pairCount.set(k + '\u0000' + v, (pairCount.get(k + '\u0000' + v) || 0) + 1);
      valCount.set(v, (valCount.get(v) || 0) + 1);
    }
    const rtPairs = [...rt.entries()];
    rows.push({
      key, name: name ?? '', region: region ?? '', note: note ?? '',
      raw: pairs.length, runtime: rt.size,
      dupKeyKinds: [...keyCount.values()].filter(n => n > 1).length,
      dupKeyExtra: pairs.length - rt.size,
      dupKeys: [...keyCount.entries()].filter(([, n]) => n > 1).map(([k, n]) => `${k}×${n}`),
      dupPairExtra: pairs.length - pairCount.size,
      emptyKey: pairs.filter(([k]) => !String(k).trim()).length,
      emptyVal: pairs.filter(([, v]) => !String(v ?? '').trim()).length,
      emptyValRt: rtPairs.filter(([, v]) => !String(v ?? '').trim()).length,
      identity: pairs.filter(([k, v]) => k === v).length,
      identityRt: rtPairs.filter(([k, v]) => k === v).length,
      identityList: rtPairs.filter(([k, v]) => k === v).map(([k]) => k),
      effectiveRt: rtPairs.filter(([k, v]) => String(k).trim() && String(v ?? '').trim() && k !== v).length,
      distinctValsRt: new Set(rtPairs.map(([, v]) => v)).size,
      manyToOneVals: [...valCount.entries()].filter(([, n]) => n > 1).length,
      mapHash: crypto.createHash('sha256').update(JSON.stringify([...rt.entries()].sort())).digest('hex').slice(0, 12),
      rtPairs,
    });
  }
  const sum = f => rows.reduce((a, r) => a + f(r), 0);
  const allRtTriples = new Set(), allKeyVal = new Set(), allKeys = new Set(), allVals = new Set();
  for (const r of rows) for (const [k, v] of r.rtPairs) {
    allRtTriples.add(r.key + '\u0000' + k + '\u0000' + v);
    allKeyVal.add(k + '\u0000' + v); allKeys.add(k); allVals.add(v);
  }
  const henan = rows.filter(r => /河南/.test(r.name) || /河南/.test(r.region) || /^henan/i.test(r.key));
  const yushan = rows.filter(r => r.key === 'yushan' || /玉山/.test(r.name));
  const aux = {};
  for (const [label, marker] of [['YUSHAN_ASR_FIX', 'var YUSHAN_ASR_FIX='], ['voiceToMandarin.fix', 'var fix=']]) {
    const node = extract(src, marker);
    if (isObj(node)) {
      const p = node.__obj, rt = runtimeMap(p);
      aux[label] = { raw: p.length, runtime: rt.size, dupExtra: p.length - rt.size,
        identityRt: [...rt.entries()].filter(([k, v]) => k === v).length,
        emptyVal: p.filter(([, v]) => !String(v ?? '').trim()).length };
    }
  }
  return {
    file, bytes: Buffer.byteLength(src), lines: src.split('\n').length,
    sha256: crypto.createHash('sha256').update(src).digest('hex'),
    rows, henan, yushan, aux,
    totals: {
      rawDialectKeys: rows.length,
      uniqueDialectKeys: new Set(rows.map(r => r.key)).size,
      uniqueNames: new Set(rows.map(r => r.name)).size,
      uniqueNameRegion: new Set(rows.map(r => r.name + '\u0000' + r.region)).size,
      uniqueMapContents: new Set(rows.map(r => r.mapHash)).size,
      emptyNote: rows.filter(r => !String(r.note).trim()).length,
      emptyName: rows.filter(r => !String(r.name).trim()).length,
      emptyRegion: rows.filter(r => !String(r.region).trim()).length,
      rawEntries: sum(r => r.raw), runtimeEntries: sum(r => r.runtime),
      dupKeyExtra: sum(r => r.dupKeyExtra), dupPairExtra: sum(r => r.dupPairExtra),
      emptyKey: sum(r => r.emptyKey), emptyVal: sum(r => r.emptyVal),
      identityRaw: sum(r => r.identity), identityRt: sum(r => r.identityRt),
      effectiveRt: sum(r => r.effectiveRt),
      globalUniqueKeys: allKeys.size, globalUniqueVals: allVals.size,
      globalUniqueKeyVal: allKeyVal.size, globalUniqueTriples: allRtTriples.size,
      henanCount: henan.length, henanRaw: henan.reduce((a, r) => a + r.raw, 0),
      henanRuntime: henan.reduce((a, r) => a + r.runtime, 0),
      henanEffective: henan.reduce((a, r) => a + r.effectiveRt, 0),
      henanUniqueMaps: new Set(henan.map(r => r.mapHash)).size,
      nonHenanCount: rows.length - henan.length,
      nonHenanRuntime: sum(r => r.runtime) - henan.reduce((a, r) => a + r.runtime, 0),
    },
  };
}

const main = analyze(SRC);
const t = main.totals;
const esc = s => String(s).replace(/\|/g, '\\|');
const rowLine = r => `| ${esc(r.key)} | ${esc(r.name)} | ${esc(r.region)} | ${r.raw} | ${r.runtime} | ${r.dupKeyExtra} | ${r.identityRt} | ${r.effectiveRt} | ${r.emptyVal} | ${r.distinctValsRt} | ${r.manyToOneVals} | ${String(r.note).trim() ? '有' : '空'} | ${r.mapHash} |`;
const tableHead = '| key | 名称 | 地区 | 原始词条 | 去重后(运行时) | 重复键多余 | 同形(键=值) | 有效转换 | 空值 |  distinct值 | 多对一值种数 | 备注 | 词库哈希 |\n|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|';

/* 备选口径：检验 35 / 720 / 88 / 118 可能从哪来 */
const alt = [];
const pushAlt = (label, value) => alt.push([label, value]);
pushAlt('方言 key 总数（原始=运行时）', t.rawDialectKeys);
pushAlt('唯一显示名（UI 下拉按名称去重后）', t.uniqueNames);
pushAlt('唯一（名称+地区）', t.uniqueNameRegion);
pushAlt('唯一词库内容（哈希）', t.uniqueMapContents);
pushAlt('非河南方言数', t.nonHenanCount);
pushAlt('河南方言数', t.henanCount);
pushAlt('全部原始词条（去重前）', t.rawEntries);
pushAlt('全部运行时词条（各方言内按普通话键去重后求和）', t.runtimeEntries);
pushAlt('全部有效转换词条（再剔除同形/空值）', t.effectiveRt);
pushAlt('同形词条（运行时）', t.identityRt);
pushAlt('全局唯一普通话键（跨方言合并）', t.globalUniqueKeys);
pushAlt('全局唯一（普通话键,方言值）对', t.globalUniqueKeyVal);
pushAlt('非河南运行时词条合计', t.nonHenanRuntime);
pushAlt('河南运行时词条合计', t.henanRuntime);
for (const r of main.yushan) { pushAlt(`玉山 ${r.key} 原始词条`, r.raw); pushAlt(`玉山 ${r.key} 运行时词条`, r.runtime); pushAlt(`玉山 ${r.key} 有效转换`, r.effectiveRt); }
const maxRow = [...main.rows].sort((a, b) => b.runtime - a.runtime)[0];
const minRow = [...main.rows].sort((a, b) => a.runtime - b.runtime)[0];
pushAlt(`单方言最大运行时词条（${maxRow.key} ${maxRow.name}）`, maxRow.runtime);
pushAlt(`单方言最小运行时词条（${minRow.key} ${minRow.name}）`, minRow.runtime);
const henanGeneric = main.rows.find(r => r.key === 'henan');
if (henanGeneric) {
  pushAlt('河南合并为 1 类后的种类数（非河南 + 河南通用）', t.nonHenanCount + 1);
  pushAlt('河南合并为 1 类后的词条（非河南合计 + 河南通用 1 份）', t.nonHenanRuntime + henanGeneric.runtime);
  pushAlt('河南合并为 1 类后的有效转换词条', (t.effectiveRt - t.henanEffective) + henanGeneric.effectiveRt);
}
const uniqMapRows = [...new Map(main.rows.map(r => [r.mapHash, r])).values()];
pushAlt('按唯一词库内容去重后的词条合计（相同词库只算 1 份）', uniqMapRows.reduce((a, r) => a + r.runtime, 0));
pushAlt('按唯一词库内容去重后的有效转换合计', uniqMapRows.reduce((a, r) => a + r.effectiveRt, 0));
for (const r of main.yushan) pushAlt(`玉山 ${r.key} distinct 方言值数`, r.distinctValsRt);
for (const [label, a] of Object.entries(main.aux)) pushAlt(`辅助表 ${label} 原始/运行时`, `${a.raw}/${a.runtime}`);

/* 版本对照（若存在）：根目录与 s01-v3 的 dialect.js */
const versions = [];
for (const rel of ['../../dialect.js', '../../s01-v3/source/dialect.js']) {
  const p = path.resolve(path.dirname(SRC), rel);
  if (fs.existsSync(p) && path.resolve(p) !== path.resolve(SRC)) {
    try { const v = analyze(p); versions.push({ p, v }); } catch (e) { versions.push({ p, err: String(e) }); }
  }
}

const dupRows = main.rows.filter(r => r.dupKeyExtra > 0);
const henanShared = (() => {
  const byHash = new Map();
  for (const r of main.henan) { if (!byHash.has(r.mapHash)) byHash.set(r.mapHash, []); byHash.get(r.mapHash).push(r.key); }
  return [...byHash.entries()];
})();

let md = `# S03 方言词库真实数据统计

> 对象：\`${path.relative(process.cwd(), SRC) || SRC}\`（${main.bytes} 字节，${main.lines} 行，SHA256 \`${main.sha256}\`）
> 方法：脚本 \`s01-v4/tests/s03-dialect-stats.cjs\` 词法解析 \`var DIALECTS={...}\` 字面量，保留重复键得「去重前」；
> 再按 JS 对象语义（同键后者胜）模拟运行时得「去重后」。只读统计，未改源码。
> 口径定义：
> - **原始词条** = 字面量中 \`普通话键: 方言值\` 对的个数（含重复键）。
> - **去重后/运行时词条** = 同一方言内按普通话键去重后的个数，即运行时 \`Object.keys(map).length\`，也是 UI「词库共 N 条」的 N。
> - **同形（无释义）** = 键与值完全相同（如 \`好:好\`）。\`convert()\` 明确跳过 \`p[0]===p[1]\`，这类词条不产生任何转换，等于占位/无方言释义。
> - **有效转换词条** = 去重后且键、值非空且键≠值的词条。
> - **空** = 键或值为空/纯空白；备注空 = \`DIALECTS[key][3]\` 为空串。

## 结论速览

| 指标 | 数值 |
|---|---:|
| 方言种类（key 数，原始=唯一） | ${t.rawDialectKeys} |
| 唯一显示名（UI 下拉按名称去重后可见） | ${t.uniqueNames} |
| 唯一（名称+地区） | ${t.uniqueNameRegion} |
| 唯一词库内容（按运行时词库哈希） | ${t.uniqueMapContents} |
| 其中河南方言 | ${t.henanCount} |
| 非河南方言 | ${t.nonHenanCount} |
| 玉山话词条（原始/去重后/有效） | ${main.yushan.map(r => `${r.raw}/${r.runtime}/${r.effectiveRt}`).join('，') || '无'} |
| 全部词条原始总量（去重前） | ${t.rawEntries} |
| 全部词条去重后总量（各方言运行时求和） | ${t.runtimeEntries} |
| 重复键多余条数（原始−去重后） | ${t.dupKeyExtra} |
| 完全重复对多余条数 | ${t.dupPairExtra} |
| 有效转换词条（去重后剔除同形/空） | ${t.effectiveRt} |
| 同形无释义词条（原始/去重后） | ${t.identityRaw}/${t.identityRt} |
| 空键 / 空值 | ${t.emptyKey} / ${t.emptyVal} |
| 备注为空的方言数 | ${t.emptyNote} / ${t.rawDialectKeys} |
| 全局唯一普通话键（跨方言合并） | ${t.globalUniqueKeys} |
| 全局唯一（键,值）对 | ${t.globalUniqueKeyVal} |

## 全部方言逐项（${t.rawDialectKeys} 种）

${tableHead}
${main.rows.map(rowLine).join('\n')}

## 玉山话

${main.yushan.length ? tableHead + '\n' + main.yushan.map(rowLine).join('\n') : '未找到玉山话条目。'}
${main.yushan.map(r => `\n- \`${r.key}\` ${r.name}：原始 ${r.raw}，去重后 ${r.runtime}，重复键多余 ${r.dupKeyExtra}${r.dupKeys.length ? '（' + r.dupKeys.join('、') + '）' : ''}，同形无释义 ${r.identityRt} 条${r.identityList.length ? '：' + r.identityList.join('、') : ''}，有效转换 ${r.effectiveRt}，空值 ${r.emptyVal}，备注${String(r.note).trim() ? '：「' + r.note + '」' : '为空'}。`).join('')}

## 河南 ${t.henanCount} 种逐项

判定：名称或地区含「河南」，或 key 以 \`henan\` 开头。合计：原始 ${t.henanRaw}，去重后 ${t.henanRuntime}，有效转换 ${t.henanEffective}；唯一词库内容 ${t.henanUniqueMaps} 份。

${tableHead}
${main.henan.map(rowLine).join('\n')}

河南词库内容相同的分组（同哈希=运行时词库完全一致）：

${henanShared.map(([h, ks]) => `- \`${h}\`：${ks.join('、')}（${ks.length} 种共用同一份词库）`).join('\n')}

## 重复 / 空 / 无释义明细

- 存在重复普通话键的方言：${dupRows.length} 种${dupRows.length ? '，明细：\n' + dupRows.map(r => `  - \`${r.key}\` ${r.name}：多余 ${r.dupKeyExtra} 条（${r.dupKeys.join('、')}）；运行时后者覆盖前者，前面的释义永远用不到。`).join('\n') : '（无）'}
- 空键 ${t.emptyKey} 条，空值 ${t.emptyVal} 条（原始口径）；名称为空 ${t.emptyName} 种，地区为空 ${t.emptyRegion} 种，备注为空 ${t.emptyNote} 种。
- 同形无释义：原始 ${t.identityRaw} 条，去重后 ${t.identityRt} 条，占去重后总量 ${t.runtimeEntries ? (100 * t.identityRt / t.runtimeEntries).toFixed(1) : 0}%。这类词条在 \`convert()\` 中被跳过，不产生转换效果；若对外宣称词条数，应以有效转换 ${t.effectiveRt} 条为准或注明含同形占位。
- 多对一（多个普通话键映射到同一方言词）：逐项见上表「多对一值种数」；反向转换（方言→普通话）时同一方言词只能命中其中一个普通话词，其余不可达。

## 辅助纠正表（不计入 DIALECTS 词条）

${Object.entries(main.aux).map(([label, a]) => `- \`${label}\`：原始 ${a.raw}，去重后 ${a.runtime}，重复多余 ${a.dupExtra}，同形 ${a.identityRt}，空值 ${a.emptyVal}。`).join('\n') || '- 无'}

## 备选口径全表（核对外部说法用）

| 口径 | 数值 |
|---|---:|
${alt.map(([l, v]) => `| ${esc(l)} | ${v} |`).join('\n')}
${versions.length ? `
## 版本对照（同仓其他 dialect.js）

| 文件 | 种类 | 原始词条 | 去重后 | 有效 | 玉山(原始/去重后) | 河南种数 | SHA256(前12) |
|---|---:|---:|---:|---:|---|---:|---|
| 本文件 s01-v4/source/dialect.js | ${t.rawDialectKeys} | ${t.rawEntries} | ${t.runtimeEntries} | ${t.effectiveRt} | ${main.yushan.map(r => r.raw + '/' + r.runtime).join(',')} | ${t.henanCount} | ${main.sha256.slice(0, 12)} |
${versions.map(({ p, v, err }) => err ? `| ${esc(p)} | 解析失败：${esc(err)} | | | | | | |` : `| ${esc(path.relative(process.cwd(), p))} | ${v.totals.rawDialectKeys} | ${v.totals.rawEntries} | ${v.totals.runtimeEntries} | ${v.totals.effectiveRt} | ${v.yushan.map(r => r.raw + '/' + r.runtime).join(',')} | ${v.totals.henanCount} | ${v.sha256.slice(0, 12)} |`).join('\n')}
` : ''}
## 「35 种 / 720」与「88 / 118」矛盾解释

先说清证据边界：本仓 \`s01-v4\` 内（源码与文档）检索不到「35 种方言 / 720 条 / 玉山 88 条」的说法，
\`S03_FEATURE_INVENTORY.md\` 写的也是 53 种。因此这几个数字只能来自仓外旧说法/旧版本/人工估算；
以下用当前源码实测逐一对账，区分「可由当前数据推出」与「推不出、只能是过期或误数」。

### 35 种：可推出，但不是当前可选种类数

- 当前 \`DIALECTS\` 共 **${t.rawDialectKeys} 种** = 非河南 ${t.nonHenanCount} 种 + 河南 ${t.henanCount} 种（全省通用 1 + 地市 18）。
- 若把河南 ${t.henanCount} 种合并算作「河南话」1 类：${t.nonHenanCount} + 1 = **35 类**，与「35 种」严丝合缝；
  差额 ${t.rawDialectKeys} − 35 = 18，正好是河南地市变体数。也就是说「35 种」要么是河南拆分前的旧计数，
  要么是按大类合并的计数；按当前 UI 下拉实际可选口径，应报 **53 种**。
- 附带提醒：河南 ${t.henanCount} 种只有 ${t.henanUniqueMaps} 份不同词库内容（多地市共用同一份，见上表哈希分组），
  全部 53 种也只有 ${t.uniqueMapContents} 份不同词库——「53 种」同样高估了实际差异度。

### 720 条：当前任何口径都推不出

与 720 最接近的当前口径是：非河南合计 ${t.nonHenanRuntime} 条、河南合并为 1 类后 ${t.nonHenanRuntime + (henanGeneric ? henanGeneric.runtime : 0)} 条、
合并后有效转换 ${(t.effectiveRt - t.henanEffective) + (henanGeneric ? henanGeneric.effectiveRt : 0)} 条、全部去重后 ${t.runtimeEntries} 条、全部有效 ${t.effectiveRt} 条、
全局唯一（键,值）对 ${t.globalUniqueKeyVal}。**没有任何一种去重/剔同形/合并河南的口径等于 720**，
且与「35 种」配对时自相矛盾：同用合并口径应为 ${t.nonHenanRuntime + (henanGeneric ? henanGeneric.runtime : 0)} 条而非 720。
结论：720 只能是更早版本的总量（之后词条有增补）或人工估算/误数，不能再用来描述当前词库；
当前应报：原始=去重后 **${t.runtimeEntries} 条**（无重复键），其中有效转换 **${t.effectiveRt} 条**、同形占位 ${t.identityRt} 条。

### 88 / 118：118 属实，88 与当前玉山差 2

- **118 属实**：河南 ${t.henanCount} 种每种恰好都是 118 条（原始=去重后，无重复键、空值）。
  但须注明：这是**每种** 118，河南合计 ${t.henanRuntime} 条；且每种含同形占位 44 条（信阳 45 条），
  真正产生转换的只有 74 条（信阳 73 条），${t.henanCount} 种仅 ${t.henanUniqueMaps} 份不同内容。
- **88 不属实（当前）**：玉山话实测 **${main.yushan.map(r => r.raw).join('/')} 条**（原始=去重后；有效转换 ${main.yushan.map(r => r.effectiveRt).join('/')}，同形 ${main.yushan.map(r => r.identityRt).join('/')}，
  distinct 方言值 ${main.yushan.map(r => r.distinctValsRt).join('/')}），全表没有任何一种方言是 88 条。
  88 比实测少 2，合理解释只有两个：旧版本玉山为 88 条、后来补了 2 条未同步说法；或人工计数漏数 2 条。
  无论哪种，当前应报 **玉山 90 条（有效 64）**，与河南每种 118 条（有效 74）对比才对齐口径。
- 同理，「88 vs 118」若被用来暗示河南词库比玉山厚实，也须打折：两者同形占比都约三成以上，
  有效条数是 64 vs 74，差距远小于标题数字给人的印象。

### 建议对外口径（一句话版）

> 方言 53 种可选（河南占 19 种、实际 11 份词库内容；按大类合并为 35 类），词条共 ${t.runtimeEntries} 条，
> 其中有效转换 ${t.effectiveRt} 条、同形占位 ${t.identityRt} 条、无空值无重复键；玉山话 90 条（有效 64），河南每种 118 条（有效 74，信阳 73）。
`;

fs.writeFileSync(OUT, md);
console.log(JSON.stringify({ src: SRC, out: OUT, totals: t, aux: main.aux,
  yushan: main.yushan.map(r => ({ key: r.key, name: r.name, raw: r.raw, runtime: r.runtime, effective: r.effectiveRt, identity: r.identityRt, dup: r.dupKeys })),
  henan: main.henan.map(r => ({ key: r.key, name: r.name, raw: r.raw, runtime: r.runtime, effective: r.effectiveRt, identity: r.identityRt, hash: r.mapHash })),
  alt, versions: versions.map(({ p, v, err }) => ({ p, err, totals: v && v.totals, yushan: v && v.yushan.map(r => [r.raw, r.runtime]) })),
}, null, 1));
