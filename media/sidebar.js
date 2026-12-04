const vscode = acquireVsCodeApi();

const chatHistory = document.getElementById("chat-history");
const chatInput = document.getElementById("chat-input");
const sendBtn = document.getElementById("send-btn");
const clearBtn = document.getElementById("clear-btn");
const settingsBtn = document.getElementById("settings-btn");
const chipReveal = document.getElementById("chip-reveal");
const chipPredict = document.getElementById("chip-predict");
const chipDebug = document.getElementById("chip-debug");
const quickChips = document.querySelectorAll(".chip-btn");

// API Modal Elements
const apiModal = document.getElementById("api-modal");
const closeApiBtn = document.getElementById("close-api-btn");
const openStudioBtn = document.getElementById("open-studio-btn");
const apiKeyInput = document.getElementById("api-key-input");
const saveApiBtn = document.getElementById("save-api-btn");
const apiStatusMsg = document.getElementById("api-status-msg");

if (settingsBtn) {
  settingsBtn.addEventListener("click", () => {
    const isHidden = apiModal.style.display === "none";
    apiModal.style.display = isHidden ? "flex" : "none";
    if (isHidden) {
      vscode.postMessage({ type: "getApiKeyStatus" });
    }
  });
}

if (closeApiBtn) {
  closeApiBtn.addEventListener("click", () => {
    apiModal.style.display = "none";
  });
}

if (openStudioBtn) {
  openStudioBtn.addEventListener("click", () => {
    vscode.postMessage({ type: "openGoogleAIStudio" });
  });
}

if (saveApiBtn) {
  const saveKeyAction = () => {
    const key = apiKeyInput.value.trim();
    if (!key) {
      apiStatusMsg.className = "api-status-text error";
      apiStatusMsg.innerText = "Please enter a valid API key!";
      return;
    }
    saveApiBtn.disabled = true;
    saveApiBtn.innerText = "Saving...";
    vscode.postMessage({ type: "saveApiKey", key });
  };

  saveApiBtn.addEventListener("click", saveKeyAction);

  if (apiKeyInput) {
    apiKeyInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        saveKeyAction();
      }
    });
  }
}

// Active/Pause Toggle Elements
const toggleActiveBtn = document.getElementById("toggle-active-btn");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");

if (toggleActiveBtn) {
  toggleActiveBtn.addEventListener("click", () => {
    vscode.postMessage({ type: "toggleEnabled" });
  });
}

function updateEnabledUI(enabled) {
  if (statusDot && statusText && toggleActiveBtn) {
    if (enabled) {
      statusDot.className = "status-dot";
      statusText.innerText = "Active (ON)";
      toggleActiveBtn.className = "status-toggle-btn";
      toggleActiveBtn.title = "CodeMentor is ACTIVE (Click to Pause)";
    } else {
      statusDot.className = "status-dot paused";
      statusText.innerText = "Paused (OFF)";
      toggleActiveBtn.className = "status-toggle-btn paused";
      toggleActiveBtn.title = "CodeMentor is PAUSED (Click to Resume)";
    }
  }
}

// Query initial status
vscode.postMessage({ type: "getEnabledStatus" });

// Meter UI Elements
const scoreText = document.getElementById("score-text");
const rankBadge = document.getElementById("rank-badge");
const meterBarFill = document.getElementById("meter-bar-fill");
const unlockedCount = document.getElementById("unlocked-count");
const hintsCount = document.getElementById("hints-count");
const predCount = document.getElementById("pred-count");

let messages = [];
let stats = {
  unlocked: 0,
  hints: 0,
  predictions: 0,
  explained: 0
};

