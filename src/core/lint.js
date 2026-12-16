/**
 * lint.js — 成稿体检（合成后、写回编辑器前跑一遍）。
 *
 * 目的：把 2026-12「理学π对·徐启航」这篇暴露出来的问题变成可机械检查的规则，
 * 不再靠人肉记忆：
 *   1. 模板里没有的纯色块 / 渐变色块（自创的蓝底封面、金句卡、数据卡……）
 *   2. 小字说明 / 图注（≤12px 的小字）
 *   3. 证书 / 近方图被拉成全宽大图
 *   4. 加粗断句：只粗固定短语的后半句；同一篇问答加粗不一致；整段加粗
 *   5. 分节标题直白列成果（成果/证书/结果/荣誉/奖项/成绩/排名……）
 *   6. 占位符 / ** 标记 / undefined 残留
 *   7. 专栏要求「个人信息」块缺失
 *
 * 只读 HTML 文本，不需要浏览器；解析是正则级别的，宁可提示也别漏掉。
 */
import { getColumn } from './columns.js';

const FUNC_WORDS = new Set(['的', '地', '得', '把', '将', '被', '在', '对', '于', '与', '和', '及', '或', '给', '为', '向', '从', '到']);

export function stripTags(html) {
  return String(html == null ? '' : html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function canonColor(raw) {
  let v = String(raw || '').trim().toLowerCase().replace(/\s+/g, '');
  if (!v || /^(transparent|none|inherit|initial|unset|currentcolor|auto)$/.test(v)) return '';
  let m = /^#([0-9a-f]{3})$/.exec(v);
  if (m) {
    const h = m[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)].join(',');
  }
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(v);
  if (m) {
    const h = m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)].join(',');
  }
  m = /^rgba?\(([0-9.]+)[, ]+([0-9.]+)[, ]+([0-9.]+)(?:[,/ ]+([0-9.]+))?\)$/.exec(v);
  if (m) {
    if (m[4] !== undefined && Number(m[4]) === 0) return '';
    return [Number(m[1]), Number(m[2]), Number(m[3])].join(',');
  }
  return '';
}

