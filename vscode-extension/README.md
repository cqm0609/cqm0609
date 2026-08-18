# Draw.io Viewer

VS Code extension that previews Draw.io / diagrams.net files (`.drawio`, `.dio`) as SVG inside the editor.

## Install the VSIX

From the command line:

```bash
code --install-extension dist/cqm0609-drawio-viewer-0.1.0.vsix
```

Or in VS Code / Cursor: **Extensions → … → Install from VSIX…** and choose `dist/cqm0609-drawio-viewer-0.1.0.vsix`.

## Usage

1. Open a `.drawio` file.
2. The custom editor renders shapes, labels, and connectors.
3. Use the toolbar to switch pages and zoom.
4. **Draw.io: Reopen With Text Editor** restores the XML view.

This repository’s `Untitled Diagram.drawio` (core / aggregation / access switches and nginx reverse proxies) is a working sample.

## Build from source

```bash
cd vscode-extension
npm install
npm test
npm run package
```

`npm run package` writes `drawio-viewer-0.1.0.vsix` in this folder. A copy is also committed at `dist/cqm0609-drawio-viewer-0.1.0.vsix`.