// Update Learning Independence Meter
function updateMeterUI() {
  if (!scoreText) return;
  const totalActions = stats.unlocked + stats.predictions + stats.explained + stats.hints;
  let score = 100;
  if (totalActions > 0) {
    const positiveScore = (stats.unlocked * 20) + (stats.predictions * 25) + (stats.explained * 30);
    const hintPenalty = (stats.hints * 10);
    score = Math.max(30, Math.min(100, Math.round(((positiveScore) / (positiveScore + hintPenalty || 1)) * 100)));
  }

  scoreText.innerText = `${score}%`;
  meterBarFill.style.width = `${score}%`;
  unlockedCount.innerText = stats.unlocked;
  hintsCount.innerText = stats.hints;
  predCount.innerText = stats.predictions;

  if (stats.unlocked >= 5 || stats.predictions >= 4 || stats.explained >= 3) {
    rankBadge.innerText = "Level 3: Master";
    rankBadge.style.color = "#34d399";
    rankBadge.style.borderColor = "rgba(52, 211, 153, 0.4)";
  } else if (stats.unlocked >= 2 || stats.predictions >= 2) {
    rankBadge.innerText = "Level 2: Architect";
    rankBadge.style.color = "#38bdf8";
    rankBadge.style.borderColor = "rgba(56, 189, 248, 0.4)";
  } else {
    rankBadge.innerText = "Level 1: Explorer";
  }
}

// Restore state if available
const previousState = vscode.getState();
if (previousState) {
  if (previousState.stats) {
    stats = previousState.stats;
    updateMeterUI();
  }
  if (previousState.messages && previousState.messages.length > 0) {
    chatHistory.innerHTML = "";
    previousState.messages.forEach(item => {
      if (item.type === "mcq") {
        renderMCQ(item.mcq, item.code, item.solved, item.explanationResult, item.id);
      } else if (item.type === "prediction") {
        renderPredictionCard(item.prediction, item.code, item.solved, item.explanationResult, item.id);
      } else if (item.type === "debug") {
        renderDebugCard(item.line, item.error, item.response);
      } else if (item.type === "leadAndReveal") {
        renderLeadAndReveal(item.data, item.fullRevealed, item.revealedSteps, item.id);
      } else {
        renderMessage(item.text, item.isUser);
      }
    });
    messages = previousState.messages;
  }
} else {
  updateMeterUI();
}

function saveCurrentState() {
  vscode.setState({ messages, stats });
}

// Quick action chips
quickChips.forEach(chip => {
  if (chip.id === "chip-reveal") {
    chip.addEventListener("click", () => {
      showThinking("🧠 CodeMentor is scaffolding algorithmic strategy...");
      vscode.postMessage({ type: "requestLeadAndReveal" });
    });
    return;
  }

  if (chip.id === "chip-predict") {
    chip.addEventListener("click", () => {
      showThinking("🔮 CodeMentor is analyzing code for simulation...");
      vscode.postMessage({ type: "requestPrediction" });
    });
    return;
  }

  if (chip.id === "chip-debug") {
    chip.addEventListener("click", () => {
      showThinking("🐛 CodeMentor is inspecting code diagnostics...");
      vscode.postMessage({ type: "requestDebugHelp" });
    });
    return;
  }

  chip.addEventListener("click", () => {
    const prompt = chip.getAttribute("data-prompt");
    if (prompt) {
      if (prompt.includes("hint") || prompt.includes("concept") || prompt.includes("breakdown")) {
        stats.hints++;
        updateMeterUI();
      }
      addMessage(prompt, true);
      showThinking();
      vscode.postMessage({ type: "userMessage", value: prompt });
      saveCurrentState();
    }
  });
});

// Clear chat history
if (clearBtn) {
  clearBtn.addEventListener("click", () => {
    messages = [];
    saveCurrentState();
    chatHistory.innerHTML = `
      <div class="message ai-message">
        <div class="message-sender"><span class="sender-badge ai-badge">🤖 Mentor</span></div>
        <div class="message-content">Chat cleared! Try <strong>🧠 Lead & Reveal</strong>, <strong>🔮 Predict Output</strong>, or <strong>🐛 Debug Guide</strong>!</div>
      </div>
    `;
  });
}

