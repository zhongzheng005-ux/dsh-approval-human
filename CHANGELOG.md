# Changelog

遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 与 [语义化版本](https://semver.org/lang/zh-CN/)。

## [0.1.0] - 2026-11-29

首个可安装版本。

### Added

- 人话审批面板：把 `escalate sandbox to <mode>: <justification>` 翻译成「要什么权限 / 点了会怎样 / 最坏能坏到哪」三段。
- 已知模式字典：`danger-full-access`、`workspace-write`、`read-only`；未知 reason 走兜底，**不编造**风险描述。
- 折叠区：原生英文提示、工具名、审批编号、调用 ID、**完整命令原文**（超 1800 字符截断并注明剩余长度）。
- 命令原文从聊天记录（`useChat` 快照）里按 `callId` 取，不是从 reason 里猜；取不到时自动降级为只显示 reason。
- 演示模式：`__aphDemo(mode)` 或 `#aph-demo` hash，无需真实审批即可预览面板。
- `install.ps1` / `uninstall.ps1`：按行修改 profile `package.json`（不动其余格式）、自动备份、改完校验 JSON 合法性、失败自动回滚。
- 两个离线冒烟测试（`test/smoke.cjs`、`test/smoke2.cjs`），用桩件模拟 `__ModuleLoader__` / react / primitives。

### 实现要点

- 不修改 `node_modules` 中的任何包；通过 `conversation.composer` chain 槽的 `priority: -1` 接管 `pendingInteraction`。
- 通过 `dsh-client-hmr` 的 500ms 轮询 + SSE 热更新，安装后无需重启 DSH。
