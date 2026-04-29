# 交付物 5：AI 工具使用记录

> 选择"使用总结"形式（500 字以内）。

## 我用 AI 做了什么

我用 **Claude Code（CLI）** 在主项目目录下迭代式开发。核心工作流是「我先把规范读一遍 → 在脑子里画好模块边界 → 让 AI 一次性输出某一块的实现 → 我读 diff，决定哪里要返工」。

具体分工：

- **架构与目录拆分**：自己定。我先确定了「`api/` 按资源拆 + `chat/` 单独成包 + 全局 store + 视图按业务模块组织」这套结构，再让 AI 按结构填代码。如果一上来就让 AI 自由发挥，它会把所有 hook 和组件堆在 `src/` 根目录，跨文件依赖混乱。
- **Tool Calling 循环**：让 AI 把规范说人话——它先复述了「客户端需要持有完整 messages、循环直到拿到 content」，我据此提了三条额外要求：(1) 把 UI 进度卡片和发给 LLM 的 messages 分两份；(2) 给循环加 `MAX_HOPS` 兜底；(3) `Promise.all` 并行执行同一轮内的多个 tool。这三条都不是 AI 主动想到的，是我读完它的初版代码加进去的。
- **Bug 修复说明**：先自己看出了三个问题（stale closure、interval 泄漏、原地变更），让 AI 把根因写成「现象→根因→修复」三段式。它把"为什么是 bug"这一段写得比我会写的更清晰，但举的例子还是要我校对——它一开始想用 React 18.4 的 `use()` hook 来"现代化"，我让它退回到 useEffect+useCallback。
- **测试**：让 AI 把我口述的"我想验证什么"翻译成 Vitest 用例。它一次能写出可读的多 case 测试，但 mock 部分（fetchMock 顺序、Response body 复用）我手工修了两轮——它倾向写 happy-path，我要求它把"工具失败时卡片应该显示 error" / "卸载后定时器不再触发"这种回归断言加进来。

## AI 帮不上忙的地方

- **TypeScript 类型错误的根因诊断**：编译报"AlertQuery is not assignable to Record<string, ...>"时，AI 倾向于直接在每个调用点加 `as any`。我让它去改 `buildQuery` 的入参类型签名，从根上修。
- **测试中 happy-dom 的 Response body 不能复用**：错误信息是英文堆栈，AI 第一反应是"试试别的库"。需要我点出"是同一 Response 对象被消费两次"，它才能给出 `mockImplementation` 工厂函数的正确写法。
- **样式细节**：AntD 各组件 props 名字 AI 经常写错（`onChange` vs `onSelect`、`color="processing"` vs `color="blue"`），靠类型检查兜住。