// Render regular message
function renderMessage(text, isUser = false) {
  const msgDiv = document.createElement("div");
  msgDiv.className = `message ${isUser ? "user-message" : "ai-message"}`;
  
  const senderDiv = document.createElement("div");
  senderDiv.className = "message-sender";
  senderDiv.innerHTML = isUser 
    ? `<span class="sender-badge user-badge">👤 You</span>` 
    : `<span class="sender-badge ai-badge">🤖 Mentor</span>`;
  msgDiv.appendChild(senderDiv);

  const contentDiv = document.createElement("div");
  contentDiv.className = "message-content";
  if (!isUser && typeof marked !== 'undefined') {
    contentDiv.innerHTML = marked.parse(text);
  } else {
    contentDiv.innerText = text;
  }
  msgDiv.appendChild(contentDiv);
  
  chatHistory.appendChild(msgDiv);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

function addMessage(text, isUser = false) {
  renderMessage(text, isUser);
  messages.push({ type: "text", text, isUser });
  saveCurrentState();
}

// Helper to create Explain Back Section
function createExplainBackSection(code, id, explanationResult) {
  const explainBox = document.createElement("div");
  explainBox.className = "explain-back-box";
  explainBox.id = `explain-box-${id}`;

  if (explanationResult) {
    explainBox.innerHTML = `
      <div class="explain-title">🗣️ Explain Back Verified</div>
      <div class="explain-grade-banner">
        ⭐ <strong>Accuracy: ${explanationResult.score}%</strong> — ${explanationResult.feedback}
      </div>
    `;
    return explainBox;
  }

  explainBox.innerHTML = `
    <div class="explain-title">🗣️ Explain Back (Bonus Independence Points):</div>
    <div style="font-size: 11px; color: #a1a1aa; margin-bottom: 4px;">In 1 sentence, explain this code logic in your own words:</div>
    <div class="explain-input-row">
      <input type="text" class="explain-input" placeholder="e.g., Checks if the year is divisible by 400..." id="explain-input-${id}">
      <button class="explain-submit-btn" id="explain-btn-${id}">Submit</button>
    </div>
  `;

  setTimeout(() => {
    const btn = explainBox.querySelector(`#explain-btn-${id}`);
    const input = explainBox.querySelector(`#explain-input-${id}`);
    if (btn && input) {
      const doSubmit = () => {
        const val = input.value.trim();
        if (val) {
          btn.disabled = true;
          btn.innerText = "Evaluating...";
          vscode.postMessage({
            type: "verifyExplanation",
            code: code,
            explanation: val,
            id: id
          });
        }
      };

      btn.addEventListener("click", doSubmit);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doSubmit();
        }
      });
    }
  }, 50);

  return explainBox;
}

