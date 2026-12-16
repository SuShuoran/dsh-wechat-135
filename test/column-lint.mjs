/**
 * column-lint.mjs — 专栏规范 + 成稿体检的离线回归（无需浏览器、无需 DSH）。
 * 用 2026-12「理学π对·徐启航」暴露的问题做反例，确保 lint 能拦住：
 * 新色块 / 小字 / 大证书 / 加粗断句 / 问答加粗不一致 / 直白副标题 / 缺个人信息 / undefined。
 */
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (rel) => import(pathToFileURL(join(root, rel)).href);
const { applyColumnDefaults, getColumn, listColumns } = await load('src/core/columns.js');
const { lintArticleHtml } = await load('src/core/lint.js');

// 1) 专栏定义 + 别称
const col = getColumn('理学派对');
assert.equal(col && col.id, 'li-xue-pi-dui');
assert.ok(col.pushTitlePattern.includes('理学π对'));
assert.ok(listColumns().some((c) => c.id === 'li-xue-pi-dui'));
console.log('PASS  专栏定义与别称');

// 2) profile → 个人信息分节（统一字段）
{
  const plan = {
    title: ['一步一个脚印', '奔赴光华之路'],
    profile: {
      name: '唐旭', className: '光电2301', destination: '复旦大学',
      gpa: '3.85', score: '91', rank: '4/62', experience: '曾担任理学院融媒体部志愿者…',
    },
    sections: [
      { heading: '三年：成果与证书', paragraphs: ['…'] },
      { heading: '深耕课业', subheading: '稳住光电学习节奏', paragraphs: ['…'] },
    ],
  };
  const r = applyColumnDefaults(plan, 'li-xue-pi-dui');
  assert.equal(plan.sections[0].heading, '个人信息');
  assert.deepEqual(plan.sections[0].paragraphs, [
    '姓名：唐旭', '专业班级：光电2301', '保研院校：复旦大学',
    'GPA：3.85', '学分成绩：91', '专业排名：4/62', '个人经历：曾担任理学院融媒体部志愿者…',
  ]);
  assert.equal(plan.column, 'li-xue-pi-dui');
  assert.ok(r.warnings.some((w) => w.includes('成果')), '应提示直白副标题');
  assert.ok(!r.warnings.some((w) => w.includes('缺少「个人信息」')), '已生成个人信息，不应再报缺失');
  console.log('PASS  profile → 个人信息分节 + 副标题禁用词提醒');
}

// 3) lint 反例（对应 8 条问题）
const frame = '<section style="background-color:#ffffff;"><section style="background-color:#f8f4e6;"><p>模板</p></section></section>';
const bad = [
  '<section style="background-color:#176cc3;color:#fff;"><p>三年：成果与证书</p></section>',           // 新色块 + 直白副标题
  '<p style="font-size:11px;">课下推导笔记：从映射与基数，到 Lebesgue 积分</p>',                         // 小字
  '<img src="x" alt="荣誉证书" data-ratio="1.08" style="width:100%;" />',                                // 大证书
  '<p>把定理背后的<strong>问题想清楚</strong></p>',                                                       // 加粗断句
  '<p>问：第一题？</p><p>问：第二题？</p>',                                                              // 问答加粗不一致（需要一粗一不粗）
  '<p>问：<strong>第一题？</strong></p>',
  '<img src="y" title="undefined" style="width:60%;" />',                                                // undefined
  '<p>这里有 **没转换的标记** </p>',                                                                      // ** 残留
  '<section style="background:linear-gradient(90deg,#176cc3,#3a8ee6);"><p>“怀着希望旅行，比抵达终点更美好”</p></section>', // 自造金句条
].join('');
const r = lintArticleHtml(bad, { frameHtml: frame, column: 'li-xue-pi-dui' });
const rules = new Set(r.issues.map((i) => i.rule));
for (const need of ['custom-color', 'small-text', 'big-image', 'bold-split', 'qa-bold', 'undefined', 'bold-markup', 'column-heading', 'column-profile', 'quote-block']) {
  assert.ok(rules.has(need), `lint 应报 ${need}，实际：${[...rules].join(', ')}`);
}
assert.equal(r.ok, false, '有 error 时 ok 应为 false（这里缺个人信息）');
console.log('PASS  lint 拦住：色块 / 小字 / 大证书 / 加粗断句 / 问答不一致 / undefined / ** / 直白标题 / 缺个人信息');

// 4) 合格样例不应误报 error（只有 warn 或没有）
const good = [
  '<section style="background-color:#ffffff;">',
  '<p><strong>个人信息</strong></p>',
  '<p>姓名：唐旭</p><p>专业班级：光电2301</p><p>保研院校：复旦大学</p><p>GPA：3.85</p>',
  '<p>学分成绩：91</p><p>专业排名：4/62</p><p>个人经历：曾担任理学院融媒体部志愿者…</p>',
  '<section><p><strong>深耕课业</strong></p><p><strong>稳住光电学习节奏</strong></p></section>',
  '<p>正在听讲。</p>',
  '<p>问：<strong>你的学习方法和习惯是什么？</strong></p><p>答：紧跟老师思路。</p>',
  '<img src="z" alt="活动现场" data-ratio="0.66" style="width:100%;" />',
  '<img src="c" alt="荣誉证书" data-ratio="1.2" style="width:60%;" />',
  '</section>',
].join('');
const g = lintArticleHtml(good, { frameHtml: frame, column: 'li-xue-pi-dui' });
assert.equal(g.ok, true, `合格样例不应 error：${JSON.stringify(g.issues)}`);
assert.equal(g.issues.filter((i) => i.level === 'error').length, 0);
console.log('PASS  合格样例无 error');

console.log('\n全部通过（专栏规范 + 成稿体检离线回归）。');
