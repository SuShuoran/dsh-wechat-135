/**
 * columns.js — 专栏规范（column spec）。
 *
 * 一个专栏 = 这个栏目固定遵守的一套写作 + 排版规则。
 * agent 在合成前手动或在 plan 里写 `column`，compose 会套用这里的默认值并做校验；
 * 合成后用 wx135_lint 再扫一遍成稿，把问题在写回编辑器之前拦下来。
 *
 * 当前内置：
 *   li-xue-pi-dui  「理学π对」—— 学院优秀学生 / 保研毕业生人物专访
 *
 * 学历/栏目补充：在 COLUMNS 里加一项即可（规则写文档，不写死在代码里）。
 */

export const COLUMNS = {
  'li-xue-pi-dui': {
    id: 'li-xue-pi-dui',
    name: '理学π对',
    aliases: ['lixue-pi-dui', 'lixuepaidui', '理学π对', '理学派对', 'party'],
    genre: '人物专访 / 保研经验分享',
    /** 推送标题格式（公众号后台标题）。短句要文艺/对偶，不要直白列成果。 */
    pushTitlePattern: '理学π对 | 姓名：短句',
    pushTitleExamples: [
      '理学π对 | 唐旭：一步一个脚印，奔赴光华之路',
      '理学π对 | 韩睿智：睿揽流光穷物理，智探星曜赴研穹',
      '理学π对 | 胡金超：在迷茫中寻找坐标，在尝试中成就自我',
    ],
    /** 内文大标题：姓名 + 2 行短句（可用模板大标题槽；行数按模板来）。 */
    titleRule:
      '内文大标题 = 姓名 + 2 行短句（例：唐旭 / 一步一个脚印 / 奔赴光华之路）。'
      + '用对偶、虚实结合的话概括这个人，不要写「成果与证书」「保研经验分享」这种直白词。',
    /**
     * 个人概况（个人简介）统一格式 —— 好文（唐旭 / 韩睿智 / 胡金超）都是这一套：
     *   个人信息
     *   姓名：xxx
     *   专业班级：xxx
     *   政治面貌：xxx（可选）
     *   保研院校：xxx（或 去向/就业单位）
     *   GPA：x.xx
     *   学分成绩：xx
     *   专业排名：x/xx
     *   个人经历：一句话（学生工作 + 荣誉 + 竞赛 + 科研）
     * 不做「成绩概况 3.79 / 91 / 4/54」三栏数据卡、不做数据条。
     */
    profileHeading: '个人信息',
    profileFieldOrder: [
      '姓名', '专业班级', '政治面貌', '保研院校', 'GPA', '学分成绩', '专业排名', '个人经历',
    ],
    requiredProfile: true,
    /**
     * 分节标题（副标题）禁用词：直接出现这些词就是「直白列成果」，
     * 要换成文艺/对偶的描述句。
     */
    forbiddenHeadingWords: [
      '成果', '证书', '结果', '奖项', '获奖', '荣誉', '成绩', '排名', '简历', '概况',
    ],
    /**
     * 人物专访类固定结构（范例：唐旭 / 韩睿智 / 胡金超 / 李仡泽）。
     * 每节 = 主题小标题（可两行/对偶）+ 正文段落 / 专访问答；结尾「学长（学姐）寄语」。
     */
    structure: [
      { step: '头图 / 内文大标题', detail: '用所选模板自带头图与大标题槽；不自己生成纯色封面或深色块' },
      { step: '个人信息', detail: '统一字段（见 profileFieldOrder），普通段落样式；不做数据卡/条形图' },
      { step: '导语（可选）', detail: '一两句话概括人物；用户没给且不能写时留空' },
      { step: '分节：主题 + 正文 / 专访问答', detail: '主题小标题 4–8 字；有第二行时写对偶/解释性副题（如「深耕课业 / 稳住光电学习节奏」）；正文原文不改字' },
      { step: '学长（学姐）寄语', detail: '可选；用模板分节样式，不另造金句色块' },
      { step: '结尾 + 文字/图片来源 + 固定尾部', detail: '尾部固定；网络编辑名单替换' },
    ],
    /** 加粗规则（问答类必须统一）。 */
    boldRules: [
      '加粗只用于完整的关键短语或整句：整句问题（问：… / Q：…）整句加粗，整句结论也可以整句加粗。',
      '不要把固定短语拆开只粗一半（如「把定理背后的问题想清楚」只粗「问题想清楚」）——要么整句/整短语粗，要么都不粗。',
      '同一篇文章里同一类元素必须一致：所有问答的问题都粗，或都不粗；不能有的粗有的不粗。',
      '一段里最多加粗 1–2 处，不整段加粗。plan 里用 **完整短语** 标记，compose 会转成 <strong>。',
    ],
    imageRules: {
      /** 证书/奖状/文件类：小图，单张 ≤ 60% 宽；多张 2–3 张一行。 */
      certMaxWidthPercent: 60,
      /** 手写笔记/推导/材料截图：照常放（不超过 68% 宽是可选项，不强制）。 */
      noteMaxWidthPercent: 68,
      /** 人物照/活动照/笔记照默认规则（宽高比 ≥1.5 全宽，其余两两/三张一行）照旧。 */
      roles: ['photo', 'cert', 'note'],
      guidance: [
        '志愿者/用户给的所有图片材料都要排进去：人物照、活动现场、证书、手写笔记、材料截图……给你什么放什么，不要自己删掉笔记类图片。',
        '证书/奖状不要放大到全宽（figure 6）：用 plan images 的 role: "cert"，自动缩到 60% 或拼小图；可与奖项照片、模板背景元素组合成小图。',
        '手写笔记/推导弹药照常放（figure 7 的笔记本身是要放的）；只是不要在图片下面加说明小字（"课下推导笔记：…"这类）。想小一点可用 role: "note"，不是必须。',
        '不要加图注/小字说明——模板没有的说明文字一律不加。',
        '不要自造纯色块/渐变色块/金句条/金句卡/数据卡：figure 7 里照片下面那条蓝底白字「怀着希望旅行，比抵达终点更美好」是自己加的、不好看；引语就用模板自带样式或普通段落，背景用模板的。',
      ],
    },
    footerStyleDefault: 'blue',
  },
};