// Render Deluxe MCQ Card
function renderMCQ(mcq, code, isAlreadySolved = false, explanationResult = null, cardId = Date.now().toString()) {
  const card = document.createElement("div");
  card.className = "message mcq-card";
  card.id = `card-${cardId}`;

  const header = document.createElement("div");
  header.className = "mcq-header";
  
  const lockBadge = document.createElement("span");
  lockBadge.className = `mcq-lock-badge ${isAlreadySolved ? "unlocked-badge" : ""}`;
  lockBadge.innerHTML = isAlreadySolved ? "🔓 Code Unlocked" : "🔒 Code Locked";
  header.appendChild(lockBadge);

  const subtitle = document.createElement("span");
  subtitle.style.fontSize = "10px";
  subtitle.style.color = "#71717a";
  subtitle.innerText = "Verification Challenge";
  header.appendChild(subtitle);
  card.appendChild(header);

  const question = document.createElement("div");
  question.className = "mcq-question-text";
  question.innerHTML = mcq.question;
  card.appendChild(question);

  const optionsGrid = document.createElement("div");
  optionsGrid.className = "mcq-options-grid";

  const resultBanner = document.createElement("div");
  resultBanner.className = "mcq-result-banner";
  resultBanner.style.display = isAlreadySolved ? "block" : "none";
  if (isAlreadySolved) {
    resultBanner.className = "mcq-result-banner success";
    resultBanner.innerHTML = `🎉 <strong>Code Unlocked!</strong><br>${mcq.explanation}`;
  }

  const buttons = [];
  const letters = ["A", "B", "C", "D"];

  mcq.options.forEach((optText, index) => {
    const cleanText = optText.replace(/^[A-D]\)\s*/i, "");
    const letter = letters[index] || `${index + 1}`;

    const btn = document.createElement("button");
    btn.className = "mcq-option-card";
    btn.innerHTML = `
      <span class="option-badge">${letter}</span>
      <span>${cleanText}</span>
    `;

    if (isAlreadySolved) {
      btn.disabled = true;
      if (index === mcq.correctIndex) {
        btn.classList.add("correct");
      }
    } else {
      btn.addEventListener("click", () => {
        if (index === mcq.correctIndex) {
          btn.classList.add("correct");
          buttons.forEach(b => (b.disabled = true));
          resultBanner.className = "mcq-result-banner success";
          resultBanner.innerHTML = `🎉 <strong>Correct! Code Unlocked!</strong><br>${mcq.explanation}`;
          resultBanner.style.display = "block";
          
          lockBadge.className = "mcq-lock-badge unlocked-badge";
          lockBadge.innerHTML = "🔓 Code Unlocked";

          stats.unlocked++;
          updateMeterUI();
          vscode.postMessage({ type: "mcqCorrect" });

          // Show Explain Back
          const explainSection = createExplainBackSection(code, cardId, null);
          card.appendChild(explainSection);

          const mcqItem = messages.find(m => m.type === "mcq" && m.id === cardId);
          if (mcqItem) {
            mcqItem.solved = true;
            saveCurrentState();
          }
        } else {
          btn.classList.add("wrong");
          resultBanner.className = "mcq-result-banner error";
          resultBanner.innerHTML = `❌ <strong>Not quite.</strong> Review the logic and try another option!`;
          resultBanner.style.display = "block";
        }
        chatHistory.scrollTop = chatHistory.scrollHeight;
      });
    }

    buttons.push(btn);
    optionsGrid.appendChild(btn);
  });

  card.appendChild(optionsGrid);
  card.appendChild(resultBanner);

  if (isAlreadySolved) {
    const explainSection = createExplainBackSection(code, cardId, explanationResult);
    card.appendChild(explainSection);
  }

  chatHistory.appendChild(card);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

function addMCQ(mcq, code) {
  const id = Date.now().toString();
  renderMCQ(mcq, code, false, null, id);
  messages.push({ type: "mcq", mcq, code, solved: false, id: id, explanationResult: null });
  saveCurrentState();
}

