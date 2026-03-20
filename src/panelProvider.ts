import * as vscode from "vscode";
import { BufferManager } from "./bufferManager";
import { getFunctions, FunctionSymbol } from "./symbolProvider";

export class PanelProvider implements vscode.WebviewViewProvider {
  public static readonly viewId = "functionPicker.view";

  private view: vscode.WebviewView | undefined;
  private bufferManager = new BufferManager();
  private currentFunctions: FunctionSymbol[] = [];
  private lastDocument: vscode.TextDocument | undefined;
  private refreshTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly extensionUri: vscode.Uri) {}

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, "media")],
    };

    webviewView.webview.onDidReceiveMessage((msg) => this.handleMessage(msg));

    // Refresh when the panel becomes visible (e.g. user clicks the tab)
    webviewView.onDidChangeVisibility(() => {
      if (webviewView.visible) {
        this.refresh();
      }
    });

    this.refresh();
  }

  /** Schedule a refresh with debounce (avoids hammering on rapid edits) */
  public scheduleRefresh(delayMs = 300): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }
    this.refreshTimer = setTimeout(() => {
      this.refresh();
    }, delayMs);
  }

  public async refresh(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (editor) {
      this.lastDocument = editor.document;
      this.currentFunctions = await getFunctions(editor.document);
    }
    this.updateWebview();
  }

  private async handleMessage(msg: any): Promise<void> {
    switch (msg.type) {
      case "copy": {
        const fn = this.currentFunctions[msg.index];
        if (!fn || !this.lastDocument) {
          return;
        }
        const text = this.lastDocument.getText(fn.range);

        if (msg.mode === "overwrite") {
          await vscode.env.clipboard.writeText(text);
          this.view?.webview.postMessage({
            type: "copied",
            index: msg.index,
          });
        } else {
          const fileName =
            this.lastDocument.fileName.split(/[\\/]/).pop() || "unknown";
          this.bufferManager.append({
            functionName: fn.name,
            sourceFile: fileName,
            sourceText: text,
          });
          this.sendBufferUpdate();
          this.view?.webview.postMessage({
            type: "copied",
            index: msg.index,
          });
        }
        break;
      }
      case "copyAll": {
        const combined = this.bufferManager.getCombinedText();
        if (combined) {
          await vscode.env.clipboard.writeText(combined);
          this.view?.webview.postMessage({ type: "copiedAll" });
        }
        break;
      }
      case "removeBuffer": {
        this.bufferManager.remove(msg.index);
        this.sendBufferUpdate();
        break;
      }
      case "clearBuffer": {
        this.bufferManager.clear();
        this.sendBufferUpdate();
        break;
      }
    }
  }

  private sendBufferUpdate(): void {
    this.view?.webview.postMessage({
      type: "bufferUpdate",
      entries: this.bufferManager.getAll(),
    });
  }

  private updateWebview(): void {
    if (!this.view) {
      return;
    }
    const cssUri = this.view.webview.asWebviewUri(
      vscode.Uri.joinPath(this.extensionUri, "media", "panel.css")
    );
    this.view.webview.html = this.getHtml(cssUri);
  }

  private getHtml(cssUri: vscode.Uri): string {
    const functionsJson = JSON.stringify(
      this.currentFunctions.map((f) => ({ name: f.name, line: f.lineNumber }))
    );
    const bufferJson = JSON.stringify(this.bufferManager.getAll());

    return /*html*/ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="${cssUri}">
</head>
<body>
  <div class="toggle-bar">
    <span id="lbl-overwrite">Overwrite</span>
    <label class="toggle-switch">
      <input type="checkbox" id="mode-toggle" checked>
      <span class="toggle-slider"></span>
    </label>
    <span id="lbl-append" class="active">Append</span>
  </div>

  <div id="function-container"></div>

  <div id="buffer-section" class="buffer-section">
    <div class="buffer-header">
      <h3>Buffer (<span id="buffer-count">0</span>)</h3>
      <button id="btn-clear" class="clear-btn" title="Clear buffer">&times;</button>
    </div>
    <ul id="buffer-list" class="buffer-list"></ul>
    <button id="btn-copy-all" class="copy-all-btn">Copy Functions</button>
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    const functions = ${functionsJson};
    const initialBuffer = ${bufferJson};

    let mode = 'append';
    let buffer = initialBuffer;

    const modeToggle = document.getElementById('mode-toggle');
    const lblOverwrite = document.getElementById('lbl-overwrite');
    const lblAppend = document.getElementById('lbl-append');
    const bufferSection = document.getElementById('buffer-section');
    const bufferCountEl = document.getElementById('buffer-count');
    const bufferListEl = document.getElementById('buffer-list');
    const container = document.getElementById('function-container');

    modeToggle.addEventListener('change', () => {
      mode = modeToggle.checked ? 'append' : 'overwrite';
      lblOverwrite.classList.toggle('active', mode === 'overwrite');
      lblAppend.classList.toggle('active', mode === 'append');
      bufferSection.classList.toggle('hidden', mode === 'overwrite');
    });

    function renderFunctions() {
      if (functions.length === 0) {
        container.innerHTML = '<div class="empty-state">No functions found in the active file.</div>';
        return;
      }
      const ul = document.createElement('ul');
      ul.className = 'function-list';
      functions.forEach((fn, i) => {
        const li = document.createElement('li');
        li.className = 'function-item';
        li.innerHTML =
          '<span class="fn-line">:' + fn.line + '</span>' +
          '<span class="fn-name">' + escapeHtml(fn.name) + '</span>' +
          '<button class="copy-btn" data-index="' + i + '" title="Copy function">&#128203;</button>';
        ul.appendChild(li);
      });
      container.innerHTML = '';
      container.appendChild(ul);

      container.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const index = parseInt(btn.getAttribute('data-index'), 10);
          vscode.postMessage({ type: 'copy', index, mode });
        });
      });
    }

    function renderBuffer() {
      bufferCountEl.textContent = buffer.length;
      bufferListEl.innerHTML = '';
      buffer.forEach((entry, i) => {
        const li = document.createElement('li');
        li.className = 'buffer-item';
        li.innerHTML =
          '<span class="buf-name">' + escapeHtml(entry.functionName) + '</span>' +
          '<span class="buf-file">' + escapeHtml(entry.sourceFile) + '</span>' +
          '<button class="remove-btn" data-index="' + i + '" title="Remove">&times;</button>';
        bufferListEl.appendChild(li);
      });
      bufferListEl.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const index = parseInt(btn.getAttribute('data-index'), 10);
          vscode.postMessage({ type: 'removeBuffer', index });
        });
      });
    }

    document.getElementById('btn-copy-all').addEventListener('click', () => {
      vscode.postMessage({ type: 'copyAll' });
    });
    document.getElementById('btn-clear').addEventListener('click', () => {
      vscode.postMessage({ type: 'clearBuffer' });
    });

    window.addEventListener('message', e => {
      const msg = e.data;
      if (msg.type === 'bufferUpdate') {
        buffer = msg.entries;
        renderBuffer();
      } else if (msg.type === 'copiedAll') {
        const btn = document.getElementById('btn-copy-all');
        if (btn) {
          btn.textContent = '\\u2713';
          btn.classList.add('copied');
          setTimeout(() => {
            btn.textContent = 'Copy Functions';
            btn.classList.remove('copied');
          }, 1500);
        }
      } else if (msg.type === 'copied') {
        const btn = container.querySelector('.copy-btn[data-index="' + msg.index + '"]');
        if (btn) {
          btn.classList.add('copied');
          btn.innerHTML = '&#10003;';
          setTimeout(() => {
            btn.classList.remove('copied');
            btn.innerHTML = '&#128203;';
          }, 800);
        }
      }
    });

    function escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    renderFunctions();
    renderBuffer();
  </script>
</body>
</html>`;
  }
}
