# RepoDNA

**See the architecture hidden inside your code.**

RepoDNA turns a local folder or ZIP into an interactive dependency map. Investigate why a file is connected, open the relevant source line and compare snapshots without connecting a Git account. All analysis runs in your browser.

![RepoDNA import screen and sample projects](docs/home.png)

## Live demo

Open the application and choose **Explore Demo** on Market API, Storefront or Market Stack. Each demo is a source fixture analyzed on demand. In Market API, follow the cycle between pricing and discounts. Select a file, inspect its imports, then choose **View source**. Try **Diagnostics** to jump to the specific import. The fixtures illustrate architecture and are never executed.

There is no public instance linked yet. Once deployed, the Pages workflow shows the live URL in the repository's deployment environment.

![Market API dependency graph in the production build](docs/graph.png)

## Run locally

### Windows production ZIP

Extract the entire archive and double-click **Start.cmd**. Install either Python 3.10+ (available as python) or Node.js 22+ (available as node) on PATH. The script prefers Python. It serves dist on 127.0.0.1 port 4391 and opens the default browser. Keep the console open while exploring. Press Ctrl+C to stop. If automatic opening fails, use the address printed by the server. No npm install or internet access is required for the built files. Opening index.html directly will fail because workers require an HTTP origin.

### From source

Use Node.js 22.16 or newer with npm. From the folder containing package.json run

~~~sh
npm ci
npm run build
node serve.mjs
~~~

Open [the local build](http://127.0.0.1:4391/RepoDNA/). For development use `npm run dev`. The small launch servers only serve files. There is no analysis backend. Use a modern Chromium browser for the most thoroughly tested experience.

### GitHub Pages

Push the source tree to the root of a GitHub repository. In Settings → Pages, choose GitHub Actions. Push to main or manually run Pages. CI installs locked dependencies, runs unit tests, type-checks, builds, and runs Chromium on the production output under /RepoDNA/. The Pages workflow deploys the verified dist directory. The RepoDNA-local workflow artifact includes the launchers. Relative Vite asset URLs and in-memory navigation support project subpaths. No application secrets are used.

## Explore

- **Architecture** offers three levels of detail. Arrows point from importer to dependency. Violet highlights outgoing links and teal highlights incoming links. Drag nodes, pan, zoom, fit, change direction or use the minimap. Collapse directories under Filters. Select a directory to return to file mode. Symbols shows nesting within the selected file.
- **Overview** shows code size, complexity, dependency counts and language mix. Pick a metric or bar to filter the table. Sort by size or connections, then open a file.
- **Code Explorer** searches paths and symbol names. The read-only Monaco editor shows line numbers, syntax coloring and review markers. Use the inspector to follow references. Drag a sidebar's bottom resize grip on desktop.
- **Diagnostics** explains cycles, coupling, file and class size, function length and branching, missing targets and potential entry points. Adjust thresholds under Settings. No incoming imports can be normal for scripts and framework entry points.
- **Compare** uses the active project as the new version. Return home using the logo and import another snapshot. Duplicate names get numeric suffixes. Choose the older snapshot as baseline. Review SHA-256 content changes, directed edge changes, complexity, LOC and findings.
- **Export** includes JSON with source, metrics and findings CSV, a Markdown summary and PNG or SVG of the current graph view. Fit the graph first to include all visible nodes. SVG uses HTML foreignObject and works best in browsers.

## Architecture

~~~mermaid
flowchart LR
  A[Folder / ZIP / demo] --> B[Dedicated worker]
  B --> C[JSZip and UTF-8 validation]
  C --> D[Tree-sitter WASM]
  D --> E[File metrics and module resolver]
  E --> F[React project state]
  F <--> G[IndexedDB]
  F --> H[SCC and diagnostics]
  F --> I[Dagre and React Flow]
  F --> J[Monaco and Recharts]
  H --> K[Comparison and reports]
~~~

The worker owns decompression, parsing, hashing and dependency resolution. Cancellation terminates the worker. Each syntax tree is reduced to a serializable file record containing source, locations, metrics and directed references. React uses the same records for the map, reports and editor. Keeping the repository snapshot independent of graph coordinates allows grouping and threshold changes without reparsing. Kosaraju's two depth-first traversals identify strongly connected components. Diagnostics and bounded graph layout run on the UI thread.

Built with React, strict TypeScript, Vite, Tailwind CSS, an adapted shadcn/ui Button, Radix Slot, Lucide, React Flow, Dagre, Recharts, Monaco, JSZip, web-tree-sitter, tree-sitter-wasms and idb-keyval. All runtime assets are bundled.

## Method and limits

- Python, JavaScript, JSX, TypeScript and TSX use language grammars. Other UTF-8 files are text only. Partial trees can still produce findings. Source LOC excludes blank and comment-only lines. Sizes use inclusive line spans. Complexity starts at one per function and increments for recognized branches and boolean operators. Nested functions count separately. Top-level branches are excluded.
- Python resolution tries repository-root and relative paths, modules and package initializers. Public top-level definitions approximate exports. JS-family imports include static imports, re-exports and literal require calls. Resolution tries relative files, common extensions, index files and simple nearest tsconfig paths mappings. Type-only edges count. Unmatched bare names generally count as external. External totals count distinct import specifiers, including subpaths. Missing packages cannot always be distinguished from missing local modules.
- Dynamic loading, runtime injection, plugin registration, nested Python source roots, complete CommonJS exports, inherited compiler settings and custom framework resolvers are outside this model. Symbol graphs represent containment, not runtime calls. Treat findings as static heuristics. Diagnostic differences use path, title and detail. Moves appear as removal and addition.
- Defaults allow 600 text candidates, 20 decimal MB compressed and expanded, 500 KB per file. Settings support up to 2,000 files and 100 MB. Exclusions match exact names. Common build folders, lockfiles and binaries are skipped. A shared ZIP wrapper folder is stripped. Archives with malformed metadata, unsupported compression or encryption can fail. Use trusted archives. Limits reduce resource risk but cannot eliminate it.
- Large projects open at directory level above 70 files. Graphs display at most 140 nodes per view. Narrow the filters or search the tree to inspect more. Charts show up to eight groups. Lists are not virtualized. Dense graphs can overlap, and layout resets on selection. Reports cover the entire snapshot except graph images. No portable HTML report or Git integration is included.

## Privacy

Source is treated as data and never run. No telemetry, remote parsing, external fonts, model downloads, authentication or API keys. A hosted page still needs its static assets. To work offline, use the extracted production ZIP. Projects including source persist in IndexedDB on the current browser origin. Settings and theme use local storage. Saved source is not encrypted. Avoid importing credentials and review JSON before sharing. Remove individual projects or clear all projects on Home. Clear site data to also remove preferences. Storage quotas and browser eviction apply.

## Tests and contributions

Stop the local server before tests so port 4391 is free.

~~~sh
npm test
npm run build
npx playwright install chromium
npm run e2e
~~~

Windows tests use installed Google Chrome. Linux CI uses Playwright Chromium. Set the SHOTS environment variable to 1 to refresh the production screenshots. Vitest covers syntax extraction, resolution, complexity, cycles, comparisons, invalid code and ZIP restrictions. Playwright exercises the demos, imports, graph, editor, exports, persistence, comparison, responsive navigation and theme.

For a contribution, open an issue with a minimal anonymized example. Add a regression fixture, run both suites and include screenshots for UI changes. Keep processing local and avoid adding runtime network dependencies.

## License and development

[MIT](LICENSE). Dependencies retain their respective licenses. RepoDNA was developed with AI assistance, including implementation, demo fixtures, tests and documentation.