/** 归一化别称，取到专栏定义。 */
export function getColumn(id) {
  const raw = String(id == null ? '' : id).trim().toLowerCase();
  if (!raw) return null;
  if (COLUMNS[raw]) return COLUMNS[raw];
  for (const col of Object.values(COLUMNS)) {
    if ((col.aliases || []).some((a) => String(a).toLowerCase() === raw)) return col;
  }
  return null;
}

export function listColumns() {
  return Object.values(COLUMNS).map((c) => ({ id: c.id, name: c.name, genre: c.genre }));
}

const pick = (obj, keys) => {
  for (const k of keys) {
    const v = obj ? obj[k] : undefined;
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
};

/**
 * 把 plan.profile 转成「个人信息」分节，并补默认值。
 * 只往 plan 里加字段、不删用户给的字段；返回 warnings 给调用方展示。
 */
export function applyColumnDefaults(plan, columnId) {
  const col = getColumn(columnId) || (plan && plan.column ? getColumn(plan.column) : null);
  if (!col) throw new Error(`未知专栏：${columnId}`);
  const warnings = [];
  if (!plan.column) plan.column = col.id;
  if (!plan.footerStyle) plan.footerStyle = col.footerStyleDefault || 'blue';

  const sections = Array.isArray(plan.sections) ? plan.sections : (plan.sections = []);
  const hasProfileSection = () =>
    sections.some((s) => s && typeof s.heading === 'string' && /个人信息|个人简介/.test(s.heading));

  if (plan.profile && typeof plan.profile === 'object') {
    const p = plan.profile;
    const labelDestination = pick(p, ['destinationLabel']) || '保研院校';
    const lines = [];
    const name = pick(p, ['name', '姓名']);
    if (name) lines.push('姓名：' + name);
    const cls = pick(p, ['className', 'class', 'majorClass', '专业班级', '班级']);
    if (cls) lines.push('专业班级：' + cls);
    const political = pick(p, ['politicalStatus', 'political', '政治面貌']);
    if (political) lines.push('政治面貌：' + political);
    const destination = pick(p, ['destination', '保研院校', '去向']);
    if (destination) lines.push(labelDestination + '：' + destination);
    const gpa = pick(p, ['gpa', 'GPA']);
    if (gpa) lines.push('GPA：' + gpa);
    const score = pick(p, ['score', '学分成绩']);
    if (score) lines.push('学分成绩：' + score);
    const rank = pick(p, ['rank', '专业排名']);
    if (rank) lines.push('专业排名：' + rank);
    const exp = pick(p, ['experience', '个人经历']);
    if (exp) lines.push('个人经历：' + exp);

    if (lines.length) {
      const existing = sections.find((s) => s && typeof s.heading === 'string' && /个人信息|个人简介/.test(s.heading));
      if (!existing) {
        sections.unshift({ heading: col.profileHeading, paragraphs: lines });
      } else if (!Array.isArray(existing.paragraphs) || !existing.paragraphs.length) {
        existing.paragraphs = lines;
      } else {
        warnings.push('plan 里已有「个人信息」分节，未再用 plan.profile 覆盖它的段落');
      }
    } else {
      warnings.push('plan.profile 里没有可用的字段（姓名/专业班级/保研院校/GPA/学分成绩/专业排名/个人经历），没有生成个人信息');
    }
  }

  if (col.requiredProfile && !hasProfileSection()) {
    warnings.push('缺少「个人信息」分节：请提供 plan.profile，或自己按专栏格式写一个 heading=个人信息 的分节（姓名/专业班级/保研院校/GPA/学分成绩/专业排名/个人经历）');
  }

  for (const s of sections) {
    if (!s || typeof s.heading !== 'string') continue;
    const hit = (col.forbiddenHeadingWords || []).find((w) => s.heading.includes(w));
    if (hit) {
      warnings.push(`分节标题「${s.heading}」含直白词「${hit}」：专栏要求用文艺/对偶的描述句，不要直白列成果（例如「深耕课业 / 稳住光电学习节奏」）`);
    }
  }

  return { column: col, warnings };
}

/** 推送标题提醒（不强制替换用户给的标题，只给建议）。 */
export function columnTitleHint(plan, columnId) {
  const col = getColumn(columnId) || (plan && plan.column ? getColumn(plan.column) : null);
  if (!col) return '';
  const name = pick(plan && plan.profile, ['name', '姓名']) || pick(plan, ['name']) || '姓名';
  return `推送标题（后台）建议格式：${col.pushTitlePattern.replace('姓名', name)}；内文大标题按 plan.title[]。`;
}
