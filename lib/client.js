window.__ModuleLoader__.load({
  id: "dsh-approval-human",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const react = require("react");
    const jsxRuntime = require("react/jsx-runtime");
    const prim = require("@deepseek-ai/dsh-client-ui-primitives");
    const jsx = jsxRuntime.jsx;
    const jsxs = jsxRuntime.jsxs;

    const Button = prim.Button;
    const DisclosureRow = prim.DisclosureRow;

    // ---------------------------------------------------------------- styles
    const TAG_ID = "dsh-approval-human/HumanApproval.css";
    const CSS = [
      ".aph_root{padding:8px 16px 12px;display:flex;flex-direction:column;align-items:center}",
      ".aph_card{width:100%;max-width:var(--dsh-chat-content-width,820px);border:1px solid var(--dsw-alias-state-warn-secondary);background:var(--dsw-alias-bg-layer-2);box-shadow:var(--dsw-shadow-lv2);border-radius:16px;overflow:hidden}",
      ".aph_strip{display:flex;align-items:center;gap:8px;padding:10px 16px;background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-primary);font-size:13px;line-height:18px}",
      ".aph_dot{width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-state-warn-primary);flex:0 0 auto}",
      ".aph_tool{margin-left:auto;font-family:var(--ds-font-family-code);font-size:12px;opacity:.85;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".aph_body{display:flex;flex-direction:column;gap:10px;padding:14px 16px 0;max-height:60vh;overflow-y:auto}",
      ".aph_headline{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;line-height:23px}",
      ".aph_row{display:flex;gap:10px;font-size:13px;line-height:20px}",
      ".aph_key{flex:0 0 auto;min-width:52px;color:var(--dsw-alias-label-tertiary)}",
      ".aph_val{flex:1 1 auto;min-width:0;color:var(--dsw-alias-label-secondary);word-break:break-word}",
      ".aph_actions{display:flex;justify-content:flex-end;gap:8px;padding:14px 16px}",
      ".aph_reject:hover:not(:disabled){color:var(--dsw-alias-state-error-primary)!important;background:var(--dsw-alias-interactive-bg-hover-danger)!important}",
      ".aph_nativeBox{font-family:var(--ds-font-family-code);font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);white-space:pre-wrap;word-break:break-all;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:8px 10px;margin:8px 0 12px}",
      ".aph_meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--dsw-alias-label-tertiary);margin-bottom:12px}",
    ].join("\n");

    if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(TAG_ID) + "]") === null) {
      const tag = document.createElement("style");
      tag.dataset.plugin = "dsh-approval-human";
      tag.dataset.pluginCss = TAG_ID;
      tag.textContent = CSS;
      document.head.appendChild(tag);
    }

    // ------------------------------------------------------------ 原生 reason
    // 原生文案形如： "escalate sandbox to danger-full-access: <justification>"
    const ESCALATION_RE = /^\s*escalate\s+sandbox\s+to\s+([A-Za-z0-9_.-]+)\s*:?\s*([\s\S]*)$/i;

    const MODES = {
      "danger-full-access": {
        title: "它要「完全访问这台电脑」的权限",
        rows: [
          ["要什么", "可以读写这台电脑上任何位置的文件，并运行任意命令。"],
          ["点了会", "这一条命令不再被限制在项目文件夹里，能碰 D 盘、系统盘、桌面和你其他的项目。"],
          ["风险", "如果命令写错，可能改坏或删掉项目之外的东西，且删掉的通常恢复不了。这次授权只对这一条命令有效，下一次还会再问你。"],
        ],
      },
      "workspace-write": {
        title: "它要「修改项目文件」的权限",
        rows: [
          ["要什么", "可以在当前项目文件夹里新建、改写、删除文件。"],
          ["点了会", "这一次会真的动手写文件，而不只是读取。"],
          ["风险", "可能覆盖项目里已存在的文件，改动一旦写下不会自动回滚。重要文件建议先备份。"],
        ],
      },
      "read-only": {
        title: "它要「读取更多内容」的权限",
        rows: [
          ["要什么", "可以查看当前范围之外的文件。"],
          ["点了会", "只读取，不会修改你电脑上的任何东西。"],
          ["风险", "基本不会破坏东西，但可能读到你不希望它看见的内容。"],
        ],
      },
    };

    function parseReason(reason) {
      const text = typeof reason === "string" ? reason : "";
      const hit = ESCALATION_RE.exec(text);
      if (hit === null) return { mode: null, why: text.trim(), raw: text };
      return { mode: hit[1], why: hit[2].trim(), raw: text };
    }

    function humanize(approval) {
      const parsed = parseReason(approval.reason);
      const known = parsed.mode === null ? null : MODES[parsed.mode];
      if (known !== undefined && known !== null) {
        const rows = known.rows.slice();
        if (parsed.why !== "") rows.push(["它的说法", parsed.why]);
        return { mode: parsed.mode, title: known.title, rows, raw: parsed.raw };
      }
      const tool = typeof approval.toolName === "string" && approval.toolName !== "" ? approval.toolName : "某个工具";
      const rows = [
        ["要什么", tool + " 想执行下面这条操作，需要你先同意。"],
        ["点了会", "同意：这条操作会真的执行。拒绝：什么都不做，改为让模型换个做法。"],
        ["风险", "影响取决于这条操作本身，细节在下面展开的原始提示里。"],
      ];
      if (parsed.raw !== "") rows.push(["它的说法", parsed.raw]);
      return { mode: null, title: tool + " 需要你确认一下", rows, raw: parsed.raw };
    }

    // --------------------------------------------------------- 命令原文提取
    function commandOf(call) {
      if (call === null || typeof call !== "object") return null;
      const raw = call.argsRaw;
      if (typeof raw === "string" && raw !== "") {
        try {
          const args = JSON.parse(raw);
          if (args !== null && typeof args === "object") {
            const keys = ["command", "script", "code", "file_path", "path", "pattern", "url"];
            for (let i = 0; i < keys.length; i += 1) {
              const value = args[keys[i]];
              if (typeof value === "string" && value !== "") return value;
            }
          }
        } catch (error) {
          /* 不是 JSON，退回原文 */
        }
        return raw;
      }
      return null;
    }

    function readCommand(snapshot, callId) {
      if (snapshot === null || typeof snapshot !== "object") return null;
      if (typeof callId !== "string" || callId === "") return null;
      const nodes = snapshot.nodes;
      if (nodes === null || typeof nodes !== "object") return null;
      const list = typeof nodes.values === "function" ? nodes.values() : [];
      for (const node of list) {
        if (node === null || typeof node !== "object" || node.kind !== "tool-call") continue;
        const root = node.data === undefined || node.data === null ? undefined : node.data.root;
        if (root !== undefined && root !== null && root.callId === callId && !("kind" in root)) {
          const text = commandOf(root);
          if (text !== null) return text;
        }
      }
      return null;
    }

    function clip(text) {
      if (typeof text !== "string") return "";
      const LIMIT = 1800;
      return text.length > LIMIT ? text.slice(0, LIMIT) + "\n…（后面还有 " + String(text.length - LIMIT) + " 个字符没显示）" : text;
    }

    function NativeBox({ title, text }) {
      return jsx("div", { className: "aph_nativeBox", children: (title === "" ? "" : title + "\n") + text });
    }

    function makeNativeBlock(approval) {
      return jsx("div", {
        className: "aph_meta",
        children: [
          jsx("span", { children: "工具 " + (typeof approval.toolName === "string" && approval.toolName !== "" ? approval.toolName : "未知") }),
          jsx("span", { children: "编号 " + (typeof approval.key === "string" ? approval.key : "—") }),
          jsx("span", { children: "调用 " + (typeof approval.callId === "string" ? approval.callId : "—") }),
        ],
      });
    }

    // ------------------------------------------------------------------ 面板
    function HumanApprovalPanel(props) {
      const approval = props.matched;
      const useChat = props.useChat;
      const [open, setOpen] = react.useState(false);
      const [answered, setAnswered] = react.useState(false);

      if (approval === null || approval === undefined) return null;

      const info = humanize(approval);
      const callId = approval.callId;
      const toolName = typeof approval.toolName === "string" && approval.toolName !== "" ? approval.toolName : "未知工具";

      const answer = (outcome) => {
        setAnswered(true);
        Promise.resolve(approval.answer(outcome)).catch(() => {
          setAnswered(false);
        });
      };

      const nativeChildren =
        typeof useChat === "function"
          ? jsx(NativeDetails, { approval, info, useChat, callId })
          : jsx(NativeDetailsPlain, { approval, info });

      return jsx("div", {
        className: "aph_root",
        "data-approval-human": "1",
        "data-approval-human-mode": info.mode === null ? "generic" : info.mode,
        children: jsxs("div", {
          className: "aph_card",
          children: [
            jsxs("div", {
              className: "aph_strip",
              children: [
                jsx("span", { className: "aph_dot" }),
                jsx("span", { children: answered ? "已提交，等结果…" : "需要你批准才能继续" }),
                jsx("span", { className: "aph_tool", children: toolName }),
              ],
            }),
            jsxs("div", {
              className: "aph_body",
              children: [
                jsx("div", { className: "aph_headline", children: info.title }),
                ...info.rows.map((row) =>
                  jsxs(
                    "div",
                    {
                      className: "aph_row",
                      children: [
                        jsx("span", { className: "aph_key", children: row[0] }),
                        jsx("span", { className: "aph_val", children: row[1] }),
                      ],
                    },
                    row[0],
                  ),
                ),
                jsx(DisclosureRow, {
                  title: open ? "收起原始提示" : "看不懂？点这里看原始提示和完整命令",
                  open,
                  expandable: true,
                  expandOnRowClick: true,
                  onToggle: () => {
                    setOpen((value) => !value);
                  },
                  children: nativeChildren,
                }),
              ],
            }),
            jsxs("div", {
              className: "aph_actions",
              children: [
                jsx(Button, {
                  variant: "outline",
                  className: "aph_reject",
                  disabled: answered,
                  onClick: () => {
                    answer("rejected");
                  },
                  children: "拒绝",
                }),
                jsx(Button, {
                  variant: "primary",
                  disabled: answered,
                  onClick: () => {
                    answer("allowed-once");
                  },
                  children: "允许一次",
                }),
              ],
            }),
          ],
        }),
      });
    }

    // 带 useChat 的原生块（hook 只在这个组件内调用，顺序恒定）
    function NativeDetails({ approval, info, useChat, callId }) {
      const command = useChat((snapshot) => {
        try {
          return readCommand(snapshot, callId);
        } catch (error) {
          return null;
        }
      });
      const text = typeof command === "string" && command !== "" ? clip(command) : null;
      return jsxs("div", {
        children: [
          jsx("div", {
            className: "aph_nativeBox",
            children: (info.raw === "" ? "（没有附带文字说明）" : info.raw) + (text === null ? "" : "\n\n完整命令：\n" + text),
          }),
          makeNativeBlock(approval),
        ],
      });
    }

    // 拿不到 useChat 时的降级版：只显示 reason，不显示命令。
    function NativeDetailsPlain({ approval, info }) {
      return jsxs("div", {
        children: [
          jsx("div", {
            className: "aph_nativeBox",
            children: info.raw === "" ? "（没有附带文字说明）" : info.raw,
          }),
          makeNativeBlock(approval),
        ],
      });
    }

    // ------------------------------------------------------------------ 演示
    // 用途：没有真实审批时也能看到面板长什么样（截图、写文章、调样式）。
    // 触发方式一：地址后面加 #aph-demo
    // 触发方式二：控制台执行 __aphDemo("workspace-write")
    // 演示用的命令是编的：纯标准库片段，不含任何真机路径、用户名或项目名，
    // 所以截图里永远不会带出个人目录。
    const DEMO_COMMAND = [
      "python -c \"import psutil, os",
      "for p in psutil.process_iter(['pid','name','cmdline','create_time']):",
      "    n = (p.info['name'] or '').lower()",
      "    if n in ('python.exe','pythonw.exe'):",
      "        try: cl = ' '.join(p.info['cmdline'] or [])",
      "        except Exception: cl = '<denied>'",
      "        print(p.info['pid'], n, cl[:130])\"",
    ].join("\n");

    const DEMO_REASONS = {
      "danger-full-access": "escalate sandbox to danger-full-access: 写临时脚本到 workspace 外并枚举进程与监听端口。",
      "workspace-write": "escalate sandbox to workspace-write: 需要把构建产物写进项目目录。",
      "read-only": "escalate sandbox to read-only: 需要读一下项目外的配置文件。",
      generic: "这个工具想在项目目录之外执行一次操作。",
    };

    function makeDemoApproval(mode) {
      const key = mode === undefined || DEMO_REASONS[mode] === undefined ? "generic" : mode;
      return {
        sessionId: "demo",
        kind: "approval",
        key: "approval:demo",
        toolName: key === "generic" ? "unknown_tool" : "pwsh",
        callId: "demo-call",
        reason: DEMO_REASONS[key],
        answer: () => Promise.resolve(),
      };
    }

    // 假 useChat：让折叠区能展示真实样式的完整命令。
    function makeDemoUseChat(callId) {
      const root = { callId, argsRaw: JSON.stringify({ command: DEMO_COMMAND }) };
      const nodes = new Map([["demo", { kind: "tool-call", data: { root } }]]);
      return (selector) => {
        try {
          return typeof selector === "function" ? selector({ nodes }) : undefined;
        } catch (error) {
          return undefined;
        }
      };
    }

    function openDemo(mode) {
      if (typeof document === "undefined") return null;
      const existing = document.getElementById("aph-demo-root");
      if (existing !== null) existing.remove();

      const reactDom = require("react-dom/client");
      const approval = makeDemoApproval(mode);
      const host = document.createElement("div");
      host.id = "aph-demo-root";
      host.setAttribute(
        "style",
        // 不透明的遮罩：演示面板是给截图用的，背后不能透出真实会话列表。
        "position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;overflow:auto;background:var(--dsw-alias-bg-base,#101014)",
      );
      host.addEventListener("click", (event) => {
        if (event.target === host) host.remove();
      });
      document.body.appendChild(host);

      reactDom.createRoot(host).render(
        jsx(HumanApprovalPanel, {
          matched: approval,
          useChat: makeDemoUseChat(approval.callId),
        }),
      );
      return host;
    }

    // ------------------------------------------------------------------ apply
    const inject = ["slots"];

    function isPendingApproval(value) {
      // PendingApproval 是原包内部 class，拿不到引用，只能按结构判断。
      return value !== null && typeof value === "object" && value.kind === "approval" && typeof value.answer === "function";
    }

    function apply(ctx) {
      ctx.slots.inject("conversation.composer", () =>
        ctx.slots.register(
          {
            name: "conversation.composer",
            // 原审批面板 priority 是 1；chain 槽按 priority 升序取第一个非 null，数值小者先选中。
            priority: -1,
            select: (ownerProps) => {
              const candidate = ownerProps === null || ownerProps === undefined ? null : ownerProps.pendingInteraction;
              return isPendingApproval(candidate) ? candidate : null;
            },
          },
          HumanApprovalPanel,
        ),
      );

      // 演示入口：没有真实审批时也能看面板（写文档 / 截图 / 调样式用）。
      try {
        globalThis.__aphDemo = openDemo;
      } catch (error) {
        /* 拿不到 globalThis 就算了，不影响正式功能 */
      }
      if (typeof location !== "undefined" && typeof location.hash === "string" && location.hash.indexOf("#aph-demo") !== -1) {
        const mode = location.hash.split("#aph-demo")[1].replace(/^[:/]/, "");
        setTimeout(() => {
          openDemo(mode === "" ? "danger-full-access" : mode);
        }, 1200);
      }
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
