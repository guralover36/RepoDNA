import Parser from "web-tree-sitter";
import JSZip from "jszip";
import { parse } from "jsonc-parser";
import type { Sources } from "./demo";
export const defaults = {
  files: 600,
  MB: 20,
  exclude: "",
  coupling: 6,
  lines: 350,
  length: 60,
  complexity: 10,
  classSize: 180,
};
export type Settings = typeof defaults;
export function allowed(p: string, s = defaults) {
  if (/(^\/|\\|:|(^|\/)\.\.(\/|$)|[\x00-\x1f])/.test(p) || p.length > 512)
    throw Error("Unsafe archive path");
  const skip = [
    "node_modules",
    ".git",
    ".venv",
    "venv",
    "__pycache__",
    "dist",
    "build",
    "coverage",
    "__MACOSX",
    "package-lock.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    "target",
    ...s.exclude.split(",").map((x) => x.trim()),
  ];
  return (
    !p.split("/").some((x) => skip.includes(x)) &&
    !/\.(lock|png|jpe?g|woff2?|zip|exe|pdf|map|min.js|wasm|gif|pyc|ico)$/i.test(
      p,
    )
  );
}
export async function read(
  input: File | File[],
  s: Settings,
  progress: (m: string) => void,
) {
  const limit = s.MB * 1e6,
    out: Sources = Object.create(null);
  let bytes = 0,
    count = 0;
  async function add(
    path: string,
    size: number,
    get: () => Promise<Uint8Array>,
  ) {
    if (!allowed(path, s)) return;
    if (++count > s.files || (bytes += size) > limit || size > 500000)
      throw Error("Import limit exceeded (500 KB per file). Check Settings.");
    progress("Reading " + path);
    const data = await get();
    if (data.length !== size) throw Error("Invalid size");
    if (!data.includes(0)) {
      try {
        out[path] = new TextDecoder("utf-8", { fatal: true }).decode(data);
      } catch {}
    }
  }
  if (Array.isArray(input)) {
    for (const f of input)
      await add(
        f.webkitRelativePath.split("/").slice(1).join("/") || f.name,
        f.size,
        async () => new Uint8Array(await f.arrayBuffer()),
      );
  } else {
    if (input.size > limit) throw Error("Archive too large");
    const zip = await JSZip.loadAsync(await input.arrayBuffer());
    for (const f of Object.values(zip.files)) {
      if (f.dir) continue;
      allowed(f.unsafeOriginalName || f.name, s);
      const size = (f as unknown as { _data: { uncompressedSize: number } })
        ._data.uncompressedSize;
      await add(
        f.name,
        size,
        () =>
          new Promise((resolve, reject) => {
            const buf = new Uint8Array(size);
            let i = 0;
            const stream = (f as any).internalStream("uint8array");
            stream
              .on("data", (chunk: Uint8Array) => {
                if (i + chunk.length > size) {
                  stream.pause();
                  reject(Error("Invalid archive size"));
                  return;
                }
                buf.set(chunk, i);
                i += chunk.length;
              })
              .on("error", reject)
              .on("end", () =>
                i === size ? resolve(buf) : reject(Error("Truncated ZIP")),
              )
              .resume();
          }),
      );
    }
    const root = Object.keys(out)[0]?.split("/")[0] + "/";
    if (Object.keys(out).every((k) => k.startsWith(root)))
      return Object.fromEntries(
        Object.entries(out).map(([k, v]) => [k.slice(root.length), v]),
      );
  }
  return out;
}
export const languages: Record<string, string> = {
  py: "Python",
  ts: "TypeScript",
  tsx: "TSX",
  jsx: "JSX",
  js: "JavaScript",
  mjs: "JavaScript",
  cjs: "JavaScript",
};
export const dir = (p: string) => p.split("/").slice(0, -1).join("/") || ".";
function normalize(p: string) {
  const parts: string[] = [];
  for (const x of p.split("/"))
    if (x === "..") {
      if (!parts.length) return "../" + p;
      parts.pop();
    } else if (x && x !== ".") parts.push(x);
  return parts.join("/");
}
type Sym = {
  name: string;
  line: number;
  size: number;
  cc: number;
  cls: boolean;
  parent: number;
};
type Ref = { name: string; line: number; to?: string; kind: string };
export function scan(path: string, code: string, parser?: Parser) {
  const lang = Object.hasOwn(languages, path.split(".").pop()!)
      ? languages[path.split(".").pop()!]
      : "Unsupported",
    py = lang === "Python";
  const symbols: Sym[] = [],
    refs: Ref[] = [],
    exports: string[] = [],
    comments = new Set<number>();
  let error = "";
  if (parser) {
    try {
      const tree = parser.parse(code),
        root = tree.rootNode;
      if (root.hasError()) error = "Syntax error (partial analysis)";
      function visit(n: Parser.SyntaxNode, parent = -1) {
        const t = n.type,
          line = n.startPosition.row + 1,
          end = n.endPosition.row + 1;
        const ref = (name: string) =>
          refs.push({ name, line, kind: "external" });
        if (t === "comment") {
          for (let i = line; i <= end; i++)
            if (
              (i > line ||
                !rows[i - 1].slice(0, n.startPosition.column).trim()) &&
              (i < end || !rows[i - 1].slice(n.endPosition.column).trim())
            )
              comments.add(i);
        }
        if (py && t === "import_statement")
          for (const a of n.namedChildren) ref(a.text.split(/\s+as\s+/)[0]);
        if (t === "import_from_statement") {
          const base = n.childForFieldName("module_name")?.text || "";
          for (const a of n.namedChildren.slice(1))
            ref(
              base +
                (base.endsWith(".") ? "" : ".") +
                a.text.split(/\s+as\s+/)[0],
            );
        }
        if (!py) {
          if (t === "export_statement")
            exports.push(n.text.split("\n")[0].slice(0, 100));
          const src = n.childForFieldName("source");
          if (
            (t === "import_statement" || t === "export_statement") &&
            src?.type === "string"
          )
            ref(src.text.slice(1, -1));
          if (
            t === "call_expression" &&
            n.childForFieldName("function")?.text === "require"
          ) {
            const a = n.childForFieldName("arguments")?.namedChildren[0];
            if (a?.type === "string") ref(a.text.slice(1, -1));
          }
        }
        if (
          /^(class_definition|class_declaration|function_definition|function_declaration|generator_function_declaration|method_definition|arrow_function|function_expression)$/.test(
            t,
          )
        ) {
          const name =
            n.childForFieldName("name")?.text ||
            n.parent?.childForFieldName("name")?.text ||
            "(anonymous)";
          if (py && parent < 0 && !name.startsWith("_")) exports.push(name);
          parent =
            symbols.push({
              name,
              line,
              size: end - line + 1,
              cls: t.startsWith("class"),
              cc: t.startsWith("class") ? 0 : 1,
              parent,
            }) - 1;
        }
        if (
          parent >= 0 &&
          symbols[parent].cc &&
          (/^(if_statement|elif_clause|except_clause|catch_clause|while_statement|for_statement|for_in_statement|conditional_expression|ternary_expression|switch_case|boolean_operator)$/.test(
            t,
          ) ||
            (t === "binary_expression" &&
              ["&&", "||", "??"].includes(
                n.childForFieldName("operator")?.text || "",
              )))
        )
          symbols[parent].cc++;
        for (const child of n.namedChildren) visit(child, parent);
      }
      const rows = code.split("\n");
      visit(root);
      tree.delete();
    } catch {
      error = "Parser failed";
    }
  }
  const lines = code ? code.replace(/\n$/, "").split("\n") : [],
    blank = lines.filter((x) => !x.trim()).length;
  return {
    path,
    code,
    lang,
    symbols,
    refs,
    exports,
    error,
    blank,
    comments: comments.size,
    loc: parser
      ? lines.filter((x, i) => x.trim() && !comments.has(i + 1)).length
      : 0,
    cc: symbols.reduce((a, b) => a + b.cc, 0),
    incoming: [] as string[],
    out: [] as string[],
    hash: "",
    bytes: new TextEncoder().encode(code).length,
  };
}
export type Module = ReturnType<typeof scan>;
export function resolve(files: Module[]) {
  const map = new Map(files.map((f) => [f.path, f]));
  for (const f of files) {
    const py = f.lang === "Python";
    const config = files
      .filter(
        (x) =>
          /(^|\/)tsconfig.json$/.test(x.path) &&
          (dir(x.path) === "." || f.path.startsWith(dir(x.path) + "/")),
      )
      .sort((a, b) => b.path.length - a.path.length)[0];
    const opts = config && parse(config.code)?.compilerOptions;
    for (const r of f.refs) {
      const n = r.name,
        rel = n.startsWith("."),
        dots = n.match(/^\.+/)?.[0].length || 0;
      let base = py
        ? (rel ? dir(f.path) + "/" + "../".repeat(dots - 1) : "") +
          n.slice(dots).replaceAll(".", "/")
        : rel
          ? dir(f.path) + "/" + n
          : n;
      let local = rel;
      if (!py && !rel && opts)
        for (const [key, list] of Object.entries(opts.paths || {})) {
          const prefix = key.split("*")[0];
          if (
            (key === n || (key.endsWith("*") && n.startsWith(prefix))) &&
            Array.isArray(list) &&
            typeof list[0] === "string"
          ) {
            base =
              dir(config!.path) +
              "/" +
              (opts.baseUrl || ".") +
              "/" +
              list[0].replace("*", n.slice(prefix.length));
            local = true;
            break;
          }
        }
      if (!py && !local) continue;
      base = normalize(base);
      const find = (b: string) =>
        py
          ? [b + ".py", b + "/__init__.py"].find((x) => map.has(x))
          : [
              b,
              ...["ts", "tsx", "js", "jsx", "mjs", "cjs"].flatMap((e) => [
                b + "." + e,
                b + "/index." + e,
                b.replace(/\.js$/, "") + "." + e,
              ]),
            ].find((x) => map.has(x));
      let to = find(base);
      if (py && /^\s*from\b/.test(f.code.split("\n")[r.line - 1]))
        to ??= find(base.split("/").slice(0, -1).join("/"));
      if (to) {
        r.to = to;
        r.kind = "internal";
        if (!f.out.includes(to)) {
          f.out.push(to);
          map.get(to)!.incoming.push(f.path);
        }
      } else if (
        local ||
        (py && files.some((x) => x.path.startsWith(base.split("/")[0] + "/")))
      )
        r.kind = "unresolved";
    }
  }
}
export function cycles(files: Module[]) {
  const map = new Map(files.map((f) => [f.path, f])),
    seen = new Set<string>(),
    order: string[] = [],
    groups: string[][] = [];
  function dfs(p: string, group?: string[]) {
    if (seen.has(p)) return;
    seen.add(p);
    const f = map.get(p)!;
    for (const q of group ? f.incoming : f.out) dfs(q, group);
    if (group) group.push(p);
    else order.push(p);
  }
  for (const p of map.keys()) dfs(p);
  seen.clear();
  for (const p of order.reverse()) {
    const g: string[] = [];
    dfs(p, g);
    if (g.length > 1 || (g.length && map.get(p)!.out.includes(p)))
      groups.push(g);
  }
  return groups;
}
export function diagnose(files: Module[], s = defaults) {
  const groups = cycles(files);
  return files.flatMap((f) => {
    const issues: {
      path: string;
      line: number;
      title: string;
      detail: string;
      severity: string;
    }[] = [];
    function add(
      title: string,
      detail: string,
      line = 1,
      severity = "Warning",
    ) {
      issues.push({ path: f.path, line, title, detail, severity });
    }
    const g = groups.find((g) => g.includes(f.path));
    if (g)
      add(
        "Circular dependency",
        g.join(", ") + ". Extract shared contracts.",
        f.refs.find((r) => g.includes(r.to!))?.line,
        "High",
      );
    if (f.error) add(f.error, "Check syntax and encoding.", 1, "High");
    if (!f.incoming.length && f.lang !== "Unsupported")
      add(
        "No incoming imports",
        "May be an entry point. Verify runtime usage.",
        1,
        "Info",
      );
    if (f.out.length + f.incoming.length >= s.coupling)
      add("Highly coupled", "Many connections. Separate responsibilities.");
    if (f.loc >= s.lines) add("Large file", "Split independent features.");
    for (const r of f.refs)
      if (r.kind === "unresolved")
        add(
          "Unresolved import",
          r.name + " Â· Verify the path and aliases.",
          r.line,
        );
    for (const x of f.symbols) {
      if (x.size >= (x.cls ? s.classSize : s.length))
        add(
          x.cls ? "Large class" : "Long function",
          x.name + " Â· Extract smaller units.",
          x.line,
        );
      if (x.cc >= s.complexity)
        add("High complexity", x.name + " Â· Simplify branches.", x.line);
    }
    return issues;
  });
}
export function diff(a: Module[], b: Module[], s = defaults) {
  const values = (fs: Module[]) => [
    fs.map((f) => f.path),
    fs.flatMap((f) => f.out.map((p) => f.path + " â†’ " + p)),
    diagnose(fs, s).map((i) => i.path + " " + i.title + " " + i.detail),
  ];
  const x = values(a),
    y = values(b);
  return {
    modified: b
      .filter((f) => a.some((o) => o.path === f.path && o.hash !== f.hash))
      .map((f) => f.path),
    changes: ["Files", "Edges", "Diagnostics"].map((label, i) => ({
      label,
      added: y[i].filter((k) => !x[i].includes(k)),
      removed: x[i].filter((k) => !y[i].includes(k)),
    })),
  };
}
