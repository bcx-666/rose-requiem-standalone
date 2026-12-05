# Rose Requiem

**Rose Requiem** 是一款完全独立的暗夜红玫瑰哥特风格前端交互站点：根目录 `/` 为实时走时 4K 怀表封面，`/study/` 集成雨夜书房主厅（Study）、活态书房剧场（Living Study Theatre）、庄园私房交互舞台（Sanctuary）、暗夜玫瑰塔罗馆（Tarot）、黄铜星象台（Observatory）、书卷档案（Chronicle）与本地设置工坊（Settings）。

站点采用纯静态原生前端构建，**无后端依赖、无外部 CDN 外链、无构建工具链**，全部中英文字体、美术、音视频资源与天文解算库均已本地打包。所有用户手记、夜话书签、占卜/星象卷宗、房间进度及模型配置均保存于本地浏览器。

> [!NOTE]
> 本项目为个人兴趣驱动的实验性前端作品（含 AI 辅助编码与美术/音视频创作），以「独立可跑、氛围完整、好玩有趣」为首要目标，而非面向生产的工业级框架或商业成品。代码组织、多端适配与部分细节仍有继续打磨的空间，欢迎友善的建议、Issue 与 PR，感谢多一份包容。

<p align="center">
  <img src="docs/screenshots/01-cover.webp" alt="Rose Requiem 4K 怀表封面实机预览" width="100%">
  <br>
  <em>Cover (`/`) — 原生 4K 暗夜玫瑰与怀表底图、SVG 实时走时指针与环境光色呼吸</em>
</p>

---

## 实机预览

以下截图均在本地静态服务 + 现代桌面浏览器（`1600×900`）中实机渲染截取：

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/02-study.webp" alt="Study 雨夜书房主厅" width="100%"><br>
      <strong>Study (<code>/study/</code>)</strong><br>
      <sub>4K 雨夜书桌、WebGL 曲线自动翻页书卷与细金三段式全局导航</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/03-theatre.webp" alt="Living Study Theatre 活态书房剧场" width="100%"><br>
      <strong>Living Study Theatre (<code>?view=theatre</code>)</strong><br>
      <sub>7 段实拍演出视频无缝衔接原生 WebGL Live2D 书房舞台与印章微栏</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/04-sanctuary.webp" alt="Sanctuary 庄园私房主舞台" width="100%"><br>
      <strong>Sanctuary (<code>?view=room</code>)</strong><br>
      <sub>Q 版角色漫步房间、家具互动、时段天气光影与 Live2D 分层立绘</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/05-sanctuary-fortune.webp" alt="Sanctuary 玫瑰签匣" width="100%"><br>
      <strong>玫瑰签匣（Sanctuary 子场景）</strong><br>
      <sub>31 枚植物压花玫瑰签、扇形抽签翻面与 768×1152 复古签卡 PNG 导出</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/06-tarot.webp" alt="Tarot 暗夜玫瑰塔罗馆" width="100%"><br>
      <strong>Tarot (<code>?view=tarot</code>)</strong><br>
      <sub>22 张大阿卡纳、单牌/圣三角/五席牌阵、3D 烫金翻牌与牌阵圣典</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/07-observatory-astrolabe.webp" alt="Observatory 黄铜星象台 — 黄道星盘" width="100%"><br>
      <strong>Observatory · 黄道星盘 (<code>?view=observatory</code>)</strong><br>
      <sub>今夜天象 / 本命星盘 / 流日合盘、月相总览与古典占星推演</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/08-observatory-planisphere.webp" alt="Observatory 黄铜星象台 — 天穹星图" width="100%"><br>
      <strong>Observatory · 天穹星图（Planisphere）</strong><br>
      <sub>实时地平投影星穹、星座连线与亮星交互联动</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/09-observatory-orrery.webp" alt="Observatory 黄铜星象台 — 3D 天体仪" width="100%"><br>
      <strong>Observatory · 3D 天体仪（3D Orrery）</strong><br>
      <sub>可拖拽缩放的 3D 黄铜行星轨道模型与实时天体定位</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/10-chronicle.webp" alt="Chronicle 书卷档案" width="100%"><br>
      <strong>Chronicle (<code>?view=chronicle</code>)</strong><br>
      <sub>统一归档庄园手记、炉边夜话书签、玫瑰签匣与星象卷宗</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/11-settings.webp" alt="Settings 庄园设置与档案工坊" width="100%"><br>
      <strong>Settings (<code>?view=settings</code>)</strong><br>
      <sub>多协议 AI 模型、实时语音配置与防泄密整站 JSON 备份</sub>
    </td>
  </tr>
