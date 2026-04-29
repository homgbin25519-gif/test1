# 交付物 2：Bug 修复说明

修复后的组件位于 `app/src/components/DeviceAlertPanel.tsx`，并在设备详情抽屉内集成（见 `DeviceDetailDrawer.tsx`）。原始 buggy 文件保留在 `attachments/buggy-component.tsx`。三个 bug 的回归测试见 `app/test/DeviceAlertPanel.test.tsx`。

---

## Bug 1：`fetchAlerts` 的 stale closure（陈旧闭包）

**问题现象**：当父组件把不同的 `buildingId` 传给 `<DeviceAlertPanel buildingId="B2" />` 时，列表里仍然显示着第一次挂载时（例如 `B1`）的告警。手动刷新页面才能看到新楼栋的数据。

**根因分析**：
```tsx
const fetchAlerts = useCallback(async () => {
  const res = await fetch(`/api/alerts?buildingId=${buildingId}`);
  ...
}, []); // ← 依赖数组为空
```
`useCallback` 的依赖数组为空，意味着这个回调函数在组件首次渲染后就被永久 memoize，闭包里捕获的是**首次渲染时**的 `buildingId`。后续 prop 变化触发的重渲染会创建新的 `buildingId` 变量，但 `fetchAlerts` 仍然指向旧闭包。下游的 `useEffect(() => { fetchAlerts(); }, [fetchAlerts])` 因为 `fetchAlerts` 的引用没变，所以也不会重新触发请求。

**修复方法**：把 `buildingId` 加入依赖数组，让回调随 prop 变化而重新创建。同时顺手用 `encodeURIComponent` 防止特殊字符注入到 URL：
```tsx
const fetchAlerts = useCallback(async () => {
  const res = await fetch(`/api/alerts?buildingId=${encodeURIComponent(buildingId)}`);
  ...
}, [buildingId]);
```
`fetchAlerts` 引用变化后，依赖 `[fetchAlerts]` 的 `useEffect` 会自动重跑，拉取新楼栋的数据。

---

## Bug 2：`setInterval` 没有清理函数（计时器泄漏）

**问题现象**：勾选/取消"自动刷新"或切换楼栋后，能在网络面板里看到越来越多的 `/api/alerts` 请求堆积——每次切换都会再启动一个 5 秒一次的定时器，旧定时器从未被清除。组件卸载后这些请求仍在继续，会触发 React 的 "Can't perform a state update on an unmounted component" 警告，并造成内存泄漏。

**根因分析**：
```tsx
useEffect(() => {
  if (autoRefresh) {
    const timer = setInterval(fetchAlerts, 5000);
  }
}, [autoRefresh]);
```
两个问题：
1. effect 没有返回清理函数，`setInterval` 注册的计时器不会在依赖变化或组件卸载时被取消。
2. 依赖数组里没有 `fetchAlerts`，所以即便回调因为 bug 1 修复后变化了，定时器仍然调用旧版本——这与 bug 1 是一对孪生缺陷。

**修复方法**：返回 `clearInterval` 的清理函数，并把 `fetchAlerts` 加入依赖：
```tsx
useEffect(() => {
  if (!autoRefresh) return;
  const timer = setInterval(fetchAlerts, 5000);
  return () => clearInterval(timer);
}, [autoRefresh, fetchAlerts]);
```
这样依赖变化或卸载时计时器都会被清理。回归测试通过 `vi.useFakeTimers()` 推进时间，验证卸载后再前进 20 秒不会产生新的 fetch。

---

## Bug 3：`handleAcknowledge` 原地修改 state（直接突变 + 同引用 setState）

**问题现象**：点击告警条目右侧的"确认"按钮，按钮没有消失、行的灰化样式也没有出现，必须等 5 秒自动刷新才能看到状态更新。

**根因分析**：
```tsx
const alert = alerts.find((a) => a.id === alertId);
if (alert) {
  alert.acknowledged = true;   // 直接修改 state 里的对象
  setAlerts(alerts);            // 传入同一个数组引用
}
```
React 用 `Object.is`（浅比较）判断 state 是否变化。这里 `setAlerts` 收到的是和当前 state 完全相同的引用，所以 React 认为"没有变化"，直接跳过这次重渲染。即便它没有跳过，原地修改也会让旧引用同步看到新值，破坏可预测性，且让基于 props/state 的 memo 化优化彻底失效。

**修复方法**：用不可变更新——`map` 出一个新数组，对目标元素返回一个新对象：
```tsx
setAlerts((prev) =>
  prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)),
);
```
这样数组引用、被改动的对象引用都是新的，React 一定会重渲染。同时改用函数式 `setAlerts` 也避免了在 `alerts` 闭包过期时把旧值写回去（如果有并发 ack 操作的话）。回归测试在 mock 了 ack 接口的成功响应后点击"确认"按钮，断言按钮立即从 DOM 中消失。

---

**测试覆盖**：上述三个修复在 `test/DeviceAlertPanel.test.tsx` 中各有一条对应的回归测试，与 `tests` 一同通过。`buildQuery` 调度器、`useChat` 工具调用循环、工单状态机的测试也一并覆盖在 `test/` 目录下。
