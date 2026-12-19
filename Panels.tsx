import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { FileCode2, FolderOpen } from "lucide-react";
import { cycles, dir, diff, type Settings, type Module } from "./engine";
import { colors, type Context } from "./Graph";
export function Tree({ files, file, select }: Context) {
  const [q, Q] = useState("");
  function tree(rows: Module[], depth = 0) {
    const folders = Array.from(
      new Set(
        rows
          .filter((x) => x.path.split("/").length > depth + 1)
          .map((x) => x.path.split("/")[depth]),
      ),
    );
    return (
      <div className="tree">
        {folders.map((x) => (
          <details open key={x}>
            <summary>
              <FolderOpen /> {x}
            </summary>
            {tree(
              rows.filter(
                (f) =>
                  f.path.split("/")[depth] === x &&
                  f.path.split("/").length > depth + 1,
              ),
              depth + 1,
            )}
          </details>
        ))}
        {rows
          .filter((f) => f.path.split("/").length === depth + 1)
          .map((f) => (
            <button
              key={f.path}
              className={file === f ? "active" : ""}
              onClick={() => select(f.path)}
            >
              <FileCode2 color={colors[f.lang]} />
              {f.path.split("/").pop()}{" "}
              {f.lang === "Unsupported" && " · text only"}
            </button>
          ))}
      </div>
    );
  }
  const match = files.filter((f) =>
    [f.path, ...f.symbols.map((x) => x.name)].some((x) =>
      x.toLowerCase().includes(q.toLowerCase()),
    ),
  );
  return (
    <>
      <h3>Explorer</h3>
      <input
        placeholder="Find file or symbol"
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      {match.length ? tree(match) : <p>No matches</p>}
    </>
  );
}
const sum = (fs: Module[], k: "loc" | "cc") => fs.reduce((a, f) => a + f[k], 0);
export function Overview({ files, select }: Context) {
  const [filter, F] = useState("All files"),
    [rows, R] = useState(files);
  const functions = files.flatMap((f) => f.symbols.filter((x) => !x.cls)),
    groups = cycles(files),
    packages = (f: Module) =>
      f.refs.filter((r) => r.kind === "external").map((r) => r.name);
  const metrics: [string, number | string, (f: Module) => unknown][] = [
    ["All files", files.length, () => true],
    [
      "Analyzed",
      files.filter((f) => f.lang !== "Unsupported").length,
      (f) => f.lang !== "Unsupported",
    ],
    ["Source lines", sum(files, "loc"), (f) => f.loc],
    ["Functions", functions.length, (f) => f.symbols.some((x) => !x.cls)],
    [
      "Classes",
      files.flatMap((f) => f.symbols.filter((x) => x.cls)).length,
      (f) => f.symbols.some((x) => x.cls),
    ],
    ["Internal edges", files.flatMap((f) => f.out).length, (f) => f.out.length],
    [
      "External imports",
      new Set(files.flatMap(packages)).size,
      (f) => packages(f).length,
    ],
    ["Cycle groups", groups.length, (f) => groups.flat().includes(f.path)],
    [
      "Mean function CC",
      (sum(files, "cc") / (functions.length || 1)).toFixed(2),
      (f) => f.cc,
    ],
  ];
  function show(name: string, list: Module[]) {
    F(name);
    R(list);
    document.getElementById("results")?.scrollIntoView();
  }
  const charts: [string, (f: Module) => string][] = [
    ["Languages · files", (f) => f.lang],
    ["Directories · LOC", (f) => dir(f.path)],
    [
      "File complexity · files",
      (f) => (f.cc < 5 ? "0–4" : f.cc < 10 ? "5–9" : "10+"),
    ],
  ];
  return (
    <article>
      <h2>Repository overview</h2>
      <div className="metrics">
        {metrics.map(([name, n, test]) => (
          <button key={name} onClick={() => show(name, files.filter(test))}>
            <small>{name}</small>
            <b>{n}</b>
          </button>
        ))}
      </div>
      <div className="charts">
        {charts.map(([name, key], i) => {
          const data = Array.from(new Set(files.map(key)))
            .map((label) => {
              const list = files.filter((f) => key(f) === label);
              return {
                label,
                list,
                value: i === 1 ? sum(list, "loc") : list.length,
              };
            })
            .sort((a, b) => b.value - a.value)
            .slice(0, 8);
          return (
            <section key={name}>
              <h4>{name}</h4>
              <ResponsiveContainer width="100%" height={165}>
                <BarChart data={data}>
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: "currentColor" }}
                  />
                  <Tooltip contentStyle={{ background: "var(--panel)" }} />
                  <Bar
                    dataKey="value"
                    radius={4}
                    onClick={(_, j) => show(data[j].label, data[j].list)}
                  >
                    {data.map((d, j) => (
                      <Cell
                        key={j}
                        fill={
                          colors[d.label] ||
                          ["#9080ff", "#47c6b1", "#679dff"][j % 3]
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </section>
          );
        })}
      </div>
      <div className="bar" id="results">
        {filter}
        <button
          onClick={() =>
            show(
              "Largest files",
              [...files].sort((a, b) => b.loc - a.loc),
            )
          }
        >
          Largest files
        </button>
        <button
          onClick={() =>
            show(
              "Most connected",
              [...files].sort((a, b) => degree(b) - degree(a)),
            )
          }
        >
          Most connected
        </button>
      </div>
      <table>
        <thead>
          <tr>
            <th>Path</th>
            <th>LOC</th>
            <th>Complexity</th>
            <th>Links</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => (
            <tr key={f.path} onClick={() => select(f.path)}>
              <td>{f.path}</td>
              <td>{f.loc}</td>
              <td>{f.cc}</td>
              <td>{degree(f)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && "No matching files"}
    </article>
  );
}
function degree(f: Module) {
  return f.incoming.length + f.out.length;
}
export function Compare({
  files,
  projects,
  s,
}: {
  files: Module[];
  projects: Record<string, Module[]>;
  s: Settings;
}) {
  const [id, I] = useState("");
  const before = projects[id];
  const result = before && diff(before, files, s);
  return (
    <article>
      <h2>Compare versions</h2>
      <p>
        Import both snapshots from Home. The active project is the new version.
      </p>
      <select value={id} onChange={(e) => I(e.target.value)}>
        <option value="">Choose baseline</option>
        {Object.keys(projects).map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      {result && (
        <>
          <h3>
            LOC {sum(before, "loc")} → {sum(files, "loc")} · Complexity{" "}
            {sum(before, "cc")} → {sum(files, "cc")}
          </h3>
          <section>
            Modified files · {result.modified.length}
            <p>{result.modified.join(", ")}</p>
          </section>
          {result.changes.map((x) => (
            <section key={x.label}>
              <h4>
                {x.label} · +{x.added.length} / −{x.removed.length}
              </h4>
              {[x.added, x.removed].map((arr, i) => (
                <div key={i} style={{ color: i ? "#e67685" : "#2db497" }}>
                  <div
                    style={{
                      background: "currentColor",
                      height: 5,
                      width:
                        (100 * arr.length) /
                          (x.added.length + x.removed.length || 1) +
                        "%",
                    }}
                  />
                  {arr.map((a, j) => (
                    <div key={j}>
                      {i ? "−" : "+"} {a}
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </article>
  );
}
