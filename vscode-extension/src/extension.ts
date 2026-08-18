import * as vscode from "vscode";
import { getPreviewHtml } from "./previewHtml";
import { renderDrawio } from "./renderer";

const VIEW_TYPE = "drawioViewer.preview";

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(
      VIEW_TYPE,
      new DrawioEditorProvider(),
      {
        webviewOptions: { retainContextWhenHidden: true },
        supportsMultipleEditorsPerDocument: true,
      },
    ),
    vscode.commands.registerCommand("drawioViewer.openPreview", async (uri?: vscode.Uri) => {
      const target = uri ?? vscode.window.activeTextEditor?.document.uri;
      if (!target) {
        vscode.window.showInformationMessage("Open a .drawio file to preview it.");
        return;
      }
      await vscode.commands.executeCommand("vscode.openWith", target, VIEW_TYPE);
    }),
    vscode.commands.registerCommand("drawioViewer.reopenWithEditor", async () => {
      const uri = vscode.window.activeTextEditor?.document.uri
        ?? vscode.workspace.workspaceFolders?.[0]?.uri;
      const active = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
      const resource = isTabInput(active) ? active.uri : uri;
      if (!resource) {
        return;
      }
      await vscode.commands.executeCommand("vscode.openWith", resource, "default");
    }),
  );
}

export function deactivate(): void {
  // No-op.
}

class DrawioEditorProvider implements vscode.CustomTextEditorProvider {
  async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
  ): Promise<void> {
    webviewPanel.webview.options = { enableScripts: true };
    const update = () => {
      webviewPanel.webview.html = renderDocument(document, webviewPanel.webview);
    };
    update();
    const changeSub = vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.document.uri.toString() === document.uri.toString()) {
        update();
      }
    });
    webviewPanel.onDidDispose(() => changeSub.dispose());
  }
}

function renderDocument(document: vscode.TextDocument, webview: vscode.Webview): string {
  const result = renderDrawio(document.getText());
  const nonce = getNonce();
  return getPreviewHtml(result, nonce, webview.cspSource);
}

function isTabInput(value: unknown): value is { uri: vscode.Uri } {
  return Boolean(value && typeof value === "object" && "uri" in value);
}

function getNonce(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let nonce = "";
  for (let i = 0; i < 32; i += 1) {
    nonce += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return nonce;
}
