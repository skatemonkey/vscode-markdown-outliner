# VSCode Markdown Outliner

A VSCode extension that adds collapsible sections to the markdown preview, making it easy to navigate and organize long documents.

**Repository**: https://github.com/timabell/vscode-markdown-outliner

**Marketplace**: https://marketplace.visualstudio.com/items?itemName=timabell.markdown-outliner

![screenshot of vscode with plugin in action](doc/screenshot.png)

## Features

- **Collapsible Headings**: Click the triangle icon next to any heading to collapse/expand all content under that heading
- **Collapsible Lists**: Fold content within list items, including nested lists, paragraphs, tables, quotes, and code
- **Context Menu**: Right-click any triangle icon for options to collapse/expand all sections
- **Table of Contents**: Hover over the heading rail for a floating outline, or pin it as a right sidebar, with the current section highlighted as you scroll
- **Adjustable Page Width**: Open the small width control and slide to resize a centered reading column, with your preference remembered
- **Expand Wide Tables**: Expand or restore wide tables and flow layouts together with the icon below Page width
- **Persistent State**: Your collapse/expand preferences are saved and restored when you reopen files

## Usage

1. Open any markdown file in VSCode
2. Open the preview pane (Ctrl/Cmd + Shift + V)
3. Hover over a heading or parent list item to reveal its triangle icon (▶/▼), then click the icon to collapse/expand it. Toggles sit in the left margin, before heading text or the list's bullet or number, and stay visible while collapsed. Heading and list triangles share one small size and stay steady on hover. Their click area extends into the left margin without moving the text or covering its marker; you can also focus a toggle with Tab and use Enter or Space. Bullets and numbers at the same nesting level share a starting edge, with each toggle close to its marker.
4. Right-click any triangle icon to access:
   - **Collapse All** - Collapse all nested sections under this heading/list
   - **Expand All** - Expand all nested sections under this heading/list
   - **Collapse All in Document** - Collapse all sections in the entire document
   - **Expand All in Document** - Expand all sections in the entire document

### Headings

Headings use compact spacing before their content while retaining separation between sections, whether expanded or collapsed.

When you collapse a heading, all content up to the next heading of the same or higher level will be hidden. Headings inside list items use the list item's folding control.

Example:
```markdown
## Section 1
Content here...
### Subsection 1.1
More content...
## Section 2
```

Clicking the triangle at the start of the "Section 1" heading will hide everything until "Section 2".

### Lists

List items with additional block content get collapse/expand controls. Folding keeps the opening text or block visible and hides subsequent content. Nested items retain their independent collapsed states.

Markers start at the same edge across separate lists. Each item reserves only the space its own marker needs, so longer numbers move their own text without widening neighboring bullets or numbers. Wrapped lines align with that item's text. Nested markers use a consistent indent, independent of the parent's number length. Native bullets and numbering, including starting numbers, reversed lists, and explicit item values, are preserved.

Paragraphs and nested lists inside an item use compact gaps. Normal text line spacing and the separation around headings stay readable. Toggle targets fit the first line's height so adjacent items remain independently clickable.

For example:

```markdown
- Item 1
  - Sub-item 1.1
  - Sub-item 1.2
- Item 2
```

### Floating Table of Contents

The slim rail on the right represents all H1–H6 headings with short lines. Line lengths reflect heading depth, and the bright line marks the current section. Hover over the rail to reveal the full outline without moving or resizing the page. Subheadings are indented and the current section uses the theme's accent color.

- When the first heading is the document's only H1, it appears as a compact, clickable page title above the scrolling sections. H2 entries start at the left edge; H3 and deeper headings are indented beneath them. The title stays visible as the list scrolls, with long titles limited to two lines and their full text available on hover. Documents with several H1s or no opening H1 keep their normal hierarchy. This applies to both the floating outline and the pinned sidebar.

