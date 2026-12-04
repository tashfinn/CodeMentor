import * as vscode from "vscode";
import { SidebarProvider } from "./SidebarProvider";

export function activate(context: vscode.ExtensionContext) {
  console.log("CodeMentor extension is now active!");

  const redDecorationType = vscode.window.createTextEditorDecorationType({
    backgroundColor: "rgba(180, 20, 20, 0.35)",
    isWholeLine: true,
    border: "1px dashed rgba(255, 80, 80, 0.6)",
    overviewRulerColor: "rgba(255, 0, 0, 0.8)",
    overviewRulerLane: vscode.OverviewRulerLane.Right,
  });

  const greenUnlockDecorationType = vscode.window.createTextEditorDecorationType({
    backgroundColor: "rgba(20, 180, 50, 0.35)",
    isWholeLine: true,
    border: "1px solid rgba(80, 255, 80, 0.8)",
  });

  let activeLockedEditor: vscode.TextEditor | null = null;
  let lastLockedRange: vscode.Range | null = null;

  const sidebarProvider = new SidebarProvider(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      "codementor.sidebarView",
      sidebarProvider
    )
  );

  // When user solves the MCQ, unlock and clear the red decoration!
  sidebarProvider.onDidUnlockCode.event(() => {
    if (activeLockedEditor) {
      activeLockedEditor.setDecorations(redDecorationType, []);
      if (lastLockedRange) {
        activeLockedEditor.setDecorations(greenUnlockDecorationType, [lastLockedRange]);
        const targetEditor = activeLockedEditor;
        setTimeout(() => {
          try {
            targetEditor.setDecorations(greenUnlockDecorationType, []);
          } catch (e) {}
        }, 1800);
      }
      activeLockedEditor = null;
      lastLockedRange = null;
    }
  });

  context.subscriptions.push(
    vscode.commands.registerCommand("codementor.explainCode", () => {
      const editor = vscode.window.activeTextEditor;
      if (editor) {
        const selection = editor.selection;
        const text = editor.document.getText(selection);
        vscode.window.showInformationMessage("CodeMentor: Analyzing selected code...");
        sidebarProvider.sendExplainCode(text);
      }
    }),
    vscode.commands.registerCommand("codementor.predictOutput", () => {
      const editor = vscode.window.activeTextEditor;
      if (editor) {
        const selection = editor.selection;
        const text = editor.document.getText(selection.isEmpty ? undefined : selection);
        vscode.window.showInformationMessage("🔮 CodeMentor: Generating Output Prediction Challenge...");
        vscode.commands.executeCommand("codementor.sidebarView.focus");
        sidebarProvider.sendPredictionChallenge(text);
      }
    }),
    vscode.commands.registerCommand("codementor.debugHelper", () => {
      const editor = vscode.window.activeTextEditor;
      if (editor) {
        const diags = vscode.languages.getDiagnostics(editor.document.uri);
        const errors = diags.filter(d => d.severity === vscode.DiagnosticSeverity.Error || d.severity === vscode.DiagnosticSeverity.Warning);
        if (errors.length > 0) {
          const first = errors[0];
          const line = first.range.start.line + 1;
          vscode.commands.executeCommand("codementor.sidebarView.focus");
          sidebarProvider.sendSocraticDebug(editor.document.getText(), first.message, line);
        } else {
          vscode.window.showInformationMessage("No syntax or compiler errors found in this file! 🎉");
        }
      }
    })
  );

  let isCodeMentorEnabled = vscode.workspace.getConfiguration("codementor").get<boolean>("enabled", true);

  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBarItem.command = "codementor.toggleEnabled";
  
  function updateStatusBar(enabled: boolean) {
    if (enabled) {
      statusBarItem.text = "$(shield) CodeMentor: ON";
      statusBarItem.tooltip = "CodeMentor is ACTIVE (Click to Pause)";
      statusBarItem.backgroundColor = undefined;
    } else {
      statusBarItem.text = "$(circle-slash) CodeMentor: Paused";
      statusBarItem.tooltip = "CodeMentor is PAUSED (Click to Resume)";
      statusBarItem.backgroundColor = new vscode.ThemeColor("statusBarItem.warningBackground");
    }
  }

  updateStatusBar(isCodeMentorEnabled);
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  context.subscriptions.push(
    vscode.commands.registerCommand("codementor.toggleEnabled", async () => {
      isCodeMentorEnabled = !isCodeMentorEnabled;
      await vscode.workspace.getConfiguration("codementor").update("enabled", isCodeMentorEnabled, vscode.ConfigurationTarget.Global);
      updateStatusBar(isCodeMentorEnabled);
      sidebarProvider.notifyEnabledState(isCodeMentorEnabled);

      if (!isCodeMentorEnabled && activeLockedEditor) {
        activeLockedEditor.setDecorations(redDecorationType, []);
        activeLockedEditor = null;
        lastLockedRange = null;
      }

      vscode.window.showInformationMessage(
        isCodeMentorEnabled ? "🟢 CodeMentor is now ACTIVE (Desirable Friction ON)" : "⏸️ CodeMentor is now PAUSED"
      );
    })
  );

  sidebarProvider.onDidToggleEnabled.event((enabled) => {
    isCodeMentorEnabled = enabled;
    updateStatusBar(enabled);
    if (!enabled && activeLockedEditor) {
      activeLockedEditor.setDecorations(redDecorationType, []);
      activeLockedEditor = null;
      lastLockedRange = null;
    }
  });

  // Reactive Code Monitoring: Detect pasted or AI-injected code chunks
  let lastInterventionTime = 0;
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (!isCodeMentorEnabled) {
        return;
      }

      const doc = event.document;
      if (doc.uri.scheme !== "file" && doc.uri.scheme !== "untitled") {
        return;
      }

      for (const change of event.contentChanges) {
        const text = change.text;
        const isSignificantInsert =
          text.trim().length >= 40 || (text.split("\n").length >= 3 && text.trim().length >= 20);

        const now = Date.now();
        if (isSignificantInsert && now - lastInterventionTime > 4000) {
          lastInterventionTime = now;
          const editor = vscode.window.activeTextEditor;
          if (editor && editor.document === doc) {
            activeLockedEditor = editor;
            const startLine = change.range.start.line;
            const lineCount = text.split("\n").length;
            const endLine = startLine + lineCount;
            const range = new vscode.Range(
              new vscode.Position(startLine, 0),
              new vscode.Position(endLine, 0)
            );
            lastLockedRange = range;
            editor.setDecorations(redDecorationType, [range]);
          }

          vscode.window.showWarningMessage(
            "🔒 CodeMentor locked pasted code! Answer the MCQ in the sidebar to unlock."
          );
          vscode.commands.executeCommand("codementor.sidebarView.focus");
          sidebarProvider.interceptPastedCode(text.trim());
        }
      }
    })
  );
}

export function deactivate() {}
