import { createRoot } from "react-dom/client";
import { useState, useMemo, useEffect, useRef, lazy, Suspense } from "react";
import { entries, set, del, clear } from "idb-keyval";
import {
  Dna,
  Sun,
  Moon,
  Settings2,
  ShieldCheck,
  FolderOpen,
  UploadCloud,
  ArrowRight,
  Network,
  PanelsTopLeft,
  Layers,
  Server,
  LayoutDashboard,
  Code2,
  GitCompare,
  TriangleAlert,
  PanelLeft,
  PanelRight,
  Trash2,
  X,
} from "lucide-react";
import { demos } from "./demo";
import Graph from "./Graph";
import { Tree, Compare, Overview } from "./Panels";
import { diagnose, defaults, type Module } from "./engine";
import { Button } from "./Button";
import { download } from "./export";
import "./style.css";
const Editor = lazy(() => import("./Editor"));
const pages = [
  "Overview",
  "Architecture",
  "Code Explorer",
  "Diagnostics",
  "Compare",
  "Settings",
];
function Helix() {
  return (
    <svg className="helix" viewBox="0 0 540 260" aria-hidden>
      <defs>
        <linearGradient id="strand">
          <stop stopColor="#47cfe8" />
          <stop offset=".52" stopColor="#817aff" />
          <stop offset="1" stopColor="#cb8aff" />
        </linearGradient>
      </defs>
      <g transform="rotate(-16 270 130)">
        {Array.from({ length: 85 }, (_, i) => {
          const x = 6.4 * i,
            y = 67 * Math.sin(i * 0.124),
            z = Math.cos(i * 0.124),
            o = Math.min(1, i / 12, (84 - i) / 12);
          return (
            <g key={i} opacity={o}>
              {i % 3 === 0 && (
                <line
                  x1={x}
                  y1={130 + y}
                  x2={x}
                  y2={130 - y}
                  stroke="#948bff"
                  opacity=".52"
                  strokeWidth="1.4"
                />
              )}
              {[-1, 1].map((d) => (
                <g key={d} opacity={0.68 + 0.31 * z * d}>
                  <circle
                    cx={x}
                    cy={130 + y * d}
                    r={4 + 1.9 * z * d}
                    fill={d === 1 ? "#9384ff" : i < 44 ? "#59ceff" : "#d597ff"}
                  />
                  <circle
                    cx={x}
                    cy={130 + y * d + 18 * d}
                    r="1.4"
                    fill="#acaaff"
                  />
                </g>
              ))}
            </g>
          );
        })}
        {Array.from({ length: 100 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 173) % 530}
            cy={(i * i * 17) % 252}
            r={i % 4 === 0 ? 2 : 0.9}
            fill="#9688ff"
            opacity=".45"
          />
        ))}
      </g>
    </svg>
  );
}
function App() {
  const [light, T] = useState(localStorage.theme === "light"),
    [page, P] = useState("Home"),
    [projects, J] = useState<Record<string, Module[]>>({}),
    [id, I] = useState(""),
    [path, H] = useState(""),
    [line, L] = useState(1),
    [msg, M] = useState(""),
    [err, B] = useState(""),
    [left, A] = useState(innerWidth > 850),
    [right, R] = useState(innerWidth > 850),
    [s, S] = useState<typeof defaults>(
      JSON.parse(localStorage.settings || "null") || defaults,
    );
  const worker = useRef<Worker | null>(null),
    zip = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  useEffect(() => {
    document.body.classList.toggle("light", light);
    localStorage.theme = light ? "light" : "dark";
  }, [light]);
  useEffect(() => {
    entries<string, Module[]>()
      .then((rows) => J((old) => ({ ...Object.fromEntries(rows), ...old })))
      .catch(() => B("Local storage unavailable"));
  }, []);
  const files = projects[id],
    file = files?.find((f) => f.path === path) || files?.[0];
  const issues = useMemo(() => (files ? diagnose(files, s) : []), [files, s]),
    related = useMemo(
      () => issues.filter((i) => i.path === file?.path),
      [issues, file],
    );
  function select(p: string, l = 1) {
    H(p);
    L(l);
    if (innerWidth < 850) {
      A(false);
      R(false);
    }
  }
  function code(p: string, l = 1) {
    select(p, l);
    P("Code Explorer");
  }
  function open(name: string) {
    I(name);
    select("");
    P("Architecture");
  }
  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    M("");
  }
  function start(name: string, input?: File | File[]) {
    cancel();
    B("");
    M("Preparing analysis…");
    const w = (worker.current = new Worker(
      new URL("./worker.ts", import.meta.url),
      { type: "module" },
    ));
    w.onerror = (e) => {
      cancel();
      B(e.message || "Analysis worker failed");
    };
    w.onmessage = ({ data }) => {
      if (worker.current !== w) return;
      if (data.msg) return M(data.msg);
      cancel();
      if (data.error) return B(data.error);
      let key = name,
        i = 2;
      while (projects[key] && input) key = name + " (" + i++ + ")";
      J((old) => ({ ...old, [key]: data.files }));
      open(key);
      set(key, data.files).catch(() =>
        B("Storage full. Project available for this session only."),
      );
    };
    w.postMessage({ s, input, sources: input ? undefined : demos[name] });
  }
  const workspace = page === "Architecture" || page === "Code Explorer";
  const ctx = { files, file, select };
  return (
    <>
      <header>
        <button className="brand" onClick={() => P("Home")}>
          <Dna />
          Repo<span>DNA</span>
        </button>
        {page !== "Home" && files && (
          <select
            aria-label="Repository"
            value={id}
            onChange={(e) =>
              e.target.value ? open(e.target.value) : P("Home")
            }
          >
            <option value="">+ Import repository</option>
            {Object.keys(projects).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
        <div className="grow" />
        <small className="privacy">
          <ShieldCheck /> Local processing
        </small>
        <button title="Switch theme" onClick={() => T(!light)}>
          {light ? <Moon /> : <Sun />}
        </button>
        <button title="Settings" onClick={() => P("Settings")}>
          <Settings2 />
        </button>
      </header>
      {err && (
        <div role="alert">
          {err}
          <button onClick={() => B("")}>
            <X />
          </button>
        </div>
      )}
      {msg && (
        <div className="overlay">
          <section>
            <progress />
            <p>{msg}</p>
            <Button onClick={cancel}>Cancel</Button>
          </section>
        </div>
      )}
      {page === "Home" ? (
        <main>
          <div className="hero">
            <div>
              <h1>
                See the architecture
                <br />
                <span>hidden inside your code.</span>
              </h1>
              <p>
                Explore dependencies, inspect source, and uncover structural
                issues.
                <br />
                Everything runs privately in your browser.
              </p>
            </div>
            <Helix />
          </div>
          <div
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files[0];
              if (f) start(f.name, f);
            }}
          >
            <i>
              <UploadCloud />
            </i>
            <div className="grow">
              <h2>Import repository</h2>
              <small>Drop a ZIP here or choose a local folder</small>
            </div>
            <input
              hidden
              type="file"
              accept=".zip"
              ref={zip}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) start(f.name, f);
                e.target.value = "";
              }}
            />
            <input
              hidden
              type="file"
              multiple
              {...{ webkitdirectory: "" }}
              ref={folder}
              onChange={(e) => {
                const fs = Array.from(e.target.files || []);
                if (fs.length)
                  start(fs[0].webkitRelativePath.split("/")[0], fs);
                e.target.value = "";
              }}
            />
            <Button variant="outline" onClick={() => folder.current?.click()}>
              <FolderOpen />
              Open folder
            </Button>
            <Button onClick={() => zip.current?.click()}>
              <UploadCloud />
              Select ZIP
            </Button>
          </div>
          <h2 className="demoTitle">Explore a demo</h2>
          <div className="cards">
            {Object.keys(demos).map((name, i) => {
              const Icon = [Server, PanelsTopLeft, Layers][i];
              return (
                <button
                  className={"card c" + i}
                  key={name}
                  onClick={() => start(name)}
                >
                  <div className="row">
                    <i>
                      <Icon />
                    </i>
                    <small>{["Backend", "Frontend", "Full stack"][i]}</small>
                  </div>
                  <h2>{name}</h2>
                  <p>
                    {
                      [
                        "Python · FastAPI",
                        "React · TypeScript",
                        "Python · React · TypeScript",
                      ][i]
                    }
                  </p>
                  <strong>
                    Explore Demo <ArrowRight />
                  </strong>
                </button>
              );
            })}
          </div>
          {Object.keys(projects).length > 0 && (
            <>
              <div className="row demoTitle">
                <h2>Saved locally</h2>
                <button
                  onClick={async () => {
                    if (confirm("Remove all saved projects?")) {
                      await clear();
                      J({});
                      I("");
                    }
                  }}
                >
                  Clear all
                </button>
              </div>
              {Object.keys(projects).map((x) => (
                <div className="row" key={x}>
                  <button onClick={() => open(x)}>{x}</button>
                  <button
                    title="Remove project"
                    onClick={async () => {
                      await del(x);
                      const copy = { ...projects };
                      delete copy[x];
                      J(copy);
                      if (x === id) I("");
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
        </main>
      ) : (
        <>
          <nav>
            {files &&
              pages.map((x, i) => {
                const Icon = [
                  LayoutDashboard,
                  Network,
                  Code2,
                  TriangleAlert,
                  GitCompare,
                  Settings2,
                ][i];
                return (
                  <button
                    key={x}
                    className={page === x ? "active" : ""}
                    onClick={() => P(x)}
                  >
                    <Icon />
                    {x}
                    {i === 3 ? " " + issues.length : ""}
                  </button>
                );
              })}
            {files && (
              <select
                aria-label="Export"
                value=""
                onChange={(e) =>
                  download(e.target.value, files, issues).catch((e) =>
                    B(String(e)),
                  )
                }
              >
                <option value="" disabled>
                  ↓ Export
                </option>
                {[
                  "json",
                  "metrics csv",
                  "diagnostics csv",
                  "md",
                  ...(page === "Architecture" ? ["png", "svg"] : []),
                ].map((x) => (
                  <option key={x} value={x}>
                    {x === "json" ? "JSON (includes source)" : x}
                  </option>
                ))}
              </select>
            )}
          </nav>
          {page === "Settings" ? (
            <article>
              <h2>Analysis settings</h2>
              <p>
                Thresholds update immediately. Import limits and exclusions
                apply to future imports.
              </p>
              {Object.entries(s).map(([k, v], i) => (
                <label className="row" key={k}>
                  {
                    [
                      "Maximum files",
                      "Archive and expanded limit (MB)",
                      "Excluded names, comma separated",
                      "Module connections",
                      "Source lines",
                      "Function length",
                      "Function complexity",
                      "Class length",
                    ][i]
                  }
                  <input
                    type={typeof v === "string" ? "text" : "number"}
                    min={1}
                    value={v}
                    onChange={(e) => {
                      const a = {
                        ...s,
                        [k]:
                          typeof v === "string"
                            ? e.target.value
                            : Math.max(
                                1,
                                Math.min(
                                  i === 0 ? 2000 : i === 1 ? 100 : 100000,
                                  +e.target.value,
                                ),
                              ),
                      };
                      S(a);
                      localStorage.settings = JSON.stringify(a);
                    }}
                  />
                </label>
              ))}
              <Button onClick={() => P(files ? "Architecture" : "Home")}>
                Done
              </Button>
            </article>
          ) : page === "Overview" ? (
            <Overview {...ctx} select={code} />
          ) : page === "Compare" ? (
            <Compare files={files} projects={projects} s={s} />
          ) : page === "Diagnostics" ? (
            <article>
              <h2>Diagnostics</h2>
              <p>
                Static heuristics for review. These findings may be intentional.
              </p>
              {!issues.length && "No findings"}
              {issues.map((i, j) => (
                <button
                  key={j}
                  className="issue"
                  onClick={() => code(i.path, i.line)}
                >
                  <strong>
                    {i.severity} · {i.title}
                  </strong>{" "}
                  {i.path}:{i.line}
                  <small>{i.detail}</small>
                </button>
              ))}
            </article>
          ) : (
            workspace && (
              <div className="workspace">
                {left && (
                  <aside>
                    <Tree {...ctx} />
                  </aside>
                )}
                <div className="center">
                  <div className="bar">
                    <button
                      title="Explorer"
                      onClick={() => {
                        A(!left);
                        if (innerWidth < 850) R(false);
                      }}
                    >
                      <PanelLeft />
                    </button>
                    <b className="grow">
                      {file.path} : {line}
                    </b>
                    <button
                      title="Inspector"
                      onClick={() => {
                        R(!right);
                        if (innerWidth < 850) A(false);
                      }}
                    >
                      <PanelRight />
                    </button>
                  </div>
                  {page === "Architecture" ? (
                    <Graph {...ctx} />
                  ) : (
                    <Suspense fallback="Loading editor…">
                      <Editor
                        file={file}
                        line={line}
                        light={light}
                        issues={related}
                      />
                    </Suspense>
                  )}
                </div>
                {right && (
                  <aside className="right">
                    <div>
                      <h3>Inspector</h3>
                      <h4>{file.path}</h4>
                      <small>
                        {file.lang} · {file.bytes} bytes
                      </small>
                      <p>
                        {file.loc} LOC · {file.cc} complexity
                      </p>
                      <Button onClick={() => code(file.path, line)}>
                        View source <Code2 />
                      </Button>
                      <p>
                        {file.symbols.filter((x) => x.cls).length} classes ·{" "}
                        {file.symbols.filter((x) => !x.cls).length} functions
                      </p>
                      <h3>Outline · {file.symbols.length}</h3>
                      {file.symbols.map((x, j) => (
                        <button key={j} onClick={() => code(file.path, x.line)}>
                          {x.cls ? "class" : "ƒ"} {x.name} · L{x.line} ·{" "}
                          {x.size} lines
                        </button>
                      ))}
                      <h3>Incoming · {file.incoming.length}</h3>
                      {file.incoming.map((p) => (
                        <button key={p} onClick={() => select(p)}>
                          {p}
                        </button>
                      ))}
                      <h3>Imports · {file.refs.length}</h3>
                      {file.refs.map((r, j) => (
                        <button
                          key={j}
                          onClick={() =>
                            r.to ? select(r.to) : code(file.path, r.line)
                          }
                        >
                          {r.to || r.name + " · " + r.kind}
                        </button>
                      ))}
                      <h3>Exports</h3>
                      {file.exports.map((x, j) => (
                        <p key={j}>{x}</p>
                      ))}
                      <h3>Findings</h3>
                      {related.map((i, j) => (
                        <button key={j} onClick={() => code(file.path, i.line)}>
                          {i.title}
                        </button>
                      ))}
                    </div>
                  </aside>
                )}
              </div>
            )
          )}
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
