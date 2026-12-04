# CodeMentor AI 🧠⚡
> **Learnability-Focused AI Programming Mentor with Desirable Friction**

👨‍💻 **Author & Lead Developer:** [Miftahul Islam Tashfin](https://github.com/tashfinn)  
🎓 Built as a Human-Computer Interaction team project at East West University  
![Version](https://img.shields.io/badge/version-0.0.3-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![VS Code](https://img.shields.io/badge/VS%20Code%20Extension-007ACC?logo=visualstudiocode&logoColor=white)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Powered by](https://img.shields.io/badge/Powered%20By-Google%20Gemini-8a2be2.svg)](https://aistudio.google.com/)

**CodeMentor** is a pedagogical VS Code extension engineered to solve the cognitive atrophy caused by modern AI code generation. Instead of allowing passive copy-pasting or unearned AI solutions, CodeMentor enforces **Desirable Friction** and **Active Cognitive Engagement** based on cognitive science learning theories (Chi's ICAP Framework & Vygotsky's Scaffolding).

---

## 🌟 Key Pedagogical Features

### 1. 🔒 Reactive Interception & Verification Challenge (MCQ)
* Intercepts pasted code snippets and AI agent buffer insertions.
* Temporarily locks the code with visual red highlighting and generates a context-aware **Multiple-Choice Verification Challenge (MCQ)** targeting the core logic, time complexity, or edge case.
* Answering correctly dynamically unlocks the editor with glowing emerald confirmation.

### 2. 🗣️ "Explain Back" Mode (Self-Explanation)
* After unlocking code, prompts students to provide a 1-sentence plain-English explanation of the logic.
* Employs Gemini Flash to provide real-time accuracy scoring (0–100%) and conceptual feedback.

### 3. 📊 Learning Independence Meter
* A live, real-time cognitive metric in the sidebar tracking your autonomous problem-solving performance.
* Rewards active explanations and correct predictions while penalizing excessive hint-taking.
* Features progressive mastery ranks: **Level 1: Explorer** ➔ **Level 2: Architect** ➔ **Level 3: Master**.

### 4. 🧠 "Lead-and-Reveal" Progressive Scaffolding
* Prevents raw code dumps by breaking complex algorithmic problems into multi-tier progressive hints.
* Provides high-level pseudocode first, with interactive buttons to reveal Step 1, Step 2, and Full Solution code progressively.

### 5. 🔮 Predict Output Before Run (Mental Simulation)
* Challenges students to mentally trace execution and predict return values or terminal outputs under specific variable test cases before executing.

### 6. 🐛 "Socratic Bug Hunter" (Diagnostic-Aware Mentoring)
* Integrates directly with VS Code language diagnostics (`vscode.languages.getDiagnostics`).
* Targets compiler and syntax errors without handing out the fix, asking guiding Socratic questions to lead students to the root cause.

### 7. 🛡️ 1-Click Active / Pause Toggle
* Toggle CodeMentor on/off instantly via the sidebar header pill or the bottom VS Code status bar item (`CodeMentor: ON / Paused`).

### 8. ⚡ 1-Click Gemini API Setup
* Integrated setup modal with 1-click browser navigation directly to [Google AI Studio](https://aistudio.google.com/app/apikey) for instant free API key configuration.

---

## 🚀 Quick Start Guide

1. Open the **CodeMentor** tab from your left Activity Bar.
2. Click the **⚙️ Settings icon** in the top header.
3. Click **`🌐 1-Click: Open Google AI Studio`** to generate your free Gemini API Key, paste it into the box, and click **Save Key**.
4. Start coding! Paste code or trigger **`🧠 Lead & Reveal`**, **`🔮 Predict Output`**, or **`🐛 Debug Guide`** from the quick action chips.

---

## ⚙️ Extension Settings

This extension contributes the following settings:

* `codementor.enabled`: Enable or disable active code interception and desirable friction.
* `codementor.geminiApiKey`: Your Google Gemini API Key.

---

## 🛠️ Build from Source

```bash
git clone https://github.com/tashfinn/CodeMentor.git
cd CodeMentor
npm install
npm run compile
```

Press **F5** in VS Code to launch an Extension Development Host, or package it with `npx @vscode/vsce package` and install the generated `.vsix`.

**Tech stack:** TypeScript · VS Code Extension API · Webview UI (HTML/CSS/JS) · Google Gemini (`@google/generative-ai`) · marked

---

## 🎨 Design & Research

The extension was designed through a full HCI process: user survey, low- and high-fidelity prototypes, and usability evaluation.

| Low-fidelity sketch | High-fidelity design |
|---|---|
| ![Low-fidelity sketch](docs/images/low-fidelity-sketch.png) | ![High-fidelity design](docs/images/high-fidelity-sketch.png) |

* 📄 [Project report](docs/CodeMentor_Project_Report.pdf)
* 📊 [User research report](docs/CodeMentor_User_Research.pdf)

---

## 📄 License
This project is licensed under the MIT License.