- Click an entry to reveal its section and scroll to it. Navigation expands the selected section and any folded parents, while keeping unrelated sections and nested children folded. The floating outline then returns to the rail.
- The destination heading briefly gets a soft theme-colored highlight after scrolling settles, then fades back to normal. Reduced-motion users get a temporary static highlight. This also works when navigating from search or the pinned sidebar.
- Move the pointer away, click outside, or press **Escape** to dismiss the floating outline. Moving from the rail into the panel keeps it open.
- The small sidebar icon in the top-right corner pins the outline in a full-height right column. Hover or keyboard focus shows **Open in Sidebar**. Once pinned, the same spot shows **×** to close the sidebar and return to the rail. Neither mode has a footer. The sidebar stays open during navigation and remembers this choice across reloads; **Escape** also closes it while focused inside.
- Only the pinned sidebar reserves reading space on wide previews. On narrow previews it overlays the page so the text keeps its readable width.
- Drag the sidebar's left edge to resize it; the width is remembered across reloads and adapts to the available space. Keyboard users can Tab to the edge and use **Left/Right** arrows (**Shift** for larger steps), or **Home/End** for the minimum/maximum width. **Escape** cancels an ongoing drag.
- Press **/** while focused in the TOC to reveal search. Type words to filter headings, use **Up/Down** to choose a result, and **Enter** to jump to it. **Escape** closes search and restores the full outline before a second Escape dismisses the TOC. Search stays hidden until requested and resets after navigation or closing the outline.
- Search highlights matching text and includes the page title as a regular result while search is open. Identical result titles show a muted parent label, expanded to a short ancestor path when needed; repeated titles under the same parent get an occurrence number. These details disappear when the query is cleared.
- The list updates as headings change and follows the VS Code theme. Long outlines scroll within the panel, and long titles wrap.
- Touch users can tap the rail. Use **Tab** to reach it and **Enter** or **Space** to open the outline and focus the current heading. Keyboard focus keeps the outline open until you leave its controls or dismiss it. Navigation respects reduced-motion preferences.
- Documents without headings hide the TOC entirely.

### Page Width

Click the small **Page width** icon at the top right of the preview to open a compact slider. Slide left for a narrower column or right for a wider one; the document resizes immediately and stays centered. The rightmost position uses the full available width.

- The initial column is 800 px wide. Your chosen width is saved across reloads, independently of the TOC sidebar width.
- A pinned TOC on a wide preview reserves its own space; the document centers in the remaining area. Narrow previews fit the column to the available space without overwriting your preference. When the page cannot accommodate a column wider than 480 px, the slider is disabled until more space is available.
- Use **Arrow keys**, **Home**, or **End** while focused on the slider. Press **Escape**, click outside, or click the width icon again to dismiss it. The popover also closes when keyboard focus leaves it.
- On narrow previews, an open TOC sidebar overlays the page. Close that sidebar to access the width control again. The width control also works on documents without headings.

### Expand Wide Tables and Flows

Click the small **Expand all** icon directly below the **Page width** icon at the top right of the preview. It works without opening the width slider. Wide tables and horizontally scrolling table/flex/grid flows use the full available reading area. The icon changes to **Restore all**, which returns them to the reading column. Hover for its label. There are no individual expand buttons on the document.

- Compact tables, normal text, and code blocks keep their widths. If a table or flow is still too wide after expansion, scroll horizontally inside it.
- A pinned TOC keeps its reserved space. Expanded blocks adapt when the page width, sidebar width, or preview size changes.
- Tab from the Page width icon to the expand icon and press **Enter** or **Space**. Touch devices get a larger tap target. The button is disabled on documents without tables or flows.
- Expansion applies to the current preview, including tables revealed by folding or added during live edits. Reloading the preview resets it. Your saved page width is independent.

## Testing Locally

### Quick Start

1. **Install dependencies:**
   ```bash
   npm ci
   ```

2. **Compile the TypeScript:**
   ```bash
   npm run compile
   ```

3. **Run the extension:**
   - Open this folder in VSCode
   - Press `F5` (or Run → Start Debugging)
   - VSCode will compile the TypeScript and open a new window with `[Extension Development Host]` in the title bar
   - In that new window, open the included [test-sample.md](test-sample.md) file
   - Press `Ctrl/Cmd + Shift + V` to open the markdown preview
   - You should see triangle icons (▶/▼) next to headings and nested list items

4. **Test the features:**
   - Click the triangles to collapse/expand individual sections
   - Right-click any triangle to collapse/expand all children or all in document
   - Collapse state is automatically saved and restored
   - Check hover visibility, keyboard controls, native list markers, and independent nested folding
   - Hover over the heading rail, navigate into a folded section, pin/close the sidebar, and resize the preview
   - Check that the page title stays above the scrolling TOC, H2 sections align left, and H3 sections are indented; click the title to return to it and use search to find it
   - Open the page width control, drag the slider, and check that the column stays centered with and without a pinned TOC; reload to check persistence
   - In **Wide blocks**, use the **Expand all / Restore all** icon directly below the Page width icon. Check both examples, local scrolling, keyboard/touch controls, folding, and the pinned TOC; surrounding text and code should keep their widths

### Development Workflow

Use the existing **[Extension Development Host] test-sample.md** window for troubleshooting and visual verification. Keep using that sample page when checking new features.

For active development with auto-recompilation:

```bash
npm run watch
```

This watches TypeScript files and recompiles the extension host code. The preview JavaScript and CSS are loaded directly. After making changes:
- In the Extension Development Host window, press `Ctrl/Cmd + R` to reload the window
- Or use the "Developer: Reload Window" command from the Command Palette

Changes to preview script/style registrations in `package.json` require this window reload; **Markdown: Refresh Preview** alone does not load the new registrations. Verify the new control in the test-sample preview before reporting it ready.

### Automated Checks

For behavior changes, add or update regression tests and run these commands from the repository root:

```bash
npm test -- --runInBand
npm run lint
```

The test command compiles TypeScript via `pretest`, then runs Jest with jsdom. Lint checks the TypeScript in `src/` and the preview JavaScript in `media/`.

jsdom does not verify real browser geometry or VS Code preview updates, so use the [Quick Start](#quick-start) steps for manual preview checks. For documentation-only changes, review the diff and check links.

### Debugging

- Set breakpoints in [src/extension.ts](src/extension.ts)
- The preview scripts ([media/outliner.js](media/outliner.js)) run in the webview context
- To debug the preview scripts, open DevTools in the preview pane:
  1. Focus the markdown preview
  2. Run command: "Developer: Open Webview Developer Tools"
  3. Check the Console tab for any errors

If every Markdown preview opens blank, open **Developer: Toggle Developer Tools** before restarting and check the Console. A `CacheStorage` error together with `ERR_FAILED` for `markdown-language-features/media/index.js` means VS Code could not load its built-in Markdown renderer. Choose **Markdown Preview → Text Editor** to read the source immediately. Try **Developer: Reload Window**, then fully quit and reopen VS Code if needed.

## Installation

### From VSCode Marketplace

1. Open VSCode
2. Go to Extensions (Ctrl/Cmd + Shift + X)
3. Search for "Markdown Outliner"
4. Click Install

Or install from the command line:
```bash
code --install-extension timabell.markdown-outliner
```

### From VSIX (for development/testing)

To package and install the extension manually:

```bash
npm install -g @vscode/vsce
vsce package
code --install-extension markdown-outliner-0.1.0.vsix
```

## Requirements

- VSCode 1.109.0 or higher

Folding and navigation also work in Restricted Mode when you open a file outside a trusted folder.

## Known Issues

- The bidirectional sync between editor folding and preview folding is not yet implemented
- Saved state uses content-derived keys, so text changes may reset folds and repeated content can share a saved state

## Development

### Code Overview

There are two execution environments: the VS Code extension host and the preview webview (a browser page). VS Code renders the Markdown, then the extension adds controls to the resulting page without changing the source document. Most behavior lives in the preview; the host entry point is currently a stub with no registered commands.

| File | Responsibility |
| --- | --- |
| [package.json](package.json) | Registers preview scripts/styles and defines build, test, and packaging commands. |
| [src/extension.ts](src/extension.ts) | Extension host entry point; compiled into the ignored `out/` directory. |
| [media/outliner.js](media/outliner.js) | Preview initialization, heading/list folding, toggle controls, context menus, and saved state. Loaded directly, without bundling. |
| [media/outliner.css](media/outliner.css) | Toggle placement, hover/focus visibility, list spacing, hidden content, and menu appearance. |
| [media/toc.js](media/toc.js) | Heading discovery, navigation and destination highlighting, scroll tracking, hover/focus handling, on-demand search, and sidebar resizing/persistence. |
| [media/toc.css](media/toc.css) | Heading rail, floating overlay, resizable sidebar, search field and result styling, destination fade, theme colors, and responsive layout. |
| [media/layout.js](media/layout.js) | Page width popover, live slider updates, saved width, shared expand/restore button, and lifecycle cleanup. |
| [media/layout.css](media/layout.css) | Centered reading column, width control, theme styling, and spacing beside the pinned TOC. |
| [media/blocks.js](media/blocks.js) | Table/flow discovery, shared expansion state, responsive bounds, and preview lifecycle cleanup. |
| [media/blocks.css](media/blocks.css) | Local table/flow scrolling and expansion geometry. |
| [test/outliner.test.js](test/outliner.test.js) | Jest/jsdom behavior and regression tests using the preview script and stylesheet. |
| [test/toc.test.js](test/toc.test.js) | TOC interaction, live updates, lifecycle, and integration with folding. |
| [test/layout.test.js](test/layout.test.js) | Width persistence, responsive limits, control interactions, and integration with folding and the TOC. |
| [test/blocks.test.js](test/blocks.test.js) | Shared expansion control, code exclusion, source-node preservation, folding, and live preview updates. |
| [test-sample.md](test-sample.md) | Manual preview examples, including nested headings, lists, and mixed block content. |
| [INSTALL.md](INSTALL.md) | Packaging and installation instructions for a local VSIX. |
| [.github/workflows/](.github/workflows/) | Build/test automation and releases. |

### Preview Initialization and Saved State

Initialization adds controls and restores collapsed state. During live edits, a `MutationObserver` updates the edited list items, new blocks, and sections whose heading boundaries changed. Inserting or renumbering an ordered item recalculates marker widths within its own list. If VS Code strips a fold button from a surviving element, the outliner reattaches the existing button and restores its fold state.

Collapsed state is stored in `localStorage` under `markdown-outliner-state`. Element keys combine the tag, parent tag, and first 100 characters of text after removing toggles. They contain no explicit document ID.

The TOC is a separate preview script and stylesheet registered in `package.json`. It calls `window.markdownOutliner.revealHeading(heading)` when navigating; folding state remains owned by the outliner. It has a temporary hover overlay and a persistent sidebar mode, saved as `floating` or `sidebar` under `markdown-outliner-toc-mode`. The preferred sidebar width is saved under `markdown-outliner-toc-width`; viewport changes clamp its displayed size without replacing that preference. Hover and search state are never saved, and the old `markdown-outliner-toc-open` preference is ignored. The TOC keeps one entry per heading. Live heading edits update the affected labels, order, and search results while preserving the current query. Only sidebar mode adds the body class that reserves space on wide previews. Its observer ignores extension controls, and reloading its script disposes the previous instance, listeners, resize gesture, and pending hover timer. Controls marked with `data-outliner-ui` are excluded from folding.

The page layout feature is another independent preview script and stylesheet. It sizes the existing `.markdown-body` without wrapping or moving Markdown nodes. `markdown-outliner-document-width` stores a preferred pixel width or `full`; a smaller preview clamps only the displayed width. CSS accounts for the TOC's existing sidebar class and width variable. The layout script observes body changes to update slider bounds and emits `markdown-outliner.layoutChanged` so the TOC can refresh its active heading after text reflows. Both scripts work in either load order. Reloading the layout script disposes its previous controls and listeners.

Table/flow expansion lives in its own script and stylesheet, without wrapping or moving source nodes or adding controls inside the document. An outer scrolling flow owns its nested tables. The layout toolbar calls `markdownOutlinerBlocks.setExpanded()` and listens for `markdown-outliner.blocksChanged` to update its single expand/restore icon. Resize/content observers and layout events keep widths aligned with the body's reading area and TOC reservation. Both scripts work in either load order. The mode survives live content updates, applies when folded tables are revealed, and resets when the blocks script reloads. Disposal restores temporary styles and removes listeners and observers. Code blocks are not expansion targets.

Keep changes focused, preserve independent nested folding and native list markers, and update this README when the architecture or commands change.

### CI/CD Pipeline

This project uses GitHub Actions for automated testing, building, and releases. See [doc/pipeline.md](doc/pipeline.md) for details on:
- Semantic commit conventions
- Automated version bumping
- Release workflow
- Publishing to VS Code Marketplace

## Related

This extension addresses the feature request in [microsoft/vscode#115998](https://github.com/microsoft/vscode/issues/115998).

## License

A-GPL v3