// Render Prediction Challenge Card
function renderPredictionCard(prediction, code, isAlreadySolved = false, explanationResult = null, cardId = Date.now().toString()) {
  const card = document.createElement("div");
  card.className = "message mcq-card pred-card";
  card.id = `card-${cardId}`;

  const header = document.createElement("div");
  header.className = "mcq-header";

  const predBadge = document.createElement("span");
  predBadge.className = `mcq-lock-badge pred-badge ${isAlreadySolved ? "unlocked-badge" : ""}`;
  predBadge.innerHTML = isAlreadySolved ? "🎯 Prediction Solved" : "🔮 Output Prediction";
  header.appendChild(predBadge);

  const subtitle = document.createElement("span");
  subtitle.style.fontSize = "10px";
  subtitle.style.color = "#71717a";
  subtitle.innerText = "Mental Simulation Mode";
  header.appendChild(subtitle);
  card.appendChild(header);

  const scenarioDiv = document.createElement("div");
  scenarioDiv.className = "pred-scenario";
  scenarioDiv.innerHTML = `<strong>Scenario:</strong> ${prediction.scenario}`;
  card.appendChild(scenarioDiv);

  const question = document.createElement("div");
  question.className = "mcq-question-text";
  question.innerHTML = prediction.question;
  card.appendChild(question);

  const optionsGrid = document.createElement("div");
  optionsGrid.className = "mcq-options-grid";

  const resultBanner = document.createElement("div");
  resultBanner.className = "mcq-result-banner";
  resultBanner.style.display = isAlreadySolved ? "block" : "none";
  if (isAlreadySolved) {
    resultBanner.className = "mcq-result-banner success";
    resultBanner.innerHTML = `🎯 <strong>Prediction Correct!</strong><br>${prediction.explanation}`;
  }

  const buttons = [];
  const letters = ["A", "B", "C", "D"];

  prediction.options.forEach((optText, index) => {
    const cleanText = optText.replace(/^[A-D]\)\s*/i, "");
    const letter = letters[index] || `${index + 1}`;

    const btn = document.createElement("button");
    btn.className = "mcq-option-card";
    btn.innerHTML = `
      <span class="option-badge" style="color: #38bdf8; background: rgba(56, 189, 248, 0.15);">${letter}</span>
      <span>${cleanText}</span>
    `;

    if (isAlreadySolved) {
      btn.disabled = true;
      if (index === prediction.correctIndex) {
        btn.classList.add("correct");
      }
    } else {
      btn.addEventListener("click", () => {
        if (index === prediction.correctIndex) {
          btn.classList.add("correct");
          buttons.forEach(b => (b.disabled = true));
          resultBanner.className = "mcq-result-banner success";
          resultBanner.innerHTML = `🎯 <strong>Spot on! Great mental execution trace.</strong><br>${prediction.explanation}`;
          resultBanner.style.display = "block";
          
          predBadge.className = "mcq-lock-badge pred-badge unlocked-badge";
          predBadge.innerHTML = "🎯 Prediction Solved";

          stats.predictions++;
          updateMeterUI();

          // Show Explain Back
          const explainSection = createExplainBackSection(code, cardId, null);
          card.appendChild(explainSection);

          const predItem = messages.find(m => m.type === "prediction" && m.id === cardId);
          if (predItem) {
            predItem.solved = true;
            saveCurrentState();
          }
        } else {
          btn.classList.add("wrong");
          resultBanner.className = "mcq-result-banner error";
          resultBanner.innerHTML = `❌ <strong>Trace error.</strong> Trace the variable step-by-step and try again!`;
          resultBanner.style.display = "block";
        }
        chatHistory.scrollTop = chatHistory.scrollHeight;
      });
    }

    buttons.push(btn);
    optionsGrid.appendChild(btn);
  });

  card.appendChild(optionsGrid);
  card.appendChild(resultBanner);

  if (isAlreadySolved) {
    const explainSection = createExplainBackSection(code, cardId, explanationResult);
    card.appendChild(explainSection);
  }

  chatHistory.appendChild(card);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

function addPrediction(prediction, code) {
  const id = Date.now().toString();
  renderPredictionCard(prediction, code, false, null, id);
  messages.push({ type: "prediction", prediction, code, solved: false, id: id, explanationResult: null });
  saveCurrentState();
}