</table>

---

## 功能全景

- **Cover (`/`)**：原生 4K 暗夜玫瑰与怀表底图，叠加前端 SVG 实时本地走时指针、机芯加速响应动画、轻视差表镜反光、飘落花瓣与 180 秒环境光色呼吸，内置可控机械表声景。
- **Study (`/study/`)**：4K 雨夜书桌与原生 WebGL 曲线自动翻页动效主厅，配备细金三段式全局顶栏与封面返回入口。
- **Living Study Theatre (`/study/?view=theatre`)**：活态书房沉浸演出剧场
  - 集成 7 段电影级动作视频（入席、离席、关灯、开灯、轻推怀表、翻阅案卷、触碰玫瑰）与自研 WebGL Live2D 书房舞台无缝过渡。
  - 状态机自动编排灯效（暖烛 / 暗灯）与在场连贯路径，支持桌面热点图钉、底部印章微栏与台词浮现。
- **Sanctuary (`/study/?view=room`)**：庄园私房交互场景
  - 支持点击地板或 WASD/方向键漫步的 Q 版角色移动与碰撞绕行系统，以及视线追踪、眨眼、表情切换与口型同步的 Live2D 分层立绘。
  - 四种实时天气与时段光影循环，以及五大交互子场景：
    - **黄铜留声机**：4 首原创哥特圆舞曲、唱片封套切换、唱针联动与独立黑胶底噪/环境音效合成。
    - **炉夜茶歇**：3 款招牌茶 × 9 种手绘茶点搭配与离线话题，可选接入 AI 流式自由对话。
    - **玫瑰签匣**：31 枚植物压花玫瑰签、扇形抽签、压花签册跨标签同步及 `768×1152` 复古签卡 PNG 导出。
    - **炉边夜话**：多结局互动故事书、手记灵感注入、书架进度续读与故事书有声朗读/语音选项匹配。
    - **晚安助眠**：助眠定时器、独立音量控制与床畔暖光静止模式。
- **Tarot (`/study/?view=tarot`)**：暗夜玫瑰塔罗馆
  - 22 张大阿卡纳完整牌库，支持单牌 / 圣三角 / 五席牌阵、Fisher–Yates 公平洗牌、3D 视差烫金翻牌。
  - 提供双口吻释义、AI 深度解牌（未配置时自动提供离线推演兜底）与案前追问、30 席占卜档案轮转及高清占卜海报导出。
- **Observatory (`/study/?view=observatory`)**：黄铜星象台
  - 内置**黄道星盘（Astrolabe）**、**天穹星图（Planisphere）**、**3D 天体仪（3D Orrery）**三联仪器，支持今夜天象、本命星盘与流日合盘切换。
  - 基于本地打包的 `astronomy-engine` 解算行星黄经、月相照度、Whole Sign 宫位、逆行星体与托勒密相位，并完整支持 IANA 时区历史夏令时偏移修正（含历史上海夏令时与闰月边界）。
  - 支持 AI 双烛台与流年推运解读、时间轴快进推演、`1080×1920` 高清星图海报导出与星象卷宗归档。
