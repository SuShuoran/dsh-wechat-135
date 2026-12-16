# dsh-wechat-135 — 在 135 编辑器里生产公众号推文

[![CI](https://github.com/SuShuoran/dsh-wechat-135/actions/workflows/ci.yml/badge.svg)](https://github.com/SuShuoran/dsh-wechat-135/actions/workflows/ci.yml)

> **本仓库面向西北农林科技大学理学院 融媒体部 / 同学内部共享**。
> 里面包含学院公众号「理学新苑」的固定尾部样式与四审署名，请不要外传或用于其他公众号。

给 DSH（DeepSeek Harness）用的插件（v0.5.0）：把「135 编辑器 + 微信公众号排版」这条链路变成
agent 可调用的工具。不依赖任何 npm 包，浏览器操作全部走本机 Chrome DevTools Protocol（CDP）。

> 为什么不是「135 编辑器插件」：135 的开放平台是让企业把 135 编辑器**嵌进自家系统**
> （企业插件 / 外部调用 / 用户互联），没有面向 135editor.com 页面的第三方插件入口。
> 所以本插件的形态是：**你/制作者照旧在 135 里选模板，agent 通过调试通道去读写它**。

## 给同学的安装 / 使用

需要：Windows + Node.js 20+ + [DSH](https://github.com/deepseek-ai)（或直接用仓库里的 CLI 脚本）。

1. **登录 135**：双击 `scripts/launch-debug-browser.cmd`，在打开的 Edge 窗口里扫码登录 135 账号。
   （这个窗口要一直开着；登录态存在独立 profile `%USERPROFILE%\.dsh\wechat-135\browser`，只登一次）
2. **装进 DSH**：把本目录放到工作区，然后用 `plugin_manager install_bundle`（target=本目录绝对路径）；
   重启 DSH 后 agent 就有 12 个 `wx135_*` 工具。
3. **不想装 DSH 也能用**：直接跑 CLI，例如
   `node bin/wx135.mjs status`、`node bin/wx135.mjs read --save`、`node bin/wx135.mjs analyze`。
4. 完整排版流程见 [WORKFLOW.md](./WORKFLOW.md)。

## 已实现的工具（12 个）

| 工具 | 作用 | 关键点 |
|---|---|---|
| `wx135_status` | 检查浏览器调试端口、标签页、编辑器正文状态 | 端口没起会自动拉起专用 Edge（独立 profile，135 只登录一次） |
| `wx135_read` | 读正文摘要（字数/图片数/section 平衡/首尾文字），可落盘备份 | 改稿前先读一次 |
| `wx135_shot` | 把编辑器正文 / 页面 / 视口截成分屏 PNG | 430 宽 × 1400 高逐屏滚，避免长图截图失败 |
| `wx135_eval` | 在指定标签页执行 JS | 排查/取数用，**写正文请走 `wx135_write`** |
| `wx135_write` | 把本地 HTML 文件整体写入正文 | **先自动备份**，写完立即回读校验 |
| `wx135_template` | 模板解析 / 清空（analyze / clean） | 见下节 |
| `wx135_save` | 点「快速保存」/「保存同步」 | 监听网络请求确认保存真的发出去了 |
| `wx135_preview` | 打开「预览分享」取临时预览地址 + 二维码地址 | 约 1 小时有效 |
| `wx135_upload` | 本地图片上传到 135 图床 | 返回 bexp URL（带时效，尽快写回） |
| `wx135_compose` | **排版合成**：框架 + plan.json → 整篇 article.html | 自动传图、填文字、排图片、拼固定尾部；支持专栏规范；自动跑 lint；不写编辑器 |
| `wx135_lint` | **成稿体检**：占位符/undefined、模板外新色块、小字、大证书、加粗断句、问答不一致、直白副标题、缺个人信息 | 写回前跑；传 frame 才能查出模板外新色块 |
| `wx135_finish` | 快速保存 + 预览链接 + 预览二维码 PNG | 按需用（默认只要求保存文章） |

> 完整流程见 [WORKFLOW.md](./WORKFLOW.md)；plan.json 格式见那里第 3 节。

## 模板解析 / 清空怎么做的

1. **analyze**：在编辑器页面的真实 DOM 里解剖模板
   - 顶层块结构、section 开闭是否平衡、SVG / 绝对定位布局数量
   - 文字叶子清单 + 字号/颜色/行距画像（套版按这个画像还原文字样式）
   - **标题可编辑性**（≥20px 文字叶数量）：为 0 说明大标题是图片/图形，换标题得换图，
     这种模板不适合"一篇模板反复写不同标题"的工作流，会直接提示换模板
   - 图片清单：素材域名（`bcn.135editor.com` 装饰素材 / `bexp.135editor.com` 上传图 / mmbiz 图床）、
     原始尺寸、渲染尺寸、格式，并给一个「实拍候选」初判
   - **图片总览图**（`images-atlas.png`）：把所有图片渲染成带 `#序号` 的拼图。
     135 模板里的示例模特照和装饰图在同一个素材域名下，**必须目视确认**再决定删哪些。
2. **clean**：把正文 HTML 复制到**沙箱标签页**里清理（不碰编辑器）
   - 实拍图 → **不可见锚点**（compose 时填新图；视觉上等于删干净）
   - 文字 → 按**角色语义**换槽位占位符（见下节「槽位语义」）
   - 模板自带的尾部（END/网络编辑/数小理…）→ 删掉，后面拼固定尾部
   - 装饰图、标题条、SVG 手工布局、section 骨架全部保留
   - 输出：`frame.html` + `slots.json`（每个槽位的角色/字号/原位文字/所在块）+ 槽位统计 + 逐屏截图
3. 清空结果满意后，用 `wx135_write` 把合成好的 `article.html` 写回编辑器（自动备份）。

## 槽位语义（rules v2）

clean 不再"按字号一刀切"，而是把文字叶子判成 6 类角色（`src/core/roles.js`）：

| 角色 | 含义 | clean 处理 | compose 行为 |
|---|---|---|---|
| `title` | 大标题（通常 ≥22px） | 换 `【大标题】` | 填 `plan.title[]` |
| `subtitle` | 分节标题（每节一块） | 换 `【小标题】` | **分节锚点**：填 `sections[].heading` |
| `subhead` | 块内小标题（同块里成排出现） | 换 `【小标题】` | 填 `sections[].subsections[].heading` |
| `label` | 编号 / 英文副标（`壹`、`01`、`PART.01`、`SAMPLE TITLE`） | 换 `【编号】` | 填 `sections[].label`；没给就清空 |
| `decor` | **装饰文字**（模板自带标语、多节重复、荧光笔高亮条） | 默认**置空**（`decorPolicy=empty`） | **不参与内容填充** |
| `text` | 正文 | 换 `【正文】` | 填 `sections[].paragraphs[]` |

判定依据：形状（字号/字重/对齐/是否有彩色底）+ 语义（英文、序号）+ 统计（同句出现 ≥2 次 → decor）
+ 结构（同一顶层块里 ≥2 个 subtitle → 降级 subhead）。

> 为什么要有 `decor`：模板里常有"每节一句固定标语"（如「蓄力启航，奔赴新章」）坐在高亮条里。
> 旧规则把它当正文，填内容后变成高亮条里一句莫名其妙的业务文案——这是 v0.4.0 修的主要问题。

`decorPolicy`：`empty`（默认，留样式空壳）/ `keep`（保留原文）/ `remove`（整段删掉）。

模板能不能自动套版，看 analyze 报告里的「槽位角色预测」与「compose 预期分节数」即可；
改判定规则后跑 `npm run calibrate -- <模板.html> --clean --compose` 做离线校准（不碰编辑器）。

## 专栏：理学π对（v0.5.0）

固定栏目规则收在 [columns/li-xue-pi-dui.md](./columns/li-xue-pi-dui.md)（代码里对应 `src/core/columns.js`）。
plan 里写 `"column": "li-xue-pi-dui"`（或 compose 传 `column=li-xue-pi-dui`）就会：

- **个人信息统一**：`plan.profile`（姓名/专业班级/政治面貌/保研院校/GPA/学分成绩/专业排名/个人经历）
  自动变成第一节 `个人信息`；不做三栏数据卡
- **副标题禁用词**：分节标题出现「成果/证书/结果/奖项/荣誉/成绩/排名/简历/概况」会提醒改写成文艺/对偶的概述句
- **推送标题格式提醒**：`理学π对 | 姓名：短句`
- **图片规则**：`images: [{url, role: "cert"}]` 证书类 ≤60% 宽、多张拼小图；`role: "note"` 笔记可选缩小到 ≤68%；
  志愿者给的图（含手写笔记）都要排进去，只是笔记下面不加小字
- **正文加粗**：`**整短语/整句**` → `<strong>`；不能只粗固定短语后半句，问答统一加粗
- **成稿体检**：合成后自动跑 `lint`（`outDir/lint.json`），可单独调 `wx135_lint`

## 排版规则（v0.5.0）

合成时按这些规则自动处理（详见 [WORKFLOW.md](./WORKFLOW.md) 第 3 节）：

- **正文**：14px / 行距 1.75 / 字距 2px / 首行缩进 2em；深色底自动换白字（可用 `plan.textColor` 覆盖）
- **标题**：内文大标题按模板槽位填；模板有"编号槽位"时 `sections[].label`（`PART.01`/`01`/`一、`）自动填；
  两行式分节标题第二行用 `sections[].subheading`（填模板 `subhead` 槽位）
- **二级标题**：`subsections[].heading` **复用模板自带的分节标题样式**（同字体/颜色/字重，字号约 0.78 倍、无缩进），不另造样式
- **加粗**：段落里 `**…**` → `<strong>`；只粗完整短语/整句；问答同类一致（见专栏手册）
- **图片**：宽高比 ≥1.5（合影/全景）单张全宽；3 张竖图一行三张；其余两两一行；落单 92%；
  `role: "cert"` ≤60% / `role: "note"` ≤68%（可选）/ 多张并排；志愿者给的图（含手写笔记）都排进去
- **图注/小字**：不加（v0.3.1 起去掉图注；任何 ≤12px 说明小字都不要加）
- **条目**：`sections[].items` 自动编号（通知/须知类）；`subsections` 里也可跟条目
- **结构自适应**：模板分节不够时克隆最后一节，多了整段删除
- **视觉兜底（v0.4.2）**：文字直接压在有纹理/图案/照片的底上时，套同色系实色框
  （`assets/snippets/solid-plate.html`）；删图后版面出现大片空白时，补一条主题色细分割线
  （`assets/snippets/divider.html`）。规则细节见 [WORKFLOW.md](./WORKFLOW.md) §4.5
- **成稿体检（v0.5.0）**：`wx135_lint` / compose 自动 lint —— 未填占位符、undefined、模板外纯色/渐变色块、
  自造色底金句条（quote-block）、小字、证书大图、加粗断句、问答加粗不一致、直白副标题、缺个人信息

四种常见体裁（活动预告 / 活动回顾 / 通知须知 / 人物专访·理学π对）的结构模板见 WORKFLOW.md。

## 数据目录

默认 `$DSH_HOME/wechat-135/`（Windows 即 `C:\Users\<你>\.dsh\wechat-135\`）：

```
browser/    专用浏览器 profile（135 登录态）
backups/    每次写编辑器前的正文备份（xxx_LATEST.html 是最新一份）
out/        截图、分析报告、清空后的 frame.html
```

环境变量覆盖：`WX135_CDP_HOST`（默认 `http://127.0.0.1:9333`）、`WX135_DATA_DIR`、
`WX135_PROFILE_DIR`、`WX135_BROWSER_PATH`。

## 本地开发 / 自测（不用装进 DSH）

```powershell
cd <本仓库目录>
node bin\wx135.mjs status
node bin\wx135.mjs read --save
node bin\wx135.mjs analyze
node bin\wx135.mjs shot --mode editor --max 6
node bin\wx135.mjs demo <某个模板.html> --out <输出目录>
node bin\wx135.mjs lint <article.html> --frame <frame.html> --column li-xue-pi-dui
node bin\wx135.mjs columns
```

`demo` 会把模板灌进沙箱页，跑「分析 → 清空 → 前后截图」，用来验证清空逻辑。

## 固定尾部（`assets/`）

- `footer-red.html`：红金延安风（从已发布的延安行文章提取）
- `footer-blue.html`：蓝白通用风（从编辑器草稿提取）
- 文案、权益小信箱/数小理树洞二维码、END、理学院、四审署名都在里面；
  只有「网络编辑」名单用 `{{NETWORK_EDITORS}}` 占位，合成时替换。
- 新增样式：从同类已发布文章里把尾部块（数小理文案 + 二维码 + END + 署名）提取出来，
  存成 `assets/footer-<名字>.html` 即可；`listFooterStyles()` 会自动发现。

## 135 编辑器的接口事实（踩坑记录）

- 正文在 UEditor iframe（`#ueditor_1`）里；`UE.getEditor('ueditor_1').setContent()` 返回成功但**什么都不写**，
  必须直接写 `iframe.contentDocument.body.innerHTML` 再派发 `input` 事件。
- 保存是 `POST /wx_msgs/save/<msgId>`；保存按钮常被 `.modal-backdrop` 遮挡，要先清遮罩再用**物理鼠标事件**点。
- 预览地址只在打开「预览分享」面板后生成：`img[src*="/tools/qrcode"]` 的 `uri=` 参数就是预览 URL。
- 多标签页很常见：**必须按内容特征选标签页**，写完回读校验。

## 安全红线

1. 写编辑器前必备份（`wx135_write` 已内置），改稿优先生成新文件再整段写。
2. 模板里的装饰图不能按 URL 猜——先看总览图。
3. 清空/套版默认在沙箱页做，**绝不直接改用户正在编辑的正文**。
4. 内容纪律：只用用户给的稿子和图片，不编造数字、电话、承诺。

## 安装进 DSH 之后怎么验证

- 新开一个会话/重启 DSH 后 agent 就有 11 个 `wx135_*` 工具（会话开场时工具表已定，旧会话看不到新工具是正常的）。
- 加载结果会写到 `~/.dsh/wechat-135/plugin-load.json`（`ok` + 工具名列表），出问题先看它。
- 改了插件源码后 dev 流程：`plugin_manager` 关掉再打开 bundle（不需要重启）；**替换已安装包**才需要重启。

## 自测

```powershell
cd <本仓库目录>
node test\roles.mjs        # 槽位角色规则离线回归
node test\column-lint.mjs  # 「理学π对」专栏规范 + 成稿体检离线回归
node test\syntax.mjs       # 12 个工具形状 + apply 注册 + plugin-load.json
node test\smoke.mjs        # 真浏览器端到端
```

覆盖：12 个工具定义形状 → `apply(ctx)` 真实注册链路（`test/fake-dsh-tools.mjs` 替身）→
`plugin-load.json` → 真浏览器上的 `wx135_status` / `wx135_read` / 备份落盘。

## v0.1 实测（2026-11-14）

- 环境：135 账号已登录；`wx135_status` 能识别标签页里的编辑器，并读到当前草稿的字数/图片数/section 平衡。
- 模板清空演示（开发期做过：拿一套带示例模特照的 135 模板，analyze 生成图片序号总览，
  人工挑出示例照片 → clean 后照片变占位、文字变【大标题】/【小标题】/【正文】槽位，
  section 保持平衡、装饰与 SVG 手工头图全部保留；截图未随仓库提供）。
- 图片自动分类保守策略已验证：`bcn.135editor.com` 的示例照片不会被自动删（会误删装饰），
  所以流程是「出总览图 → 人工/agent 确认 → 按 index 删」，`bexp.135editor.com`（上传图）与 mmbiz 图床会高置信度命中。

## v0.2 实测（2026-11-14 夜）

- `wx135_upload`：本地图上传 135 图床成功（解析 135 的 `postMessage` 包裹响应）。
- `wx135_finish`：快速保存（捕获 `POST /wx_msgs/save/<msgId>`）+ 预览分享链接 + 预览二维码 PNG 全通。
- `wx135_compose`：用编辑器里的模板清空成框架 + 一篇真实稿件文字 + 本地图片上传，合成结果：
  导语→分节→图片→结语→来源→固定尾部 顺序正确、section 平衡、图片按"全宽/两两一行"落位。
  已知限制：模板大标题若是图片（有些论坛模板就是）则换不了标题 → analyze 会给出 `titleLeaves` 提示换模板。

## 下一步

- 用**真实模板 + 真实稿件**按「理学π对」专栏跑一遍全流程校准（槽位映射、图片节奏、尾部样式）。
- 模板档案：同一套模板复用「槽位标注」，第二次用就不用重新校准。
- 更多专栏：在 `src/core/columns.js` 里加新栏目（如活动预告/就业信息），规则写 `columns/<栏目>.md`。
- DSH 右侧「公众号」面板（Client 半侧，可选）：素材拖拽、进度、二维码预览。

## 仓库结构

```
src/index.js         插件入口（注册工具 / 永不抛错的 apply）
src/tools.js         12 个工具的契约与实现
src/core/
  cdp.js             零依赖 CDP 客户端（Node 内置 WebSocket）
  browser.js         专用调试浏览器：探测 / 自动拉起 / 手动启动命令
  editor.js          135 正文读写（UEditor iframe 直写）、保存、预览二维码
  template.js        模板解剖 / 清空（槽位、照片锚点、trimFooter、标题可编辑性）
  roles.js           槽位角色判定（rules v2：title/subtitle/subhead/label/decor/text）
  compose.js         排版合成（模板框架 + plan.json → 整篇 HTML）
  columns.js         专栏规范（理学π对：个人信息/副标题禁用词/图片与加粗规则）
  lint.js            成稿体检（新色块/小字/大证书/加粗断句/直白副标题/缺个人信息…）
  capture.js         分屏截图（编辑器 / 普通页面）
  sandbox.js         沙箱标签页（清空/合成不碰编辑器）
  atlas.js           图片序号总览图（人工确认哪些是模板示例照片）
  footer.js          固定尾部加载（assets/footer-<style>.html）
  upload.js          本地图片 → 135 图床
  finish.js          快速保存 + 预览链接 + 二维码下载
  imagesize.js       图片头解析（PNG/JPEG/GIF/WEBP/BMP）
  paths.js           数据目录 / 浏览器路径解析
columns/             栏目手册（li-xue-pi-dui.md = 理学π对手册）
bin/wx135.mjs        本地 CLI（不装 DSH 也能用）
assets/footer-*.html 固定尾部（公众号专属素材，勿外传）
assets/snippets/     版式兜底片段：solid-plate.html（实色框）/ divider.html（分割线）
scripts/             一键启动调试浏览器
test/roles.mjs       槽位角色规则离线回归
test/column-lint.mjs 专栏规范 + 成稿体检离线回归
test/syntax.mjs      无浏览器静态自检
test/smoke.mjs       真浏览器端到端自检
```

## 许可证

MIT（见 [LICENSE](./LICENSE)）。内部共享：`assets/footer-*` 里的公众号二维码与四审署名
仅限「理学新苑」使用，请勿用于其他公众号或对外传播。

