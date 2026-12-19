import { it, expect, beforeAll } from "vitest";
import Parser from "web-tree-sitter";
import JSZip from "jszip";
import {
  scan,
  resolve,
  cycles,
  diff,
  allowed,
  read,
  defaults,
  diagnose,
} from "./engine";
const parsers: Record<string, Parser> = {};
beforeAll(async () => {
  await Parser.init();
  for (const key of ["python", "javascript", "typescript", "tsx"]) {
    const p = new Parser();
    p.setLanguage(
      await Parser.Language.load(
        "node_modules/tree-sitter-wasms/out/tree-sitter-" + key + ".wasm",
      ),
    );
    parsers[key] = p;
  }
});
it("extracts Python members, branches and package imports", () => {
  const a = scan(
    "app/a.py",
    "from .b import foo\nimport os\n# hello\n\nclass A:\n    def bar(self,x):\n        if x:\n            return foo()",
    parsers.python,
  );
  const b = scan("app/b.py", "from app import a", parsers.python);
  resolve([a, b]);
  expect(a.out).toEqual(["app/b.py"]);
  expect(a.refs[1].kind).toBe("external");
  expect(a.symbols.map((s) => [s.name, s.line, s.size, s.cc])).toEqual([
    ["A", 5, 4, 0],
    ["bar", 6, 3, 2],
  ]);
  expect([a.loc, a.comments, a.blank]).toEqual([6, 1, 1]);
  expect(cycles([a, b])[0].sort()).toEqual(["app/a.py", "app/b.py"]);
  expect(
    diagnose([a, b], { ...defaults, complexity: 2 }).some(
      (i) => i.title === "High complexity",
    ),
  ).toBe(true);
});
it("resolves JS and TS index and alias paths", () => {
  const a = scan(
    "a.jsx",
    "import x from './b'; export const A=()=> <div/>",
    parsers.javascript,
  );
  const b = scan(
    "b/index.ts",
    "import {C} from '@/C'; const x=require('dep')",
    parsers.typescript,
  );
  const c = scan(
    "src/C.tsx",
    "import './missing'; export function C(){return <div/>}",
    parsers.tsx,
  );
  resolve([
    a,
    b,
    c,
    scan("tsconfig.json", '{"compilerOptions":{"paths":{"@/*":["src/*"]}}}'),
  ]);
  expect(a.out).toEqual([b.path]);
  expect(b.out).toEqual([c.path]);
  expect(b.refs[1].kind).toBe("external");
  expect(c.refs[0].kind).toBe("unresolved");
  expect(c.exports).toHaveLength(1);
  expect(a.symbols[0].name).toBe("A");
});
it("flags malformed files", () =>
  expect(scan("a.py", "def (: ", parsers.python).error).toBeTruthy());
it("compares snapshots", () => {
  const a = scan("a.js", ""),
    b = scan("b.js", "");
  const d = diff([a], [{ ...a, hash: "new" }, b]);
  expect(d.modified).toEqual(["a.js"]);
  expect(d.changes[0].added).toEqual(["b.js"]);
});
it("enforces exclusions", () => {
  expect(allowed("a/node_modules/a.js")).toBe(false);
  expect(allowed("x/tmp/a.py", { ...defaults, exclude: "tmp" })).toBe(false);
});
it("validates ZIP paths and counts", async () => {
  const zip = new JSZip().file("a.js", "ok").file("b.js", "ok");
  const load = async () =>
    read(
      new File([await zip.generateAsync({ type: "arraybuffer" })], "repo.zip"),
      { ...defaults, files: 1 },
      () => {},
    );
  await expect(load()).rejects.toThrow(/limit/);
  zip.file("../bad", "x");
  await expect(
    read(
      new File([await zip.generateAsync({ type: "arraybuffer" })], "repo.zip"),
      defaults,
      () => {},
    ),
  ).rejects.toThrow(/Unsafe/);
});