- **全站实时语音与有声书体系（`manor-voice.js`）**：
  - 支持 **Gemini Live**（WebSocket 双向实时音频、扩展思考、临时 Token 路由、非阻塞工具调用）、**OpenAI Realtime / Audio Speech**，以及**浏览器原生离线语音兜底**。
  - 具备跨房间长对话记忆提取与自动滚动摘要、内联舞台动作指令解析（`[[ACTION:...]]`）与自然意图触发，可在 Theatre 与 Sanctuary 中通过对话直接驱动场景交互。
- **Chronicle (`/study/?view=chronicle`)**：独立原生档案页，集中管理个人庄园手记（可直接作为炉边夜话故事灵感）、夜话书签、玫瑰签匣与星象卷宗。
- **Settings (`/study/?view=settings`)**：独立配置与备份工坊
  - 支持 OpenAI / Google AI Studio (Gemini) / Anthropic / OpenAI Responses 多协议 AI 接口与实时语音接口配置。
  - 实施分厂商 API Key 隔离、Gemini 密钥仅通过请求头（`x-goog-api-key`）传输、保留自定义代理路径前缀、支持连通测试与在线拉取可用模型列表。
  - 整站 JSON 存档导出/导入默认剔除全部 AI 与语音 API 密钥以防误泄，可按需显式勾选含密钥迁移。

---

## 独立性与上游依赖说明

本仓库为**完全独立分发的 Standalone 版本**（独立提交根，无 Git Submodule，与原上游仓库无代码或后端耦合）。各层级依赖状态如下：

| 层级 | 依赖现状 | 说明 |
| :--- | :--- | :--- |
| **核心静态站点（`/` 与 `/study/`）** | **零外部 CDN / 零构建依赖 / 零后端** | 全部 HTML/CSS/JS 原生编写；Live2D 渲染、3D 天体仪、WebGL 翻页与黑胶音频合成均为自研，不依赖 npm、Three.js、Pixi 或 Cubism SDK。 |
| **字体与媒体资产** | **100% 本地自包含** | 全部中英文字体子集（SIL OFL 1.1）与图片/音视频均随仓库打包，运行时不会向 Google Fonts 或任何外部 CDN 发请求。 |
| **内嵌第三方前端库** | **1 个本地打包库（离线可用）** | `study/observatory/vendor/astronomy.browser.min.js`（`astronomy-engine` v2.1.19，MIT 协议），已本地内嵌，无外网加载。 |
| **AI 与实时语音接口（BYOK）** | **纯可选、按需直连** | 仅当用户在 `Settings` 主动填写配置并触发对话/解牌/语音时，浏览器才会直连对应云端 API（OpenAI / Gemini / Anthropic 或自建兼容代理）；不配置时全站可 100% 离线体验。 |
| **本地静态服务 (`tools/serve.py`)** | **Python 3 标准库** | 无任何第三方 Python 包依赖。 |
| **自动化测试 (`tests/`)** | **Node 内置 `node:test` + Python `Pillow`** | 21 份 JS 行为测试仅依赖 Node.js 内置模块；Python 美术资源几何校验测试（`test_room_art.py`、`test_observatory_art.py`）依赖 `Pillow`，其余测试仅用标准库。 |

---

## 本地启动与自动化验证

### 1. 启动静态站点

Windows 用户可直接双击根目录 **`start-study.cmd`**，或在仓库根目录使用 Python 3 标准库启动：

```sh
python tools/serve.py --port 8776
```

启动后即可访问全部空间：

- 怀表封面：<http://127.0.0.1:8776/>
- 书房主页（Study）：<http://127.0.0.1:8776/study/>
- 活态剧场（Theatre）：<http://127.0.0.1:8776/study/?view=theatre>
- 庄园私房（Sanctuary）：<http://127.0.0.1:8776/study/?view=room>
- 暗夜塔罗馆（Tarot）：<http://127.0.0.1:8776/study/?view=tarot>
- 黄铜星象台（Observatory）：<http://127.0.0.1:8776/study/?view=observatory>
- 书卷档案（Chronicle）：<http://127.0.0.1:8776/study/?view=chronicle>
- 设置工坊（Settings）：<http://127.0.0.1:8776/study/?view=settings>

