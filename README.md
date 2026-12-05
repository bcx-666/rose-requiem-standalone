# Rose Requiem

**Rose Requiem** 是一款独立的暗夜红玫瑰哥特风格交互站点：根目录 `/` 为实时走时 4K 怀表封面，`/study/` 包含雨夜书房入口（Study）、沉浸演出剧场（Theatre）、庄园私房交互舞台（Sanctuary）、暗夜玫瑰塔罗馆（Tarot）、黄铜星象台（Observatory）、书卷档案（Chronicle）与本地工坊设置（Settings）。站点零后端依赖、纯静态原生构建，所有用户笔记、剧场书签、AI 配置与房间进度均保存于本地浏览器。

---

## 功能结构

- **Cover (`/`)**：原生 4K 暗夜玫瑰与怀表底图，叠加前端 SVG 实时本地走时指针、机芯响应动画、可轻视差移动的表镜反光与 180 秒环境光色呼吸。
- **Study (`/study/`)**：4K 雨夜书桌与 WebGL 曲线自动翻页动效主厅，配备细金三段式顶栏与封面返回入口。
- **Theatre (`/study/?view=theatre`)**：独立 Live2D 沉浸演出厅与实时语音沙龙，支持动作编排、双语音路由与对话交互。
- **Sanctuary (`/study/?view=room`)**：庄园私房交互场景
  - 可漫步与家具交互的 Q 版角色系统与 Live2D 分层立绘表情与口型同步。
  - 黄铜留声机（4 首哥特圆舞曲 + 黑胶底噪合成）、炉夜茶歇（茶点搭配与对话 / 可选 AI 自由对话）、玫瑰签匣、晚安助眠定时器与炉边夜话多结局互动剧场。
- **Tarot (`/study/?view=tarot`)**：暗夜玫瑰塔罗馆，支持单牌/圣三角/五席牌阵抽取、3D 视差烫金翻牌、双口吻释义、AI 深度解牌（含离线推演兜底）与案前追问、高清海报导出。
- **Observatory (`/study/?view=observatory`)**：黄铜星象台，集成黄道星盘、穹顶天球与 3D 黄铜浑天仪，支持 IANA 历史夏令时解算、AI 双烛台与流年推运解读、高清星图海报导出与卷宗封存。
- **Chronicle (`/study/?view=chronicle`)**：独立原生档案页，集中管理个人庄园手记（直接作为剧场故事灵感）、炉边夜话书签归档、玫瑰签匣与星象卷宗记录。
- **Settings (`/study/?view=settings`)**：独立配置与备份工坊，支持 OpenAI / Google AI Studio (Gemini) / Anthropic / Responses 多协议模型配置、实时语音服务配置与连通测试、整站 JSON 存档导出/导入（默认剔除 AI 与语音 API 密钥以防误泄，支持按需显式勾选导出/导入）以及主音量调节。

---

## 本地启动与自动化验证

### 本地启动

Windows 用户可直接双击根目录 **`start-study.cmd`**，或使用 Python 3 标准库在仓库根目录启动静态服务：

```sh
python tools/serve.py --port 8776
```

- 怀表封面：<http://127.0.0.1:8776/>
- 书房主页（Study）：<http://127.0.0.1:8776/study/>
- 沉浸剧场（Theatre）：<http://127.0.0.1:8776/study/?view=theatre>
- 庄园私房（Sanctuary）：<http://127.0.0.1:8776/study/?view=room>
- 暗夜塔罗馆（Tarot）：<http://127.0.0.1:8776/study/?view=tarot>
- 黄铜星象台（Observatory）：<http://127.0.0.1:8776/study/?view=observatory>
- 书卷档案（Chronicle）：<http://127.0.0.1:8776/study/?view=chronicle>
- 设置工坊（Settings）：<http://127.0.0.1:8776/study/?view=settings>

> 浏览器数据按源站和端口存储在本地 `IndexedDB (RoseRequiemDB)` 与 `localStorage` 中，建议固定使用同一端口以保留存档。

### 自动化测试

Node.js 行为与集成测试（仅依赖 Node 内置 `node:test`）：

```sh
node --test tests/*.test.cjs
```