// Render Socratic Debug Card
function renderDebugCard(line, error, response) {
  const card = document.createElement("div");
  card.className = "message ai-message socratic-debug-card";

  const header = document.createElement("div");
  header.className = "mcq-header";
  header.innerHTML = `
    <span class="debug-badge">🐛 Socratic Debug Guide</span>
    <span class="debug-line-tag">Line ${line}</span>
  `;
  card.appendChild(header);

  const errorDiv = document.createElement("div");
  errorDiv.style.fontSize = "11px";
  errorDiv.style.color = "#fca5a5";
  errorDiv.style.marginBottom = "8px";
  errorDiv.innerHTML = `<strong>Diagnostic:</strong> <code>${error}</code>`;
  card.appendChild(errorDiv);

  const contentDiv = document.createElement("div");
  contentDiv.className = "message-content";
  if (typeof marked !== 'undefined') {
    contentDiv.innerHTML = marked.parse(response);
  } else {
    contentDiv.innerText = response;
  }
  card.appendChild(contentDiv);

  chatHistory.appendChild(card);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

function addDebugCard(line, error, response) {
  renderDebugCard(line, error, response);
  messages.push({ type: "debug", line, error, response });
  saveCurrentState();
}

// Render Lead and Reveal Card
function renderLeadAndReveal(data, isFullRevealed = false, revealedSteps = {}, cardId = Date.now().toString()) {
  const card = document.createElement("div");
  card.className = "message mcq-card reveal-card";
  card.id = `reveal-${cardId}`;

  const header = document.createElement("div");
  header.className = "mcq-header";
  header.innerHTML = `
    <span class="reveal-badge">🧠 Lead-and-Reveal</span>
    <span style="font-size: 10px; color: #71717a;">Progressive Scaffolding</span>
  `;
  card.appendChild(header);

  const titleDiv = document.createElement("div");
  titleDiv.className = "mcq-question-text";
  titleDiv.innerHTML = `<strong>${data.title}</strong>`;
  card.appendChild(titleDiv);

  const leadDiv = document.createElement("div");
  leadDiv.className = "reveal-lead";
  leadDiv.innerHTML = typeof marked !== 'undefined' ? marked.parse(data.leadConcept) : data.leadConcept;
  card.appendChild(leadDiv);

  const stepsContainer = document.createElement("div");
  stepsContainer.className = "reveal-steps-container";

  data.steps.forEach((step, idx) => {
    const stepBtn = document.createElement("button");
    stepBtn.className = "reveal-step-btn";
    const isStepOpen = !!revealedSteps[idx];
    stepBtn.innerHTML = `
      <span>👁️ ${step.title}</span>
      <span>${isStepOpen ? "▲" : "▼"}</span>
    `;

    const stepContent = document.createElement("div");
    stepContent.className = "reveal-step-content";
    stepContent.style.display = isStepOpen ? "block" : "none";
    stepContent.innerHTML = typeof marked !== 'undefined' ? marked.parse(step.content) : step.content;

    stepBtn.addEventListener("click", () => {
      const open = stepContent.style.display === "block";
      stepContent.style.display = open ? "none" : "block";
      stepBtn.innerHTML = `
        <span>👁️ ${step.title}</span>
        <span>${open ? "▼" : "▲"}</span>
      `;
      revealedSteps[idx] = !open;
      const item = messages.find(m => m.id === cardId);
      if (item) {
        item.revealedSteps = revealedSteps;
        saveCurrentState();
      }
    });

    stepsContainer.appendChild(stepBtn);
    stepsContainer.appendChild(stepContent);
  });

  const fullCodeBtn = document.createElement("button");
  fullCodeBtn.className = "reveal-code-btn";
  fullCodeBtn.innerHTML = `
    <span>⚠️ Reveal Full Solution Code</span>
    <span>${isFullRevealed ? "▲" : "▼"}</span>
  `;

  const fullCodeContent = document.createElement("div");
  fullCodeContent.className = "reveal-step-content";
  fullCodeContent.style.display = isFullRevealed ? "block" : "none";
  fullCodeContent.innerHTML = `<pre><code>${data.finalCode}</code></pre>`;

  fullCodeBtn.addEventListener("click", () => {
    const open = fullCodeContent.style.display === "block";
    fullCodeContent.style.display = open ? "none" : "block";
    fullCodeBtn.innerHTML = `
      <span>⚠️ Reveal Full Solution Code</span>
      <span>${open ? "▼" : "▲"}</span>
    `;
    if (!open && !isFullRevealed) {
      stats.hints++;
      updateMeterUI();
    }
    const item = messages.find(m => m.id === cardId);
    if (item) {
      item.fullRevealed = !open;
      saveCurrentState();
    }
  });

  stepsContainer.appendChild(fullCodeBtn);
  stepsContainer.appendChild(fullCodeContent);
  card.appendChild(stepsContainer);

  chatHistory.appendChild(card);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

function addLeadAndReveal(data) {
  const id = Date.now().toString();
  renderLeadAndReveal(data, false, {}, id);
  messages.push({ type: "leadAndReveal", data, fullRevealed: false, revealedSteps: {}, id });
  saveCurrentState();
}

let thinkingDiv = null;

function showThinking(text = "🤔 Mentor is analyzing...") {
  if (thinkingDiv) return;
  thinkingDiv = document.createElement("div");
  thinkingDiv.className = "message ai-message thinking-indicator";
  thinkingDiv.innerHTML = `
    <span>${text}</span>
    <div class="thinking-dots">
      <span></span><span></span><span></span>
    </div>
  `;
  chatHistory.appendChild(thinkingDiv);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

function hideThinking() {
  if (thinkingDiv) {
    thinkingDiv.remove();
    thinkingDiv = null;
  }
}

// Send Message
sendBtn.addEventListener("click", () => {
  const text = chatInput.value.trim();
  if (text) {
    addMessage(text, true);
    showThinking();
    vscode.postMessage({ type: "userMessage", value: text });
    chatInput.value = "";
    chatInput.style.height = "auto";
  }
});

// Auto-expand textarea & Keyboard shortcut
chatInput.addEventListener("input", () => {
  chatInput.style.height = "auto";
  chatInput.style.height = Math.min(chatInput.scrollHeight, 100) + "px";
});

chatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendBtn.click();
  }
});

