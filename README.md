# 星汇智慧空间 · 设备监控与 AI 工单助手

软件工程师 Take-home 提交。

## 目录结构

```
interview-dev-package/
├── app/                       # 我的 React 18 + TypeScript + Vite 实现
│   ├── src/
│   │   ├── api/               # 按资源拆分的接口模块
│   │   ├── chat/              # AI 助手（toolDispatcher + useChat）
│   │   ├── components/        # 视图层
│   │   ├── store.tsx          # 全局 UI 状态
│   │   ├── types.ts           # 与 api-spec 对齐的类型
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── styles.css
│   └── test/                  # Vitest 单测（4 文件 / 12 用例）
├── attachments/               # 题目附件（未修改）
│   ├── api-spec.md
│   ├── buggy-component.tsx    # 原始有 bug 的组件
│   ├── wireframes.md
│   └── mock-server/           # Express mock API（端口 3001）
├── question.md
├── BUG_FIXES.md               # 交付物 2：3 个 bug 的现象→根因→修复
├── DESIGN.md                  # 交付物 4：设计说明
├── AI_USAGE.md                # 交付物 5：AI 使用总结
└── README.md                  # 当前文件
```

## 启动

需要 **Node 18+**。我用 npm（pnpm 也可）。要开两个终端：

### 终端 1 — Mock Server

```bash
cd interview-dev-package/attachments/mock-server
npm install
node server.js                  # http://localhost:3001
```

### 终端 2 — 前端

```bash
cd interview-dev-package/app
npm install
npm run dev                     # http://localhost:5173
```

Vite 会把 `/api/*` 反向代理到 `http://localhost:3001`，前端代码里直接 `fetch('/api/...')` 即可。

## 其他命令

```bash
npm run typecheck   # tsc --noEmit
npm run test        # vitest run（12 用例）
npm run build       # 生产构建（含 TS 校验）
```

## 实现概览

| 模块 | 入口组件 | 关键点 |
|---|---|---|
| A · 设备看板 | `components/Dashboard.tsx` | 类型 + 状态双重统计；左侧栏切楼栋；表格行 → 详情抽屉 |
| B · 工单管理 | `components/WorkOrders.tsx` | 状态机 `pending → assigned → in_progress → completed`；422 单独提示 |
| C · AI 助手 | `chat/useChat.ts` + `components/AIAssistant.tsx` | 客户端 Tool Calling 循环；UI 进度卡片与 LLM 消息分离；MAX_HOPS 兜底 |
| D · Bug 修复 | `components/DeviceAlertPanel.tsx` | 3 个 bug 已修，详见 `BUG_FIXES.md` |

## 文档索引

- `BUG_FIXES.md` — Bug 修复说明（交付物 2）
- `DESIGN.md` — 设计说明（交付物 4）
- `AI_USAGE.md` — AI 工具使用记录（交付物 5）
