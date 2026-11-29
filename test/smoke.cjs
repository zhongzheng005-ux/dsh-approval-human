// 离线冒烟测试：用桩件模拟 __ModuleLoader__ / react / primitives，验证 apply() 与面板逻辑。
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "lib", "client.js"), "utf8");

// ---- 桩：react ----
const hookState = [];
let hookIndex = 0;
const react = {
  useState(initial) {
    const slot = hookIndex++;
    if (hookState[slot] === undefined) hookState[slot] = typeof initial === "function" ? initial() : initial;
    return [
      hookState[slot],
      (next) => {
        hookState[slot] = typeof next === "function" ? next(hookState[slot]) : next;
      },
    ];
  },
  createElement() {
    return null;
  },
};

function resetHooks() {
  hookIndex = 0;
}

const jsx = (type, props, key) => ({ $$type: type, props: props ?? {}, key });
const jsxs = jsx;
const Fragment = Symbol("Fragment");

const prim = {
  Button: "Button",
  DisclosureRow: "DisclosureRow",
};

// ---- 桩：模块加载器 ----
let captured = null;
global.window = {
  __ModuleLoader__: {
    load(entry) {
      const mod = entry.factory((spec) => {
        if (spec === "react") return react;
        if (spec === "react/jsx-runtime") return { jsx, jsxs, Fragment };
        if (spec === "@deepseek-ai/dsh-client-ui-primitives") return prim;
        throw new Error("unexpected require: " + spec);
      });
      captured = { id: entry.id, mod };
    },
  },
};

const origHead = { appendChild() {} };
global.document = {
  head: origHead,
  querySelector: () => null,
  createElement: () => ({ dataset: {}, textContent: "" }),
};

// eslint-disable-next-line no-eval
eval(source);

if (captured === null) throw new Error("loader did not run");
console.log("module id:", captured.id);
console.log("exports:", Object.keys(captured.mod).join(", "));
console.log("inject:", JSON.stringify(captured.mod.inject));

// ---- 桩：ctx ----
const registrations = [];
const ctx = {
  slots: {
    inject(key, callback) {
      console.log("slots.inject(", key, ")");
      callback();
    },
    register(options, component) {
      registrations.push({ options, component });
      return () => {};
    },
  },
};

captured.mod.apply(ctx);
const reg = registrations[0];
console.log("registered slot:", reg.options.name, "priority:", reg.options.priority, "has children:", "children" in reg.options);

// ---- 构造一个假的 PendingApproval ----
const answered = [];
function makePending(reason, toolName, callId) {
  return {
    kind: "approval",
    key: "approval:7",
    sessionId: "s1",
    toolName,
    callId,
    reason,
    answer(outcome) {
      answered.push(outcome);
      return Promise.resolve();
    },
  };
}

const select = reg.options.select;
const okPending = makePending("escalate sandbox to danger-full-access: 写临时脚本到 workspace 外并枚举进程与监听端口。", "write_file", "call_9");
console.log("select(approval) ->", select({ pendingInteraction: okPending }) === okPending);
console.log("select(question) ->", select({ pendingInteraction: { kind: "question" } }));
console.log("select(none) ->", select({ pendingInteraction: null }));

// ---- 渲染（无 useChat 的降级路径）----
resetHooks();
const tree = reg.component({ matched: okPending });
function dump(node, depth) {
  if (node === null || node === undefined) return;
  const pad = "  ".repeat(depth ?? 0);
  if (typeof node === "string") {
    console.log(pad + JSON.stringify(node));
    return;
  }
  if (typeof node.$$type === "string") console.log(pad + "<" + node.$$type + ">");
  const p = node.props ?? {};
  if (p.className) console.log(pad + "  class=" + p.className);
  if (p.title) console.log(pad + "  title=" + JSON.stringify(p.title));
  if (typeof p.children === "string") console.log(pad + "  text=" + JSON.stringify(p.children));
  const kids = [];
  if (p.children !== undefined) kids.push(...[].concat(p.children));
  for (const k of kids) dump(k, (depth ?? 0) + 2);
}
console.log("--- render (no useChat) ---");
dump(tree, 0);

// ---- 渲染（有 useChat 的完整路径）----
resetHooks();
const snapshot = {
  nodes: new Map([
    ["n1", { kind: "turn" }],
    [
      "n2",
      {
        kind: "tool-call",
        data: {
          root: {
            callId: "call_9",
            argsRaw: JSON.stringify({ command: 'python -c "import psutil; print(1)"', description: "枚举进程" }),
          },
        },
      },
    ],
  ]),
};
function useChat(selector) {
  return selector(snapshot);
}
resetHooks();
const tree2 = reg.component({ matched: okPending, useChat });
console.log("--- render (with useChat) ---");
dump(tree2, 0);

// ---- 未知 reason 的兜底 ----
const unknown = makePending("Notion 写操作需要你批准：创建页面", "notion_create");
resetHooks();
console.log("--- render (unknown reason) ---");
dump(reg.component({ matched: unknown }), 0);

// ---- 按钮回调 ----
const buttonTree = tree;
function findButton(node) {
  if (node === null || typeof node !== "object") return null;
  if (node.$$type === "Button") return node;
  const kids = node.props && node.props.children !== undefined ? [].concat(node.props.children) : [];
  for (const k of kids) {
    const found = findButton(k);
    if (found !== null) return found;
  }
  return null;
}
const btn = findButton(buttonTree);
console.log("reject button onClick exists:", typeof btn.props.onClick === "function");
btn.props.onClick();
console.log("answered:", JSON.stringify(answered));