window.addEventListener("message", (event) => {
  const message = event.data;
  switch (message.type) {
    case "aiResponse":
      hideThinking();
      addMessage(message.value, false);
      break;
    case "mcqQuestion":
      hideThinking();
      addMCQ(message.mcq, message.code);
      break;
    case "predictionChallenge":
      hideThinking();
      addPrediction(message.prediction, message.code);
      break;
    case "socraticDebugResponse":
      hideThinking();
      addDebugCard(message.line, message.error, message.response);
      break;
    case "leadAndReveal":
      hideThinking();
      addLeadAndReveal(message.data);
      break;
    case "explanationResult":
      hideThinking();
      const explainBox = document.getElementById(`explain-box-${message.id}`);
      if (explainBox) {
        explainBox.innerHTML = `
          <div class="explain-title">🗣️ Explain Back Evaluated:</div>
          <div class="explain-grade-banner">
            ⭐ <strong>Accuracy: ${message.score}%</strong> — ${message.feedback}
          </div>
        `;
        stats.explained++;
        updateMeterUI();

        const item = messages.find(m => m.id === message.id);
        if (item) {
          item.explanationResult = { score: message.score, feedback: message.feedback };
          saveCurrentState();
        }
      }
      break;
    case "apiKeySaved":
      if (saveApiBtn) {
        saveApiBtn.disabled = false;
        saveApiBtn.innerText = "Save Key";
      }
      if (apiStatusMsg) {
        apiStatusMsg.className = "api-status-text success";
        apiStatusMsg.innerText = "✅ API Key saved & verified!";
        setTimeout(() => {
          if (apiModal) apiModal.style.display = "none";
          apiStatusMsg.className = "api-status-text";
        }, 1500);
      }
      break;
    case "apiKeyStatus":
      if (apiKeyInput && message.key) {
        apiKeyInput.value = message.key;
      }
      break;
    case "enabledState":
      updateEnabledUI(message.enabled);
      break;
    case "thinking":
      showThinking();
      break;
  }
});