Python 静态服务与美术资源几何校验测试：

```sh
python -m unittest discover -s tests -p "test_*.py"
```

---

## 目录结构

- `index.html`、`config.js`、`clock-cover/`：独立怀表封面、实时指针、机芯动画与英文字体子集。
- `study/index.html`、`study/study.js`、`study/standalone-views.js`、`study/standalone-views.css`、`study/manor-ai.js`、`study/manor-voice.js`：书房壳层、多协议 AI/语音核心模块、独立档案页与设置/备份页。
- `study/theatre/`：Live2D 沉浸剧场演出模块。
- `study/tarot/`：暗夜玫瑰塔罗牌阵、双口吻解牌与海报导出模块。
- `study/observatory/`：黄铜星象台（星盘、天球、浑天仪）天文引擎与交互界面。
- `study/room-sanctuary/`：庄园私房交互引擎、`character-pack.js` 角色路径集中配置、Live2D 渲染、茶歇/签匣/剧场与本地数据库封装。
- `study/assets/character-restricted/`：**受限女主角色资产隔离目录**（立绘、Q 版、姿势动作表、Live2D 部件与动作视频）。
- `study/assets/room/`：通用房间环境、家具遮罩、道具、UI 装饰件与留声机音频。
- `tools/`、`tests/`：本地静默缓存服务器与完整自动化测试集。
- `LICENSE`、`LICENSES/`、`THIRD-PARTY-NOTICES.md`：分层授权协议与第三方/AI 声明。

---

## 开源与分层授权协议

本项目采用**分层授权（Multi-Tier Licensing）**：源代码与通用非角色素材均允许**闭源与商业使用**；**女主角色立绘与形象资产**物理隔离于 `study/assets/character-restricted/` 并采用**非商业协议**保护。

| 资产类别 | 涵盖路径 | 适用协议 | 商用权限 | 二改与分发 |
| :--- | :--- | :--- | :--- | :--- |
| **软件源代码** | `*.js`、`*.css`、`*.html`、`tools/`、`tests/` 等全部源码 | **Apache-2.0** ([LICENSE](LICENSE)) | **允许**（含闭源商用） | 允许修改与闭源再分发，需保留版权与声明 |
| **通用非角色美术与文档** | `clock-cover/*.webp`、`study/assets/*.webp`、`study/assets/room/props/**`、`study/assets/room/ui/**` 等 | **CC BY 4.0** ([LICENSES/LICENSE-ASSETS.md](LICENSES/LICENSE-ASSETS.md)) | **允许** | 允许修改与商用，需适当署名（AS IS） |
| **女主立绘与角色形象** | `study/assets/character-restricted/**`（立绘、Q 版、姿势表、Live2D 拆分件与视频） | **CC BY-NC-SA 4.0** ([LICENSE-CHARACTER.md](study/assets/character-restricted/LICENSE-CHARACTER.md)) | **禁止商用**（需另行书面授权） | 允许非商业二创与修改，须署名且以同协议共享 |
| **留声机 AI 音乐** | `study/assets/room/audio/*.mp3` | **CC0 1.0 + SynthID 披露** ([THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)) | **允许**（随 Google AI Studio / Lyria 条款） | 由 Google AI Studio (Lyria) 生成并含 SynthID 水印，严禁剥离水印 |
| **打包字体子集** | `clock-cover/fonts/**`、`study/assets/fonts/**` | **SIL OFL 1.1** | **允许随站免费分发** | 禁止单独售卖字体文件，须保留 `OFL-*.txt` |

---

## 商业部署指南（替换角色资产包）

如果你需要将本项目用于商业或闭源产品，只需两步即可剥离受限角色资产并保持 100% 合规：

1. 删除受限女主资产目录：
   ```sh
   rm -rf study/assets/character-restricted
   ```
2. 准备你自己的商用合规角色立绘、Q 版图集、姿势表与 Live2D 资源，并在 [study/room-sanctuary/character-pack.js](study/room-sanctuary/character-pack.js) 中统一修改路径（同时更新 [study/index.html](study/index.html) 中 `#room-portrait` 的初始 `src`）。
