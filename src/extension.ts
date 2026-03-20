import * as vscode from "vscode";
import { PanelProvider } from "./panelProvider";

export function activate(context: vscode.ExtensionContext) {
  const provider = new PanelProvider(context.extensionUri);

  const viewRegistration = vscode.window.registerWebviewViewProvider(
    PanelProvider.viewId,
    provider
  );

  // Show / focus the panel
  const showCommand = vscode.commands.registerCommand(
    "functionPicker.show",
    () => {
      vscode.commands.executeCommand("functionPicker.view.focus");
    }
  );

  // Refresh when the user switches to a different text editor
  const onEditorChange = vscode.window.onDidChangeActiveTextEditor((e) => {
    if (e) {
      provider.refresh();
    }
  });

  // Refresh when file content changes (live, not just on save)
  const onDocChange = vscode.workspace.onDidChangeTextDocument((e) => {
    const editor = vscode.window.activeTextEditor;
    if (editor && e.document === editor.document) {
      provider.scheduleRefresh();
    }
  });

  // Refresh when a file is opened
  const onDocOpen = vscode.workspace.onDidOpenTextDocument(() => {
    provider.scheduleRefresh(500);
  });

  // Refresh when the user saves a file
  const onSave = vscode.workspace.onDidSaveTextDocument(() => {
    provider.refresh();
  });

  // Status bar icon
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    -100
  );
  statusBarItem.text = "$(symbol-method)";
  statusBarItem.tooltip = "Function Picker";
  statusBarItem.command = "functionPicker.show";
  statusBarItem.show();

  context.subscriptions.push(
    viewRegistration,
    showCommand,
    onEditorChange,
    onDocChange,
    onDocOpen,
    onSave,
    statusBarItem
  );

  // On first-ever activation, move the view to the secondary (right) sidebar
  const hasInitialized = context.globalState.get<boolean>(
    "functionPicker.movedToRight"
  );
  if (!hasInitialized) {
    context.globalState.update("functionPicker.movedToRight", true);
    setTimeout(async () => {
      try {
        await vscode.commands.executeCommand("functionPicker.view.focus");
        await vscode.commands.executeCommand(
          "workbench.action.moveViewToSecondarySideBar"
        );
      } catch {
        // Command may not exist in older VS Code versions
      }
    }, 1500);
  }

  // If there's already an active editor at startup, kick off an initial refresh
  if (vscode.window.activeTextEditor) {
    provider.scheduleRefresh(1000);
  }
}

export function deactivate() {}
