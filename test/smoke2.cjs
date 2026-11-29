// 二级冒烟：专门验证折叠区（DisclosureRow children）里的内容，含 useChat 取命令原文。
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "lib", "client.js"), "utf8");

function makeRuntime() {
  const hookState = [];
  let hookIndex = 0;
  const react = {
    useState(initial) {
      const slot = hookIndex++;
      if (hookState[slot] === undefined) hookState[slot] = typeof initial === "function" ? initial() : initial;
      return [hookState[slot], (next) => { hookState[slot] = typeof next === "function" ? next(hookState[slot]) : next; }];
    },
  };
  const jsx = (type, props, key) => ({ $$type: type, props: props ?? {}, key });
  const prim = { Button: "Button", DisclosureRow: "DisclosureRow" };
  let captured = null;
  global.window = {
    __ModuleLoader__: {
      load(entry) {
        captured = {
          id: entry.id,
          mod: entry.factory((spec) => {
            if (spec === "react") return react;
            if (spec === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
            if (spec === "@deepseek-ai/dsh-client-ui-primitives") return prim;
            throw new Error("unexpected require: " + spec);
          }),
        };
      },
    },
  };
  global.document = { head: { appendChild() {} }, querySelector: () => null, createElement: () => ({ dataset: {}, textContent: "" }) };
  // eslint-disable-next-line no-eval
  eval(source);
  const registrations = [];
  const ctx = { slots: { inject: (k, cb) => cb(), register: (o, c) => registrations.push({ o, c }) } };
  captured.mod.apply(ctx);
  return { reg: registrations[0], resetHooks: () => { hookIndex = 0; } };
}

// 展开函数组件（测试桩没有真正渲染器，需要手动调用组件拿到子树）
function expand(node) {
  if (node === null || node === undefined) return node;
  if (Array.isArray(node)) return node.map(expand);
  if (typeof node !== "object") return node;
  if (typeof node.$$type === "function") return expand(node.$$type(node.props));
  if (node.props && node.props.children !== undefined) {
    return { ...node, props: { ...node.props, children: expand(node.props.children) } };
  }
  return node;
}

function findAll(node, type, out) {
  if (node === null || typeof node !== "object") return out;
  if (node.$$type === type) out.push(node);
  const kids = node.props && node.props.children !== undefined ? [].concat(node.props.children) : [];
  for (const k of kids) findAll(k, type, out);
  return out;
}

function flatten(node) {
  if (node === null || node === undefined) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flatten).join("");
  const kids = node.props && node.props.children !== undefined ? node.props.children : null;
  return kids === null ? "" : flatten(kids);
}

const rt = makeRuntime();
const pending = {
  kind: "approval",
  key: "approval:7",
  toolName: "write_file",
  callId: "call_9",
  reason: "escalate sandbox to danger-full-access: 写临时脚本到 workspace 外并枚举进程与监听端口。",
  answer: () => Promise.resolve(),
};

const snapshot = {
  nodes: new Map([
    ["n1", { kind: "turn" }],
    ["n2", { kind: "tool-call", data: { root: { callId: "call_9", argsRaw: JSON.stringify({ command: 'python -c "import psutil; print(1)"' }) } } }],
  ]),
};
const useChat = (selector) => selector(snapshot);

rt.resetHooks();
const withChat = expand(rt.reg.c({ matched: pending, useChat }));
const rows = findAll(withChat, "DisclosureRow", []);
console.log("[withChat] DisclosureRow count:", rows.length);
console.log("[withChat] title:", JSON.stringify(rows[0].props.title), "open:", rows[0].props.open, "expandable:", rows[0].props.expandable);
console.log("[withChat] folded text:\n" + flatten(rows[0].props.children));

rt.resetHooks();
const noChat = expand(rt.reg.c({ matched: pending }));
const rows2 = findAll(noChat, "DisclosureRow", []);
console.log("\n[noChat] DisclosureRow count:", rows2.length);
console.log("[noChat] folded text:\n" + flatten(rows2[0].props.children));

// 命令截断
rt.resetHooks();
const longCall = { kind: "approval", key: "approval:8", toolName: "shell", callId: "call_long", reason: "escalate sandbox to workspace-write: 长命令测试", answer: () => Promise.resolve() };
const big = "x".repeat(3000);
const snap2 = { nodes: new Map([["n1", { kind: "tool-call", data: { root: { callId: "call_long", argsRaw: JSON.stringify({ command: big }) } } }]]) };
const treeBig = expand(rt.reg.c({ matched: longCall, useChat: (sel) => sel(snap2) }));
const rows3 = findAll(treeBig, "DisclosureRow", []);
const text3 = flatten(rows3[0].props.children);
console.log("\n[truncate] folded length:", text3.length, "| has marker:", text3.includes("后面还有"));

// answered 后再点一次不应重复结算
(async () => {
  let calls = 0;
  const p2 = { kind: "approval", key: "approval:9", toolName: "x", callId: "c", reason: "escalate sandbox to read-only: t", answer: () => { calls += 1; return Promise.resolve(); } };
  rt.resetHooks();
  const t = rt.reg.c({ matched: p2 });
  const btns = findAll(t, "Button", []);
  btns[1].props.onClick();
  btns[1].props.onClick();
  console.log("\n[double-click] answer calls:", calls, "(react 占位 useState 不重渲染，仅确认无同步异常)");
})();
