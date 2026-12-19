import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Position,
  MarkerType,
  useNodesState,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dagre from "@dagrejs/dagre";
import { useState, useEffect, useMemo } from "react";
import { ArrowRightLeft, FileCode2, Folder, Box } from "lucide-react";
import { dir, cycles, type Module } from "./engine";
export const colors: Record<string, string> = {
  Python: "#47d4b0",
  TypeScript: "#649eff",
  JavaScript: "#efbf55",
  JSX: "#e59d51",
  TSX: "#b18aff",
};
export type Context = {
  files: Module[];
  file: Module;
  select: (p: string, line?: number) => void;
};
export default function Graph({ files, file, select }: Context) {
  const [mode, M] = useState(files.length > 70 ? "Directories" : "Files"),
    [lr, L] = useState(false),
    [lang, A] = useState(""),
    [min, N] = useState(0),
    [cc, C] = useState(0),
    [external, E] = useState(false),
    [loop, D] = useState(false),
    [fold, F] = useState<string[]>([]);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const { layout, edges, truncated } = useMemo(() => {
    const g = new dagre.graphlib.Graph()
      .setGraph({ rankdir: lr ? "LR" : "TB", ranksep: 68, nodesep: 34 })
      .setDefaultEdgeLabel(() => ({}));
    const cyclic = cycles(files).flat(),
      structure = mode === "Symbols";
    const visible = files.filter(
      (f) =>
        (!lang || f.lang === lang) &&
        f.loc >= min &&
        f.cc >= cc &&
        (!loop || cyclic.includes(f.path)),
    );
    const group = (p: string) =>
      mode === "Directories" || fold.includes(dir(p)) ? "dir:" + dir(p) : p;
    const ids = new Map<
      string,
      { title: string; sub: string; color: string; path: string; line?: number }
    >();
    const links = new Map<string, string[]>();
    function link(a: string, b: string) {
      if (a !== b || a === file.path) links.set(JSON.stringify([a, b]), [a, b]);
    }
    if (structure) {
      ids.set(file.path, {
        title: file.path,
        sub: file.lang,
        path: file.path,
        color: "#9282ff",
      });
      file.symbols.forEach((x, i) => {
        ids.set("#" + i, {
          title: x.name,
          sub: (x.cls ? "Class" : "Function") + " · L" + x.line,
          path: file.path,
          color: x.cls ? "#ae97ff" : "#43cbaa",
          line: x.line,
        });
        link(x.parent < 0 ? file.path : "#" + x.parent, "#" + i);
      });
    } else
      for (const f of visible) {
        const key = group(f.path);
        ids.set(
          key,
          key === f.path
            ? {
                title: f.path.split("/").pop()!,
                sub: dir(f.path) + " · " + f.loc + " LOC",
                path: f.path,
                color: colors[f.lang] || "#999",
              }
            : {
                title: dir(f.path),
                sub:
                  visible.filter((v) => dir(v.path) === dir(f.path)).length +
                  " files",
                path: f.path,
                color: "#9482ff",
              },
        );
        for (const p of f.out) link(key, group(p));
        if (external)
          for (const r of f.refs)
            if (r.kind === "external") {
              const id = "pkg:" + r.name;
              ids.set(id, {
                title: r.name,
                sub: "External",
                path: "",
                color: "#e5b251",
              });
              link(key, id);
            }
      }
    const active = structure ? file.path : group(file.path);
    const entries = Array.from(ids)
      .sort(([a], [b]) => Number(b === active) - Number(a === active))
      .slice(0, 140);
    for (const [id] of entries) g.setNode(id, { width: 176, height: 62 });
    const edges = Array.from(links.values())
      .filter(([a, b]) => g.hasNode(a) && g.hasNode(b))
      .map(([source, target], i) => {
        g.setEdge(source, target);
        const stroke =
          source === active
            ? "#9983ff"
            : target === active
              ? "#29c8ab"
              : "#657293";
        return {
          id: String(i),
          source,
          target,
          style: { stroke, strokeWidth: 1.7 },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: stroke,
            width: 18,
            height: 18,
          },
        };
      });
    dagre.layout(g);
    const layout = entries.map(([id, d]) => {
      const { x, y } = g.node(id),
        Icon = id.startsWith("dir:") ? Folder : d.path ? FileCode2 : Box;
      return {
        id,
        position: { x: x - 88, y: y - 31 },
        sourcePosition: lr ? Position.Right : Position.Bottom,
        targetPosition: lr ? Position.Left : Position.Top,
        style: {
          borderColor: id === active ? "#9684ff" : "var(--border)",
          boxShadow: id === active ? "0 0 0 3px #9278ff33" : "",
        },
        data: {
          ...d,
          label: (
            <div className="node" title={d.path || d.title}>
              <Icon color={d.color} />
              <div>
                <strong>{d.title}</strong>
                <small>{d.sub}</small>
              </div>
            </div>
          ),
        },
      };
    });
    return { layout, edges, truncated: ids.size > 140 };
  }, [files, file, mode, lr, lang, min, cc, external, loop, fold]);
  useEffect(() => setNodes(layout), [layout]);
  return (
    <>
      <div className="bar">
        <select
          aria-label="Graph mode"
          value={mode}
          onChange={(e) => M(e.target.value)}
        >
          {["Files", "Directories", "Symbols"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button title="Change layout" onClick={() => L(!lr)}>
          <ArrowRightLeft />
        </button>
        {mode !== "Symbols" && (
          <>
            <select value={lang} onChange={(e) => A(e.target.value)}>
              <option value="">All languages</option>
              {Array.from(new Set(files.map((f) => f.lang))).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <label>
              <input type="checkbox" checked={loop} onChange={() => D(!loop)} />{" "}
              Cycles
            </label>
            <label>
              <input
                type="checkbox"
                checked={external}
                onChange={() => E(!external)}
              />{" "}
              External
            </label>
            <details>
              <summary>Filters</summary>
              <div className="pop">
                Min LOC{" "}
                <input
                  type="number"
                  value={min}
                  onChange={(e) => N(+e.target.value)}
                />{" "}
                Min complexity{" "}
                <input
                  type="number"
                  value={cc}
                  onChange={(e) => C(+e.target.value)}
                />
                {Array.from(new Set(files.map((f) => dir(f.path)))).map((x) => (
                  <button
                    key={x}
                    onClick={() =>
                      F(
                        fold.includes(x)
                          ? fold.filter((y) => x !== y)
                          : [...fold, x],
                      )
                    }
                  >
                    {fold.includes(x) ? "Expand" : "Collapse"} {x}
                  </button>
                ))}
              </div>
            </details>
          </>
        )}
        <small>
          {nodes.length} nodes {truncated && "· capped"} · {edges.length} edges
        </small>
      </div>
      <div className="canvas">
        {!nodes.length ? (
          <p>No matching files</p>
        ) : (
          <ReactFlow
            key={JSON.stringify([
              mode,
              lr,
              lang,
              min,
              cc,
              external,
              loop,
              fold,
              file.path,
            ])}
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onNodeDoubleClick={(_, n) => {
              if (n.data.path) M("Symbols");
            }}
            onNodeClick={(_, n) => {
              if (n.id.startsWith("dir:")) {
                M("Files");
                F(fold.filter((x) => x !== n.id.slice(4)));
              }
              if (n.data.path)
                select(String(n.data.path), n.data.line as number);
            }}
            fitView
            fitViewOptions={{ padding: 0.22, maxZoom: 1.25 }}
            minZoom={0.04}
            nodesConnectable={false}
          >
            <Background color="#7986ad66" gap={20} />
            <Controls style={{ margin: 14 }} />
            <MiniMap
              pannable
              zoomable
              nodeColor="#9282ff"
              style={{ width: 128, height: 85, margin: 14 }}
            />
          </ReactFlow>
        )}
      </div>
    </>
  );
}
