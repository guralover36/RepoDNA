import Parser from "web-tree-sitter";
import { read, scan, resolve, languages, type Module } from "./engine";
import runtime from "web-tree-sitter/tree-sitter.wasm?url";
import python from "tree-sitter-wasms/out/tree-sitter-python.wasm?url";
import javascript from "tree-sitter-wasms/out/tree-sitter-javascript.wasm?url";
import typescript from "tree-sitter-wasms/out/tree-sitter-typescript.wasm?url";
import tsx from "tree-sitter-wasms/out/tree-sitter-tsx.wasm?url";
self.onmessage = async ({ data: { input, s, sources } }) => {
  try {
    const progress = (msg: string) => postMessage({ msg });
    const data: Record<string, string> =
      sources || (await read(input, s, progress));
    await Parser.init({
      locateFile: () => new URL(runtime, self.location.href).href,
    });
    const parsers = new Map<string, Parser>(),
      files: Module[] = [];
    for (const [path, code] of Object.entries(data)) {
      const lang = languages[path.split(".").pop()!];
      progress("Analyzing " + path);
      if (lang && !parsers.has(lang)) {
        const url =
          (
            { Python: python, TypeScript: typescript, TSX: tsx } as Record<
              string,
              string
            >
          )[lang] || javascript;
        const grammar = await Parser.Language.load(
          new URL(url, self.location.href).href,
        );
        const p = new Parser();
        p.setLanguage(grammar);
        parsers.set(lang, p);
      }
      const file = scan(path, code, parsers.get(lang));
      file.hash = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code)),
        ),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("");
      files.push(file);
    }
    if (!files.some((f) => f.lang !== "Unsupported"))
      throw Error("No supported source files found.");
    resolve(files);
    postMessage({ files });
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
