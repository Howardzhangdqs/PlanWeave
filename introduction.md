# 项目：PlanWeave - AI 与人工协同的计划审查与 Delta 同步工具

## 🎯 项目定位
开发一个轻量级、跨平台（Node.js / Bun）的 CLI + Web 工具，用于构建 AI 生成计划与人工审核反馈的闭环工作流。AI 将 Markdown 格式的计划文件写入指定目录，本工具启动后以本地 Web 服务形式渲染文件，提供可视化预览与编辑界面。用户可对计划进行文本修改或圈划高亮，工具将变更捕获为结构化的 Delta JSON 并保存。AI 定期读取 Delta 文件，自动合并变更并生成新版计划，实现低摩擦的 Human-in-the-loop 迭代。

## 🔁 核心工作流
1. AI 写入若干个 `.md` 文件到 `./planweave/` 目录
2. 用户执行 CLI 命令启动服务（默认端口 3216）
3. 浏览器访问 Web 界面，自动读取 `./planweave/` 文件列表
4. 选择文件后进入双栏视图：左侧 Markdown 渲染预览，右侧可编辑文本区
5. 用户操作：
   - 直接修改右侧文本
   - 在左侧/右侧选中文字并添加批注（圈划高亮）
6. 点击“提交反馈”后，工具计算变更并生成 Delta JSON 存入 `./deltas/`
8. 循环迭代，直至计划确认归档

## 🛠 技术栈要求
- 语言：TypeScript（严格模式，ESM 模块）
- 运行时：同时兼容 Node.js 20+ 与 Bun 1.0+（自动检测运行时并选择对应 Server 适配器）
- 后端框架：Hono（轻量、支持 ESM、内置 serveStatic）
- 前端框架：Vue 3 + Vite（无 SSR，纯 SPA）
- 变更计算：使用 `diff` 或 `diff-match-patch` 计算文本差异
- 打包发布：使用 `tsup` 打包服务端，`vite build` 打包客户端，最终通过 `package.json` 的 `bin` 字段发布为 npm CLI 工具
- 零外部重型依赖，保持产物体积

## 📦 功能模块拆解
### 1. CLI 入口与服务启动
- 提供 `plan-weave` 或 `npx plan-weave` 命令
- 支持环境变量配置：`PLANS_DIR`（默认 `./planweave`）、`DELTAS_DIR`（默认 `./planweave/.deltas`）、`PORT`（默认 `3216`）
- 启动时自动创建目录，检测当前运行环境（Node/Bun），选择对应 HTTP 服务适配器
- 静态文件服务：将 Vite 构建产物挂载至根路由，API 路由挂载至 `/api/*`

### 2. 核心 API（Hono）
- `GET /api/files`：返回 `PLANS_DIR` 下所有 `.md` 文件名数组
- `GET /api/file/:filename`：返回 `{ content: string, hash: string }`（hash 使用 SHA-256，用于冲突检测）
- `POST /api/commit`：接收 Commit 信息（文件名、批注位置、批注文本等），保存为 Delta JSON 文件，返回处理结果

### 3. 前端交互界面（Vue 3）
- 左侧导航：文件选择器（每个文件只显示文件名，支持嵌套结构）
- 主工作区：左右分栏布局（响应式，移动端堆叠）
  - 左侧：实现一个所见即所得的 Markdown 渲染器，支持基本格式（标题、列表、代码块、链接等），并监听文本选择事件用于批注
  - 右侧：当选中文本时显示一个 `<textarea>`和对应的控制按钮，用于编辑文本，支持多行输入
- 交互逻辑：
  - 文件切换时清空变更缓存，拉取最新内容与 hash
  - 圈划高亮：监听 `mouseup`，通过 `window.getSelection()` 获取选中文本与偏移量，弹出浮层输入批注
  - 文本编辑：记录初始快照，提交时通过 `diff` 计算行级/块级差异
  - 提交时合并所有变更，发送至 `/api/commit`，成功后清空状态并提示

### 4. Commit 信息存储
```json
{
  "file": "Q3_产品计划.md",
  "changes": [
    {
      "timestamp": "2026-04-15T10:23:45Z",
      "type": "highlight",
      "file": "产品计划/Q4_产品计划.md",
      "start": "L6:43",
      "end": "L7:4",
      "comment": "7月15日前完成调研并输出报告"
    },
    ...
  ]
}
```

## Cli 执行流程

AI Agent 先运行 `plan-weave --help` 查看使用说明。

help 文档应当详细说明项目的功能定位、工作流程、AI Agent需要做什么，这个工具能做什么，以及如何使用 CLI 命令启动服务和进行交互。

当完成了 AI 生成计划文件的写入后，AI Agent 在 `.planweave/2026-04-14-project-initial-plan` 这样的目录中运行 `plan-weave start` 命令启动服务。CLI 会先扫描一遍当前的项目计划文件夹，建立存档。自动启动 Hono HTTP 服务，并监听指定端口（默认 3216）。CLI 会输出服务启动成功的提示信息，并显示访问地址（如 `http://localhost:3216/2026-04-15-add-market-analysis`）。

Hono 服务器启动后就一直在后台运行，等待用户通过浏览器访问。当用户访问 `http://localhost:3216/2026-04-15-add-market-analysis` 时，Hono 服务器会读取对应的 Markdown 文件内容，并渲染成可视化的 Web 页面供用户审阅。

AI Agent 打开浏览器访问 `http://localhost:3216/2026-04-15-add-market-analysis`，让用户审阅。agent该轮对话结束。

当计划文件发生变更，前端应当立即展示变更后的内容，并提示用户已经更新。

用户审阅完毕后，与 AI Agent 进行交互，表示已经完成审阅并提交反馈。AI Agent 运行 `plan-weave delta` 命令，CLI 会计算与之前 Plan 之间的差异，生成 Delta JSON 文件，并输出本次审阅的总结信息。

`plan-weave delta` 命令输出应当用自然语言模板，比如：

```
刚刚用户审阅了计划。

用户对以下文本进行了修改，请你查看：
- 产品计划/Q3_产品计划.md#L10:23-L11:45
- 产品计划/Q4_产品计划.md#L5:10-L5:50

用户还添加了以下批注：
- 产品计划/Q4_产品计划.md#L6:43-L7:4：7月15日前完成调研并输出报告

请你基于用户的修改和批注，重新生成计划文件。
```

当用户确认计划文件后，无需执行任何操作。

.planweave 目录结构示例：

```
.planweave/
├── 2026-04-14-project-initial-plan/
│   ├── .deltas/
│   ├── 产品计划/
│   │   ├── Q3_产品计划.md
│   │   └── Q4_产品计划.md
│   └── 项目总览.md
├── 2026-04-15-add-market-analysis/
│   ├── .deltas/
│   ├── 产品计划/
│   │   ├── Q3_产品计划.md
│   │   └── Q4_产品计划.md
│   └── 项目总览.md
```

`plan-weave stop` 命令可以停止正在运行的服务，清理资源。

具体help的提示词需要你自己设计。