/** 收集 background/background-color 里的纯色（不算渐变/图片）。 */
function solidColors(html) {
  const out = [];
  const re = /background(?:-color)?\s*:\s*([^;"'}]+)/gi;
  let m;
  while ((m = re.exec(html))) {
    const raw = m[1].trim();
    if (/gradient|url\(|transparent|none|inherit|initial/i.test(raw)) continue;
    const canon = canonColor(raw);
    if (canon) out.push({ raw, canon, index: m.index });
  }
  return out;
}

const countGradient = (html) => (String(html).match(/(?:linear|radial)-gradient\s*\(/gi) || []).length;

function aroundText(html, index, span = 40) {
  const seg = html.slice(Math.max(0, index - 160), index + 160);
  return stripTags(seg).slice(0, span);
}

/**
 * @param {string} input 合成后的整篇 HTML
 * @param {{frameHtml?:string, column?:string|object}} opts
 */
export function lintArticleHtml(input, opts = {}) {
  const rawHtml = String(input == null ? '' : input);
  const frameHtml = String(opts.frameHtml == null ? '' : opts.frameHtml);
  const issues = [];
  const add = (level, rule, message, detail) => {
    const msg = String(message || '').trim();
    if (issues.some((i) => i.rule === rule && i.message === msg)) return;
    issues.push({ level, rule, message: msg, detail: detail == null ? undefined : String(detail).slice(0, 200) });
  };

  // 固定尾部（数小理/二维码/四审署名）不参与软性检查：小字、加粗、图片等规则只管正文
  // 两个尾部样式开头分别是「别着急走开」「别急着走开」
  let footerAt = -1;
  for (const marker of ['别着急走开', '别急着走开', '数小理携权益小信箱']) {
    const at = rawHtml.indexOf(marker);
    if (at > 0) footerAt = footerAt > 0 ? Math.min(footerAt, at) : at;
  }
  const html = footerAt > 0 ? rawHtml.slice(0, footerAt) : rawHtml;
  const stats = { customColors: 0, newGradients: 0, smallTexts: 0, bigImages: 0, strongs: 0 };

  // 1) 占位符 / undefined / 未转换的 ** 
  const slots = html.match(/【(?:大标题|小标题|编号|正文|活动照片|标题)】/g) || [];
  if (slots.length) add('error', 'placeholder', `还有 ${slots.length} 处槽位占位符没填：${[...new Set(slots)].join(' ')}`);
  if (/data-wx135-slot\s*=/.test(html)) add('warn', 'slot-attr', '正文里还残留 data-wx135-slot 属性');
  if (/(?:title|alt)\s*=\s*["']undefined["']/i.test(html) || />\s*undefined\s*</i.test(html)) {
    add('error', 'undefined', '出现 undefined（图片 title/alt 或占位符没清干净）');
  }
  if (/\*\*[^*\n]{1,80}\*\*/.test(stripTags(html))) {
    add('error', 'bold-markup', '正文里还留着 **加粗标记**（应成对使用，compose 会自动转成 <strong>）');
  }

  // 2) 模板里没有的纯色块 / 渐变色块
  const artColors = solidColors(html);
  if (frameHtml) {
    const frameSet = new Set(solidColors(frameHtml).map((c) => c.canon));
    const extra = artColors.filter((c) => !frameSet.has(c.canon));
    stats.customColors = extra.length;
    if (extra.length) {
      const counts = new Map();
      for (const c of extra) counts.set(c.canon, (counts.get(c.canon) || 0) + 1);
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
        .map(([canon, n]) => `rgb(${canon})×${n}`).join('、');
      add('warn', 'custom-color',
        `发现模板里没有的新色块/底色 ${extra.length} 处（${top}）：不要自创纯色/渐变色块，改用所选模板自带的背景与卡片`,
        aroundText(html, extra[0].index));
    }
    const artGrad = countGradient(html);
    const frameGrad = countGradient(frameHtml);
    if (artGrad > frameGrad) {
      // 克隆模板分节会让渐变数量变多（这是模板自带的渐变），所以比较「渐变集合」而不是数量
      const gradSet = (h) => new Set(
        [...h.matchAll(/background(?:-color)?\s*:\s*([^;"'}]+)/gi)]
          .map((m) => m[1].replace(/\s+/g, '').trim().toLowerCase())
          .filter((v) => /gradient/.test(v)),
      );
      const frameGrads = gradSet(frameHtml);
      const extraGrads = [...gradSet(html)].filter((g) => !frameGrads.has(g));
      if (extraGrads.length) {
        stats.newGradients = extraGrads.length;
        add('warn', 'custom-gradient', `发现模板里没有的新渐变块 ${extraGrads.length} 种：渐变也属于模板设计，不要自己加`);
      }
    }
  }

  // 3) 小字说明 / 图注（≤12px）
  {
    const re = /<(p|span|section)\b[^>]*style="[^"]*font-size\s*:\s*([0-9.]+)px[^"]*"[^>]*>([\s\S]*?)<\/\1>/gi;
    const seen = new Set();
    let m;
    while ((m = re.exec(html))) {
      const size = Number(m[2]);
      if (!(size > 0 && size <= 12.5)) continue;
      const text = stripTags(m[3]);
      if (text.length < 4 || text.length > 80) continue;
      if (seen.has(text)) continue;
      seen.add(text);
      stats.smallTexts += 1;
      add('warn', 'small-text', `小字说明（${size}px）：「${text.slice(0, 36)}」——不要加图注/小字说明，模板没有的文字不要加`);
    }
  }

  // 4) 证书 / 近方图被拉大（模板自带的图不算；我们的 compose 输出自带宽度）
  {
    const frameSrcs = new Set([...frameHtml.matchAll(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]));
    const imgRe = /<img\b[^>]*>/gi;
    let m;
    while ((m = imgRe.exec(html))) {
      const tag = m[0];
      const src = (/src\s*=\s*["']([^"']+)["']/.exec(tag) || [])[1] || '';
      if (src && frameSrcs.has(src)) continue; // 模板自带装饰图
      const wMatch = /width\s*:\s*([0-9.]+)%/.exec(tag);
      const pct = wMatch ? Number(wMatch[1]) : 0;
      const dr = /data-ratio\s*=\s*["']([0-9.]+)["']/.exec(tag);
      const hOverW = dr ? Number(dr[1]) : 0;
      const label = (/alt\s*=\s*["']([^"']+)["']/.exec(tag) || [])[1] || (/title\s*=\s*["']([^"']+)["']/.exec(tag) || [])[1] || '';
      const looksCert = /证书|奖状|荣誉|证明|立项|结题/.test(label);
      if (pct >= 85 && ((hOverW > 0.66) || looksCert)) {
        stats.bigImages += 1;
        add('warn', 'big-image', `图看起来是证书/近方图却被拉成全宽（宽 ${pct}%${hOverW ? `，高/宽 ${hOverW}` : ''}${label ? `，${label}` : ''}）：证书类图应 ≤60% 宽，或几张拼成小图（plan images 加 role: "cert"）`);
      } else if (looksCert && pct >= 70) {
        stats.bigImages += 1;
        add('warn', 'big-image', `证书类图（${label}）宽 ${pct}% 偏大：证书类应 ≤60% 宽（role: "cert"）`);
      }
    }
  }

  // 5) 加粗规则
  {
    const strongTexts = [...html.matchAll(/<strong\b[^>]*>([\s\S]*?)<\/strong>/gi)].map((x) => stripTags(x[1])).filter(Boolean);
    stats.strongs = strongTexts.length;
    // 5a) 只粗了固定短语后半句（允许中间/strong 内部隔着 span 等标签）
    {
      const re = /([\u4e00-\u9fff])(?:<[^>]+>|\s|&nbsp;){0,12}<strong\b[^>]*>(?:<[^>]+>|\s|&nbsp;){0,8}([\u4e00-\u9fff])/g;
      let m;
      let flagged = 0;
      while ((m = re.exec(html)) && flagged < 3) {
        if (!FUNC_WORDS.has(m[1])) continue;
        const after = html.slice(m.index);
        const strongStart = after.indexOf('<strong');
        const seg = strongStart >= 0 ? after.slice(strongStart) : after;
        const boldText = (stripTags(seg.replace(/^<strong\b[^>]*>/i, '').split('</strong>')[0]) || '').slice(0, 24);
        flagged += 1;
        add('warn', 'bold-split', `加粗从「${m[1]}」后面开始（…${m[1]}【粗体：${boldText}】）：像是只粗了短语后半，请把整句/整短语一起加粗，或都不加粗`);
      }
    }
    // 5b) 段落级检查
    {
      const pRe = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
      let m;
      let qBold = 0;
      let qPlain = 0;
      while ((m = pRe.exec(html))) {
        const inner = m[1];
        const text = stripTags(inner);
        if (!text) continue;
        const strongs = [...inner.matchAll(/<strong\b[^>]*>([\s\S]*?)<\/strong>/gi)].map((x) => stripTags(x[1])).filter(Boolean);
        if (strongs.length) {
          const strongLen = strongs.reduce((n, s) => n + s.length, 0);
          // 短段落里一整句金句加粗是合理的（只要不是整段无重点）；长段落才要求「最多 1–2 处」
          if (text.length > 28 && strongLen / text.length > 0.6) {
            add('warn', 'bold-paragraph', `大半段加粗：「${text.slice(0, 40)}」——一段最多加粗 1–2 处关键短语`);
          }
        }
        if (/^(?:问|Q|【问】|问题)[：:]\s*/i.test(text)) {
          if (strongs.length) qBold += 1; else qPlain += 1;
        }
      }
      if (qBold && qPlain) {
        add('warn', 'qa-bold', `问答加粗不一致：${qBold} 个问句加粗了、${qPlain} 个没加粗——同一类元素要么都粗、要么都不粗`);
      }
    }
  }

  // 5.5) 自造纯色/渐变文字条（金句条、标签条）——图 7 那种蓝底白字引语
  {
    // 找带背景（solid/gradient）且里面只有一段短引语（带引号）的块；模板自带的不算
    const framePlain = stripTags(frameHtml);
    const blockRe = /<section\b[^>]*style="[^"]*(?:background(?:-color)?|linear-gradient|radial-gradient)[^"]*"[^>]*>([\s\S]{0,600}?)<\/section>/gi;
    let m;
    let flagged = 0;
    while ((m = blockRe.exec(html)) && flagged < 3) {
      const inner = m[1];
      if (/<img\b/i.test(inner)) continue; // 有图的不算文字条
      const text = stripTags(inner);
      if (text.length < 5 || text.length > 60) continue;
      if (!/[“”"「」『』]/.test(text)) continue; // 只查引语类
      if (framePlain && framePlain.includes(text)) continue; // 模板自带的引语
      flagged += 1;
      add('warn', 'quote-block', `疑似自造色底文字条/金句条（「${text.slice(0, 36)}」）：引语用模板自带样式或普通段落，不要自己加纯色/渐变底条`);
    }
  }

  // 6) 专栏规则
  {
    const colOpt = opts.column && typeof opts.column === 'object' ? opts.column : getColumn(opts.column || '');
    if (colOpt) {
      const plain = stripTags(html);
      if (colOpt.requiredProfile && !/个人信息|个人简介/.test(plain)) {
        add('error', 'column-profile', `专栏「${colOpt.name}」缺少「个人信息」块：统一写 个人信息 + 姓名/专业班级/保研院校/GPA/学分成绩/专业排名/个人经历`);
      }
      const words = colOpt.forbiddenHeadingWords || [];
      if (words.length) {
        const textRuns = [...html.matchAll(/>([^<>]{2,26}?)</g)].map((x) => stripTags(x[1])).filter((t) => t && t.length >= 2 && t.length <= 26);
        const flagged = new Set();
        const fieldLabelRe = /^(?:姓名|专业班级|政治面貌|保研院校|去向|GPA|学分成绩|专业排名|个人经历)\s*[：:]/;
        for (const t of textRuns) {
          if (/[。，；！？,.!?]/.test(t)) continue;
          if (fieldLabelRe.test(t)) continue; // 个人信息块的字段名是专栏统一格式，不算直白副标题
          const hit = words.find((w) => t.includes(w));
          if (hit && !flagged.has(t)) {
            flagged.add(t);
            add('warn', 'column-heading', `标题/小标题出现直白词「${hit}」：「${t}」——专栏要求文艺/对偶的概述句（如「深耕课业 / 稳住光电学习节奏」），不要直白列成果`);
          }
          if (flagged.size >= 4) break;
        }
      }
    }
  }

  const errorCount = issues.filter((i) => i.level === 'error').length;
  const warnCount = issues.filter((i) => i.level === 'warn').length;
  return { ok: errorCount === 0, errorCount, warnCount, issues, stats };
}

/** 给工具输出用的一小段可读报告。 */
export function formatLintReport(result) {
  if (!result) return '';
  const { ok, issues, errorCount, warnCount } = result;
  if (!issues || !issues.length) return 'lint：通过（没有发现占位符/小字/大证书/加粗/纯色块/个人信息问题）';
  const lines = [`lint：${ok ? '通过（有提醒）' : '未通过'} — error ${errorCount} / warn ${warnCount}`];
  for (const it of issues.slice(0, 20)) {
    lines.push(`  [${it.level}] ${it.rule}: ${it.message}${it.detail ? `  ← ${it.detail}` : ''}`);
  }
  if (issues.length > 20) lines.push(`  …… 还有 ${issues.length - 20} 条`);
  return lines.join('\n');
}