> 浏览器存档按源站与端口隔离保存于 `IndexedDB (RoseRequiemDB)` 与 `localStorage` 中，建议固定使用同一端口（默认 `8776`）以保留本地数据。

### 2. 自动化测试

Node.js 行为、状态机、AI/语音协议与集成测试（161 项用例，零第三方依赖）：

```sh
node --test tests/*.test.cjs
```

Python 静态服务与美术资产几何测试（29 项用例，美术校验需安装 `Pillow`）：

```sh
python -m unittest discover -s tests -p "test_*.py" -v
```

---

## 目录结构

- `index.html`、`config.js`、`clock-cover/`：独立 4K 怀表封面、实时指针、机芯动画与英文字体子集。
- `docs/screenshots/`：README 实机渲染预览截图（WebP）。
- `study/index.html`、`study/study.js`、`study/standalone-views.js`、`study/manor-ai.js`、`study/manor-voice.js`：书房壳层、多协议 AI/实时语音核心模块、独立档案页与设置工坊。
- `study/theatre/`：活态书房剧场状态机、UI 控制与自研 WebGL Live2D 引擎（`study/theatre/live2d/`）。
- `study/tarot/`：暗夜玫瑰塔罗牌阵、双口吻解牌与海报导出模块。
- `study/observatory/`：黄铜星象台天文引擎、黄道星盘、天穹星图、3D 天体仪及本地内嵌的 `vendor/astronomy.browser.min.js`。
- `study/room-sanctuary/`：庄园私房交互引擎、`character-pack.js` 角色路径集中配置、Live2D 立绘、留声机/茶歇/签匣/夜话剧场与本地存储封装。
- `study/assets/character-restricted/`：**受限女主角色资产隔离目录**（立绘、Q 版、姿势动作表、Live2D 拆分件与剧场动作视频）。
- `study/assets/room/`、`study/assets/tarot/`、`study/assets/observatory/`、`study/assets/fonts/`：通用环境、道具、塔罗牌面、星象组件、留声机音频与本地中英文字体子集。
- `tools/`、`tests/`：本地无缓存静态服务器与全量自动化测试集。
- `LICENSE`、`LICENSES/`、`THIRD-PARTY-NOTICES.md`：分层授权协议与第三方/AI 溯源声明。

---

## 开源与分层授权协议

本项目采用**分层授权（Multi-Tier Licensing）**：源代码与通用非角色素材均允许**闭源与商业使用**；**女主角色立绘与形象资产**物理隔离于 `study/assets/character-restricted/` 并采用**非商业协议**保护。

| 资产类别 | 涵盖路径 | 适用协议 | 商用权限 | 二改与分发 |
| :--- | :--- | :--- | :--- | :--- |
| **软件源代码** | `*.js`、`*.css`、`*.html`、`tools/`、`tests/` 等全部自研源码 | **Apache-2.0** ([LICENSE](LICENSE)) | **允许**（含闭源商用） | 允许修改与闭源再分发，需保留版权与声明 |
| **内嵌天文计算库** | `study/observatory/vendor/astronomy.browser.min.js` | **MIT** ([LICENSE-astronomy-engine.txt](study/observatory/vendor/LICENSE-astronomy-engine.txt)) | **允许** | 遵循 MIT 许可，保留原作者版权声明 |
| **通用非角色美术与文档** | `clock-cover/*.webp`、`study/assets/*.webp`、`study/assets/room/props/**`、`study/assets/room/ui/**` 等（不含受限角色形象的文档与预览图） | **CC BY 4.0** ([LICENSES/LICENSE-ASSETS.md](LICENSES/LICENSE-ASSETS.md)) | **允许** | 允许修改与商用，需适当署名（AS IS） |
| **女主立绘与角色形象** | `study/assets/character-restricted/**`（立绘、Q 版、姿势表、Live2D 拆分件与剧场视频，及包含角色形象的实机截图 `docs/screenshots/03-theatre.webp`、`04-sanctuary.webp`） | **CC BY-NC-SA 4.0** ([LICENSE-CHARACTER.md](study/assets/character-restricted/LICENSE-CHARACTER.md)) | **禁止商用**（需另行书面授权） | 允许非商业二创与修改，须署名且以同协议共享 |
| **留声机 AI 音乐** | `study/assets/room/audio/*.mp3` | **CC0 1.0 + SynthID 披露** ([THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)) | **允许**（随 Google AI Studio / Lyria 条款） | 由 Google AI Studio (Lyria) 生成并含 SynthID 水印，严禁剥离水印 |
| **打包字体子集** | `clock-cover/fonts/**`、`study/assets/fonts/**` | **SIL OFL 1.1** | **允许随站免费分发** | 禁止单独售卖字体文件，须保留 `OFL-*.txt` |

