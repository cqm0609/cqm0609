import type { RenderResult } from "./renderer";

export function getPreviewHtml(result: RenderResult, nonce: string, cspSource: string): string {
  const pagesJson = JSON.stringify(result.pages);
  const warningText = result.warnings.map((warning) => escapeHtml(warning)).join(" ");
  const empty = result.pages.length === 0;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src ${cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Draw.io Preview</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: var(--vscode-editor-background, #1e1e1e);
      --fg: var(--vscode-editor-foreground, #d4d4d4);
      --border: var(--vscode-panel-border, #3c3c3c);
      --btn: var(--vscode-button-background, #0e639c);
      --btn-fg: var(--vscode-button-foreground, #fff);
    }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      background: var(--bg);
      color: var(--fg);
      font-family: var(--vscode-font-family, sans-serif);
    }
    .toolbar {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      background: var(--bg);
      z-index: 1;
    }
    select, button {
      background: var(--btn);
      color: var(--btn-fg);
      border: 0;
      border-radius: 4px;
      padding: 4px 10px;
      font-size: 12px;
    }
    .warn, .empty {
      padding: 16px;
      color: var(--vscode-errorForeground, #f14c4c);
    }
    .stage {
      overflow: auto;
      height: calc(100% - 42px);
      padding: 16px;
    }
    .stage svg {
      max-width: 100%;
      height: auto;
      display: block;
      margin: 0 auto;
      box-shadow: 0 0 0 1px var(--border);
      background: #fff;
      transform-origin: top center;
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <label for="page">Page</label>
    <select id="page" ${empty ? "disabled" : ""}></select>
    <button id="zoomOut" type="button">-</button>
    <span id="zoomLabel">100%</span>
    <button id="zoomIn" type="button">+</button>
    <button id="reset" type="button">Reset</button>
  </div>
  ${warningText ? `<div class="warn">${warningText}</div>` : ""}
  ${empty ? `<div class="empty">No diagram pages to display. Reopen the file as text if you need to inspect the XML.</div>` : `<div class="stage" id="stage"></div>`}
  <script nonce="${nonce}">
    const pages = ${pagesJson};
    let zoom = 1;
    const pageSelect = document.getElementById("page");
    const stage = document.getElementById("stage");
    const zoomLabel = document.getElementById("zoomLabel");

    function render() {
      if (!stage || !pages.length) return;
      const page = pages[pageSelect.selectedIndex] || pages[0];
      stage.innerHTML = page.svg;
      const svg = stage.querySelector("svg");
      if (svg) {
        svg.style.transform = "scale(" + zoom + ")";
      }
      zoomLabel.textContent = Math.round(zoom * 100) + "%";
    }

    if (pageSelect) {
      pages.forEach((page, index) => {
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = page.name;
        pageSelect.appendChild(option);
      });
      pageSelect.addEventListener("change", render);
    }
    document.getElementById("zoomIn")?.addEventListener("click", () => { zoom = Math.min(3, zoom + 0.1); render(); });
    document.getElementById("zoomOut")?.addEventListener("click", () => { zoom = Math.max(0.25, zoom - 0.1); render(); });
    document.getElementById("reset")?.addEventListener("click", () => { zoom = 1; render(); });
    render();
  </script>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
