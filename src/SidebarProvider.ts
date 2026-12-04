import * as vscode from "vscode";
import { LearningEngine } from "./LearningEngine";

export class SidebarProvider implements vscode.WebviewViewProvider {
  _view?: vscode.WebviewView;
  _doc?: vscode.TextDocument;
  engine: LearningEngine;
  public onDidUnlockCode = new vscode.EventEmitter<void>();
  public onDidToggleEnabled = new vscode.EventEmitter<boolean>();

  constructor(private readonly _extensionUri: vscode.Uri) {
    this.engine = new LearningEngine();
  }

  private getApiKey(): string {
    const configKey = vscode.workspace.getConfiguration("codementor").get<string>("geminiApiKey");
    if (configKey && configKey.trim().length > 0) {
      return configKey.trim();
    }
    return ""; // no built-in key: users add their own Gemini key in Settings
  }

  public notifyEnabledState(enabled: boolean) {
    this._view?.webview.postMessage({
      type: "enabledState",
      enabled: enabled
    });
  }

  public resolveWebviewView(webviewView: vscode.WebviewView) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri],
    };

    webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case "toggleEnabled": {
          const current = vscode.workspace.getConfiguration("codementor").get<boolean>("enabled", true);
          const next = !current;
          await vscode.workspace.getConfiguration("codementor").update("enabled", next, vscode.ConfigurationTarget.Global);
          this.onDidToggleEnabled.fire(next);
          this.notifyEnabledState(next);
          break;
        }
        case "getEnabledStatus": {
          const current = vscode.workspace.getConfiguration("codementor").get<boolean>("enabled", true);
          this.notifyEnabledState(current);
          break;
        }
        case "openGoogleAIStudio": {
          vscode.env.openExternal(vscode.Uri.parse("https://aistudio.google.com/app/apikey"));
          break;
        }
        case "saveApiKey": {
          const key = data.key ? data.key.trim() : "";
          if (key) {
            await vscode.workspace.getConfiguration("codementor").update("geminiApiKey", key, vscode.ConfigurationTarget.Global);
            this.engine.setApiKey(key);
            vscode.window.showInformationMessage("🎉 Gemini API Key saved successfully!");
            this._view?.webview.postMessage({ type: "apiKeySaved", key });
          }
          break;
        }
        case "getApiKeyStatus": {
          const key = this.getApiKey();
          this._view?.webview.postMessage({ type: "apiKeyStatus", key: key });
          break;
        }
        case "onInfo": {
          if (!data.value) {
            return;
          }
          vscode.window.showInformationMessage(data.value);
          break;
        }
        case "onError": {
          if (!data.value) {
            return;
          }
          vscode.window.showErrorMessage(data.value);
          break;
        }
        case "mcqCorrect": {
          // User solved the MCQ! Unlock the editor!
          this.onDidUnlockCode.fire();
          vscode.window.showInformationMessage("🎉 Code Unlocked! Great job understanding your code.");
          break;
        }
        case "requestPrediction": {
          const editor = vscode.window.activeTextEditor;
          const code = editor ? editor.document.getText(editor.selection.isEmpty ? undefined : editor.selection) : "";
          if (code.trim()) {
            this.sendPredictionChallenge(code.trim());
          } else {
            vscode.window.showInformationMessage("Please open or highlight some code in the editor to predict output!");
          }
          break;
        }
        case "requestDebugHelp": {
          const editor = vscode.window.activeTextEditor;
          if (editor) {
            const diags = vscode.languages.getDiagnostics(editor.document.uri);
            const errors = diags.filter(d => d.severity === vscode.DiagnosticSeverity.Error || d.severity === vscode.DiagnosticSeverity.Warning);
            if (errors.length > 0) {
              const first = errors[0];
              const line = first.range.start.line + 1;
              const msg = first.message;
              this.sendSocraticDebug(editor.document.getText(), msg, line);
            } else {
              vscode.window.showInformationMessage("No syntax or compiler errors detected in the current file! 🎉");
            }
          } else {
            vscode.window.showInformationMessage("Please open a code file to debug!");
          }
          break;
        }
        case "verifyExplanation": {
          this.engine.setApiKey(this.getApiKey());
          this._view?.webview.postMessage({ type: "thinking" });
          const result = await this.engine.evaluateStudentExplanation(data.code, data.explanation);
          this._view?.webview.postMessage({
            type: "explanationResult",
            score: result.score,
            feedback: result.feedback,
            id: data.id
          });
          break;
        }
        case "requestLeadAndReveal": {
          const editor = vscode.window.activeTextEditor;
          const code = editor ? editor.document.getText(editor.selection.isEmpty ? undefined : editor.selection) : "";
          this.sendLeadAndReveal(data.query || "Guide me through solving this algorithmic problem step-by-step", code);
          break;
        }
        case "userMessage": {
          // Send user message to the Learning Engine
          this.engine.setApiKey(this.getApiKey());
          const response = await this.engine.processUserMessage(data.value);
          this._view?.webview.postMessage({ type: "aiResponse", value: response });
          break;
        }
      }
    });
  }

  public async interceptPastedCode(code: string) {
    this.engine.setApiKey(this.getApiKey());
    this._view?.webview.postMessage({ type: "thinking" });
    const mcq = await this.engine.generateMCQ(code);
    this._view?.webview.postMessage({
      type: "mcqQuestion",
      mcq: mcq,
      code: code
    });
  }

  public async sendPredictionChallenge(code: string) {
    this.engine.setApiKey(this.getApiKey());
    this._view?.webview.postMessage({ type: "thinking" });
    const prediction = await this.engine.generatePredictionChallenge(code);
    this._view?.webview.postMessage({
      type: "predictionChallenge",
      prediction: prediction,
      code: code
    });
  }

  public async sendSocraticDebug(code: string, errorDetails: string, line: number) {
    this.engine.setApiKey(this.getApiKey());
    this._view?.webview.postMessage({ type: "thinking" });
    const response = await this.engine.generateSocraticDebugGuide(code, errorDetails, line);
    this._view?.webview.postMessage({
      type: "socraticDebugResponse",
      line: line,
      error: errorDetails,
      response: response
    });
  }

  public async sendLeadAndReveal(query: string, code?: string) {
    this.engine.setApiKey(this.getApiKey());
    this._view?.webview.postMessage({ type: "thinking" });
    const data = await this.engine.generateLeadAndReveal(query, code);
    this._view?.webview.postMessage({
      type: "leadAndReveal",
      data: data
    });
  }

  public sendExplainCode(code: string) {
    this.engine.setCurrentContext("explain", code);
    this._view?.webview.postMessage({
      type: "aiResponse",
      value: `I see you want to explain the following code:\n\n\`\`\`\n${code}\n\`\`\`\n\nBefore I explain it, what do you think this code does? (Try to explain line-by-line)`
    });
  }

  public revive(panel: vscode.WebviewView) {
    this._view = panel;
  }

  private _getHtmlForWebview(webview: vscode.Webview) {
    const styleResetUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "reset.css")
    );
    const styleVSCodeUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "vscode.css")
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "sidebar.js")
    );
    const styleMainUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "sidebar.css")
    );
    const markedUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "marked.min.js")
    );
    const logoUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "Logo.png")
    );

    return `<!DOCTYPE html>
			<html lang="en">
			<head>
				<meta charset="UTF-8">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
				<link href="${styleResetUri}" rel="stylesheet">
				<link href="${styleVSCodeUri}" rel="stylesheet">
        <link href="${styleMainUri}" rel="stylesheet">
        <script src="${markedUri}"></script>
			</head>
      <body>
				<div class="chat-container">
          <!-- Header Bar -->
          <div class="header-bar">
            <div class="brand">
              <img src="${logoUri}" class="brand-logo-img" alt="CodeMentor Logo" />
              <div class="brand-info">
                <span class="brand-title">CodeMentor AI</span>
                <button id="toggle-active-btn" class="status-toggle-btn" title="Click to Pause / Resume CodeMentor">
                  <span id="status-dot" class="status-dot"></span>
                  <span id="status-text">Active (ON)</span>
                </button>
              </div>
            </div>
            <div class="header-actions">
              <button id="settings-btn" class="icon-btn" title="API Key Setup">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
              </button>
              <button id="clear-btn" class="icon-btn" title="Clear Chat History">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>

          <!-- API Key Setup Banner / Modal -->
          <div id="api-modal" class="api-modal-card" style="display: none;">
            <div class="api-modal-header">
              <span>⚡ Gemini API Key Setup</span>
              <button id="close-api-btn" class="icon-btn" style="padding: 0;">✕</button>
            </div>
            <div class="api-instructions">
              <p><strong>Step 1:</strong> Click below to open Google AI Studio in your browser:</p>
              <button id="open-studio-btn" class="btn-primary-glow">🌐 1-Click: Open Google AI Studio</button>
              <p><strong>Step 2:</strong> Click the blue <strong>"Create API Key"</strong> button on Google AI Studio.</p>
              <p><strong>Step 3:</strong> Paste your free API Key below:</p>
            </div>
            <div class="api-input-group">
              <input type="password" id="api-key-input" placeholder="AIzaSy... or AQ.Ab..." />
              <button id="save-api-btn" class="btn-save">Save Key</button>
            </div>
            <div id="api-status-msg" class="api-status-text"></div>
          </div>

          <!-- Learning Independence Meter -->
          <div class="meter-widget">
            <div class="meter-header">
              <div class="meter-title">
                <span class="meter-badge">📊 Independence Score</span>
                <span id="score-text" class="meter-score">100%</span>
              </div>
              <span id="rank-badge" class="rank-pill">Level 1: Explorer</span>
            </div>
            <div class="meter-bar-bg">
              <div id="meter-bar-fill" class="meter-bar-fill" style="width: 100%;"></div>
            </div>
            <div class="meter-stats">
              <span>🔓 Unlocked: <strong id="unlocked-count">0</strong></span>
              <span>💡 Hints: <strong id="hints-count">0</strong></span>
              <span>🔮 Predictions: <strong id="pred-count">0</strong></span>
            </div>
          </div>

          <!-- Quick Action Chips -->
          <div class="quick-chips">
            <button id="chip-reveal" class="chip-btn chip-reveal">🧠 Lead & Reveal</button>
            <button id="chip-predict" class="chip-btn chip-highlight">🔮 Predict Output</button>
            <button id="chip-debug" class="chip-btn chip-debug">🐛 Debug Guide</button>
            <button class="chip-btn" data-prompt="Please give me a direct conceptual hint for this code so I can solve the challenge.">💡 Give Hint</button>
            <button class="chip-btn" data-prompt="Please directly explain the core mathematical or algorithmic concept used in this code.">🔍 Concept</button>
          </div>

          <!-- Chat History -->
          <div id="chat-history">
            <div class="message ai-message">
              <div class="message-sender"><span class="sender-badge ai-badge">🤖 Mentor</span></div>
              <div class="message-content">
                Welcome to <strong>CodeMentor</strong>! I won't just hand you answers — I'll help you genuinely master programming through guided reasoning. How can I help you today?
              </div>
            </div>
          </div>

          <!-- Input Bar -->
          <div class="input-container">
            <div class="input-wrapper">
              <textarea id="chat-input" rows="1" placeholder="Ask a question or explain your logic..."></textarea>
              <button id="send-btn" title="Send message">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </div>
            <div class="input-hints">
              <span><strong>Enter</strong> to send</span>
              <span><strong>Shift+Enter</strong> for newline</span>
            </div>
          </div>
        </div>
				<script src="${scriptUri}"></script>
			</body>
			</html>`;
  }
}
