# 交付物 4：设计说明

## 项目结构与组件划分

```
app/
  src/
    api/                # 按资源拆分的接口模块（buildings/devices/alerts/workOrders/chat）
      client.ts         # fetch 封装 + HttpError + buildQuery
    chat/
      toolDispatcher.ts # 把 LLM 的 tool_calls 映射到 REST 接口
      useChat.ts        # 维护对话历史 + 工具调用循环的 hook
    components/         # 视图层（Dashboard / WorkOrders / AIAssistant 三个一级页 + 弹窗/抽屉）
    store.tsx           # 全局 UI 状态（路由 tab、当前楼栋、筛选、AI 助手开关）
    types.ts            # 与 api-spec 严格对齐的类型 + 标签字典 + NEXT_STATUS 状态机
```

划分原则：**按"业务模块"而非"组件类型"组织**。`Dashboard.tsx`/`WorkOrders.tsx`/`AIAssistant.tsx` 是三块独立的功能岛，每块自带它需要的子组件（如 `DeviceDetailDrawer`、`CreateWorkOrderModal`、`StatusPill`）。`api/` 与 `chat/` 是底层基建，各模块共享。

`buggy-component.tsx` 修复后作为独立组件 `DeviceAlertPanel.tsx` 重新集成进设备详情抽屉，故意保留了它原本的 `fetch` 直连风格（不走封装），这样面试官能在同一份代码里看到"原生 fetch + 自管理 state"和"封装 client + React Query"两种典型用法的对比。

## 状态管理选择

| 状态种类 | 方案 | 理由 |
|---|---|---|
| 服务器数据（设备/告警/工单列表） | **TanStack Query** | 自动缓存、并发去重、突变后失效；让 UI 层只关心「想要什么数据」。`invalidateQueries` 让"AI 创建了工单 → 工单列表自动刷新"几乎零心智负担。 |
| 全局 UI 状态（当前楼栋、筛选、tab、AI 抽屉开关） | **Context + useState** | 整个 app 只有 ~5 个全局字段；引入 Zustand/Redux 是杀鸡用牛刀。用一个 `StoreProvider` 集中管理，外层组件订阅时拿到的就是 typed value。 |
| 对话状态（消息历史 + tool 卡片渲染） | **`useChat` hook 内的本地 state** | 对话只属于当前 AI 助手抽屉，无须跨组件；用 `useState` + `useRef` 做幂等控制最直接。`messagesRef` 持有发给 API 的规范化历史，`items` 是 UI 展示项，**两者刻意分离**——发给 LLM 的不应包含纯 UI 的"工具调用进度卡片"。 |

## AI 对话模块的 Tool Calling 流程

API 是无状态的：每次 POST `/api/chat` 都要带完整 `messages`。客户端要做的是：

1. 用户输入 → `messages` 追加 `{role:"user"}` → POST。
2. 收到响应：
   - `content` 是字符串 → 直接渲染助手气泡，结束。
   - `tool_calls` 存在 → 把这条 `assistant` 消息（含 `tool_calls`）追加到规范化历史；为每个调用渲染一个"执行中"卡片。
3. 通过 `executeToolCalls` 并行 dispatch 每个 tool：
   - `query_devices` → `GET /api/devices?...`
   - `query_alerts` → `GET /api/alerts?...`
   - `create_work_order` → `POST /api/work-orders`
4. 用 `Promise.all` 收齐结果 → 把卡片状态改为 success/error（带 `resultCount`/`error`）→ 把每个结果序列化成 `{role:"tool", tool_call_id, content}` 追加到历史 → 再次 POST `/api/chat`。
5. 回到步骤 2 直到拿到 `content` 文本。设置 `MAX_TOOL_HOPS = 4` 作为兜底，避免 mock LLM 出现死循环时把前端打爆。

错误处理分两层：(a) 单个工具调用失败被 dispatcher 捕获，结果序列化成 `{ "error": "..." }` 仍发回 LLM，让模型有机会道歉/重试；(b) `/api/chat` 自身网络失败由顶层 `try/catch` 兜住，渲染一条红色错误条。AI 创建工单成功后，对话 hook 通过 `queryClient.invalidateQueries(['workOrders'])` 让工单页面立刻刷新——这是 React Query 真正发挥价值的地方。

## 主要权衡取舍

- **AntD vs 手写 UI**：选 AntD 是为了把时间花在工程结构和 Tool Calling 循环上，而不是抽屉/表格的样式。代价是 bundle 较大；如果是真生产项目我会换成 shadcn/ui + Tailwind 按需引入。
- **不引入路由库**：只有两个一级页面，用 store 里的 `route: 'dashboard' | 'work_orders'` 切换比 React Router 简洁得多，URL 同步对面试题不是必需。
- **LLM 历史 vs UI 列表分两份**：增加一点状态同步成本，但换来"工具调用卡片只在 UI 里出现，不会污染发给 LLM 的对话历史"，这对 token 成本和模型行为都是正面的。
- **保留原 `fetch` 风格的 `DeviceAlertPanel`**：一致性 vs 对比展示——选了后者。修复 bug 时不顺手把它重写到 React Query 里，是为了让 bug 修复的边界清晰可审。
- **422 状态码单独提示**：`updateWorkOrderStatus` 失败时，对 422 单独给出"非法的状态转移"中文提示，其他错误走通用兜底。这是被 api-spec 明确要求区分的边界。
