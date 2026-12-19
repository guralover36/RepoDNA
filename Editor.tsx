import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import "monaco-editor/esm/vs/basic-languages/python/python.contribution";
import "monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution";
import "monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import type { Module, diagnose } from "./engine";
Object.assign(self, {
  MonacoEnvironment: { getWorker: () => new EditorWorker() },
});
export default function Editor({
  file,
  line,
  light,
  issues,
}: {
  file: Module;
  line: number;
  light: boolean;
  issues: ReturnType<typeof diagnose>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const editor = monaco.editor.create(ref.current!, {
      value: file.code,
      language:
        file.lang === "TSX"
          ? "typescript"
          : file.lang === "JSX"
            ? "javascript"
            : file.lang.toLowerCase(),
      theme: light ? "vs" : "vs-dark",
      readOnly: true,
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 14,
      padding: { top: 18 },
    });
    monaco.editor.setModelMarkers(
      editor.getModel()!,
      "repo",
      issues.map((i) => ({
        severity: monaco.MarkerSeverity.Warning,
        message: i.title + " " + i.detail,
        startLineNumber: i.line,
        endLineNumber: i.line,
        startColumn: 1,
        endColumn: 80,
      })),
    );
    editor.setPosition({ lineNumber: line, column: 1 });
    editor.revealLineInCenter(line);
    return () => editor.dispose();
  }, [file, line, light, issues]);
  return <div ref={ref} style={{ flex: 1, minHeight: 300 }} />;
}
