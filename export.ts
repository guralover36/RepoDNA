import { toPng, toSvg } from "html-to-image";
import type { Module, diagnose } from "./engine";
export async function download(
  type: string,
  files: Module[],
  issues: ReturnType<typeof diagnose>,
) {
  const a = document.createElement("a");
  a.download = "repodna." + type.split(" ").pop();
  function csv(rows: unknown[][]) {
    return rows
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              String(x)
                .replace(/^[=+@\-\t\r]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
  }
  const metrics = files.map((f) => [
    f.path,
    f.lang,
    f.loc,
    f.cc,
    f.blank,
    f.comments,
    f.bytes,
    f.incoming.length,
    f.out.length,
  ]);
  if (type === "png" || type === "svg") {
    const el = document.querySelector<HTMLElement>(".react-flow");
    if (!el) throw Error("Open a nonempty graph first");
    a.href = await (type === "png" ? toPng : toSvg)(el, {
      backgroundColor: getComputedStyle(document.body).backgroundColor,
      width: el.clientWidth,
      height: el.clientHeight,
      pixelRatio: 2,
      filter: (node) => !node.classList?.contains("react-flow__panel"),
    });
  } else {
    const body =
      type === "json"
        ? JSON.stringify({ files, issues }, null, 2)
        : type === "metrics csv"
          ? csv([
              [
                "File",
                "Language",
                "LOC",
                "Complexity",
                "Blank",
                "Comments",
                "Bytes",
                "Incoming",
                "Outgoing",
              ],
              ...metrics,
            ])
          : type === "diagnostics csv"
            ? csv([
                ["File", "Line", "Title", "Suggestion", "Severity"],
                ...issues.map((i) => [
                  i.path,
                  i.line,
                  i.title,
                  i.detail,
                  i.severity,
                ]),
              ])
            : "# RepoDNA architecture report\n\n" +
              files.length +
              " files\n\n" +
              files
                .map(
                  (f) =>
                    "## " +
                    f.path +
                    "\n\n" +
                    f.lang +
                    " · " +
                    f.loc +
                    " LOC · complexity " +
                    f.cc +
                    "\n\nImports: " +
                    f.refs
                      .map((r) => r.to || r.name + " (" + r.kind + ")")
                      .join(", "),
                )
                .join("\n\n") +
              "\n\n## Static heuristics\n\n" +
              issues
                .map(
                  (i) =>
                    "- " +
                    i.severity +
                    " " +
                    i.path +
                    ":" +
                    i.line +
                    " " +
                    i.title +
                    " — " +
                    i.detail,
                )
                .join("\n");
    a.href = URL.createObjectURL(
      new Blob([body], { type: "application/octet-stream" }),
    );
  }
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