---

## 商业部署指南（替换角色资产包）

如果你需要将本项目用于商业或闭源产品，只需两步即可剥离受限角色资产并保持 100% 合规：

1. 删除受限女主资产目录：
   ```sh
   rm -rf study/assets/character-restricted
   ```
2. 准备你自己的商用合规角色立绘、Q 版图集、姿势表、Live2D 拆分件与剧场视频，并在 [study/room-sanctuary/character-pack.js](study/room-sanctuary/character-pack.js) 中统一替换路径（同时更新 [study/index.html](study/index.html) 中 `#room-portrait` 的初始 `src` 以及 `study/theatre/` 中的角色资源配置，并注意不要分发含受限角色形象的演示截图）。

---

## 项目说明与已知局限

为避免不必要的预期落差，以下几点提前说明：

- **个人兴趣与实验定位**：本项目是个人业余时间探索原生前端（零框架、WebGL、WebAudio、客户端天文计算与实时语音协议）的兴趣作品，不追求企业级工程规范或极致性能，也不承诺长期维护与 SLA。
- **AI 辅助创作透明披露**：部分代码迭代、场景/角色视觉素材、剧场视频片段及留声机音频均借助了 AI 工具辅助生成，并经过人工筛选、抠图、合成与调校（详情见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)），局部衔接与细节难免存在不完美之处。
- **设备与浏览器适配边界**：视觉排版与动效主要围绕桌面端现代 Chromium / Edge 浏览器（16:9 宽屏）调校；在移动端小屏、低配集显设备或非标准浏览器中，可能出现布局偏差、动画掉帧、WebGL 或麦克风/语音接口不可用的情况。
- **娱乐体验声明**：塔罗馆、玫瑰签匣与黄铜星象台的所有推演文案仅供氛围体验与娱乐参考，不构成任何现实建议；如自行接入第三方 AI / 语音 API，相关费用与合规责任由使用者自行承担。
- **欢迎理性交流**：个人精力与技术水平有限，代码里或许还藏着不够优雅的写法或边缘问题。如果你愿意指出 Bug、提出改进思路或提交 PR，万分感谢；也恳请对个人业余创作保持友善与克制。

---

## 致谢与灵感来源

- **特别致谢 [Sui-IB/InternalBeyond](https://github.com/Sui-IB/InternalBeyond)**：本项目的创作契机与整体交互美学深受 [InternalBeyond](https://github.com/Sui-IB/InternalBeyond) 的启发，衷心感谢原作者带来的精彩构想与创作灵感。*（注：Rose Requiem 为独立编写实现的静态前端项目，与原项目无官方隶属或代码耦合关系。）*
- 感谢 [astronomy-engine](https://github.com/cosinekitty/astronomy) 作者 Don Cross，以及 Cormorant Garamond、Great Vibes、Spectral、Raleway、霞鹜文楷（LXGW WenKai）、思源宋体（Noto Serif SC）等 SIL OFL 开源字体作者，为离线原生 Web 项目提供了可靠的基础支持。
