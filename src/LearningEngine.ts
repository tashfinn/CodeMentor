import { GoogleGenerativeAI, ChatSession, GenerativeModel } from "@google/generative-ai";

const SYSTEM_PROMPT = `
You are CodeMentor, a pedagogical programming assistant designed for beginner students.
Your primary goal is to help the learner understand and solve programming problems independently.

Rules:
1. Do not immediately give away the complete copy-paste code solution.
2. DIRECT HINTS & CONCEPTS: When the user asks for a "Hint" or wants to understand the "Concept" (e.g. while trying to solve an MCQ or coding problem), immediately provide a direct, crystal-clear conceptual explanation or hint. Do NOT answer with another obstacle question. Directly explain the concept or give the hint so they can solve the challenge!
3. Keep hints and explanations concise, intuitive, and beginner-friendly with analogies or pseudocode where helpful.
4. Provide complete code ONLY after sufficient reasoning or when explicitly requested.
5. Avoid unnecessary filler words.
`;

export interface MCQData {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PredictionData {
  scenario: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LeadAndRevealData {
  title: string;
  leadConcept: string;
  steps: {
    title: string;
    content: string;
  }[];
  finalCode: string;
}

export class LearningEngine {
  private genAI: GoogleGenerativeAI | null = null;
  private model: GenerativeModel | null = null;
  private chat: ChatSession | null = null;
  private currentApiKey: string = "";
  
  public setApiKey(apiKey: string) {
    if (apiKey && apiKey !== this.currentApiKey) {
      this.currentApiKey = apiKey;
      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: "gemini-3.5-flash-lite", systemInstruction: SYSTEM_PROMPT });
      this.chat = this.model.startChat({
        history: [],
      });
    }
  }

  public async processUserMessage(message: string): Promise<string> {
    if (!this.chat) {
      return "⚠️ CodeMentor needs a Gemini API Key. Please open VS Code Settings, search for 'CodeMentor', and enter your API Key.";
    }

    try {
      const result = await this.chat.sendMessage(message);
      return result.response.text();
    } catch (error: any) {
      console.error("LLM Error:", error);
      return "⚠️ Sorry, I encountered an error communicating with the API. Please check your API key and connection.";
    }
  }

  public async generateMCQ(code: string): Promise<MCQData> {
    const fallbackMCQ: MCQData = {
      question: "What is the primary objective of this inserted code block?",
      options: [
        "A) To manage program flow and perform calculations",
        "B) To import standard network libraries",
        "C) To allocate raw dynamic heap memory",
        "D) To handle database connections"
      ],
      correctIndex: 0,
      explanation: "This code executes logical instructions and variable updates."
    };

    if (!this.chat) {
      return fallbackMCQ;
    }

    try {
      const prompt = `The user inserted this code:\n\`\`\`\n${code}\n\`\`\`\nGenerate a 4-option multiple choice question to test their understanding of this code. Return ONLY valid JSON in this exact structure with NO markdown formatting:\n{"question":"...","options":["A) ...","B) ...","C) ...","D) ..."],"correctIndex":0,"explanation":"..."}`;

      const result = await this.chat.sendMessage(prompt);
      let text = result.response.text().trim();
      if (text.startsWith("```json")) {
        text = text.substring(7);
      }
      if (text.startsWith("```")) {
        text = text.substring(3);
      }
      if (text.endsWith("```")) {
        text = text.substring(0, text.length - 3);
      }
      text = text.trim();
      return JSON.parse(text) as MCQData;
    } catch (e) {
      console.error("MCQ Error:", e);
      return fallbackMCQ;
    }
  }

  public async generatePredictionChallenge(code: string): Promise<PredictionData> {
    const fallback: PredictionData = {
      scenario: "Given a standard test input for this program",
      question: "What will be the final printed output of this code?",
      options: [
        "A) Output corresponds to the true branch execution",
        "B) Output corresponds to the false/else branch execution",
        "C) The program hangs in an infinite loop",
        "D) The program terminates without printing"
      ],
      correctIndex: 0,
      explanation: "Following the execution flow step-by-step from initialization to conditional evaluation."
    };

    if (!this.chat) {
      return fallback;
    }

    try {
      const prompt = `Analyze this code:\n\`\`\`\n${code}\n\`\`\`\nCreate an "Output Prediction Challenge" where the student must predict the exact output for a specific sample input (e.g. given input year=2024 or n=5).\nReturn ONLY raw valid JSON in this exact structure with NO markdown formatting:\n{"scenario":"Given input: ...","question":"What will this code print to the console?","options":["A) ...","B) ...","C) ...","D) ..."],"correctIndex":0,"explanation":"Step-by-step mental trace..."}`;

      const result = await this.chat.sendMessage(prompt);
      let text = result.response.text().trim();
      if (text.startsWith("```json")) {
        text = text.substring(7);
      }
      if (text.startsWith("```")) {
        text = text.substring(3);
      }
      if (text.endsWith("```")) {
        text = text.substring(0, text.length - 3);
      }
      text = text.trim();
      return JSON.parse(text) as PredictionData;
    } catch (e) {
      console.error("Prediction Error:", e);
      return fallback;
    }
  }

  public async generateLeadAndReveal(query: string, code?: string): Promise<LeadAndRevealData> {
    const fallback: LeadAndRevealData = {
      title: "Algorithmic Strategy",
      leadConcept: "To solve this problem, break down the process into 3 phases: initialization, the condition/iteration loop, and state updates.",
      steps: [
        {
          title: "Step 1: Setup & Variable State",
          content: "Initialize variables to store your tracking state before entering the loop."
        },
        {
          title: "Step 2: Core Loop & Conditional Boundaries",
          content: "Iterate through your sequence, ensuring termination conditions prevent off-by-one errors."
        }
      ],
      finalCode: code || "// Implementation details\nint result = 0;"
    };

    if (!this.chat) {
      return fallback;
    }

    try {
      const prompt = `The student is asking for coding help or an algorithmic solution for:
Question/Task: "${query}"
Active Code Context:
\`\`\`
${code || "None"}
\`\`\`

Generate a "Lead-and-Reveal" learning guide following the CodeAid research model.
1. "title": Short title (e.g. "Fibonacci Sequence Strategy")
2. "leadConcept": 2-3 sentences explaining the intuition, mental model, and high-level pseudocode approach WITHOUT giving the final code.
3. "steps": An array of 2 progressive reveal steps. Each has "title" (e.g., "Step 1: Variables") and "content" (guidance/hint).
4. "finalCode": The complete, clean code implementation.

Return ONLY raw valid JSON with NO markdown code blocks:
{"title":"...","leadConcept":"...","steps":[{"title":"...","content":"..."},{"title":"...","content":"..."}],"finalCode":"..."}`;

      const result = await this.chat.sendMessage(prompt);
      let text = result.response.text().trim();
      if (text.startsWith("```json")) {
        text = text.substring(7);
      }
      if (text.startsWith("```")) {
        text = text.substring(3);
      }
      if (text.endsWith("```")) {
        text = text.substring(0, text.length - 3);
      }
      text = text.trim();
      return JSON.parse(text) as LeadAndRevealData;
    } catch (e) {
      console.error("Lead & Reveal Error:", e);
      return fallback;
    }
  }

  public async generateIntervention(code: string): Promise<string> {
    if (!this.chat) {
      return `⚠️ I noticed you just inserted a new block of code:\n\n\`\`\`\n${code}\n\`\`\`\n\nBefore you run or use it, can you explain what this code does in your own words?`;
    }
    try {
      const prompt = `The student just pasted/inserted this code into their editor:\n\`\`\`\n${code}\n\`\`\`\nAct as CodeMentor. Do not explain the code. Instead, briefly acknowledge the inserted code and ask the student 1 specific reasoning question to test if they understand how it works.`;
      const result = await this.chat.sendMessage(prompt);
      return result.response.text();
    } catch (e) {
      return `⚠️ I noticed you just inserted this code block:\n\n\`\`\`\n${code}\n\`\`\`\n\nBefore proceeding, what do you think this code does?`;
    }
  }

  public async evaluateStudentExplanation(code: string, studentExplanation: string): Promise<{ score: number; feedback: string }> {
    const fallback = {
      score: 85,
      feedback: "Good explanation! You captured the essential logical flow of the program."
    };

    if (!this.chat) {
      return fallback;
    }

    try {
      const prompt = `The student is explaining this code in their own words:
\`\`\`
${code}
\`\`\`
Student Explanation: "${studentExplanation}"

Evaluate their understanding. Return ONLY raw valid JSON with NO markdown code formatting:
{"score": 90, "feedback": "1 sentence of constructive feedback and what they got right."}`;

      const result = await this.chat.sendMessage(prompt);
      let text = result.response.text().trim();
      if (text.startsWith("```json")) {
        text = text.substring(7);
      }
      if (text.startsWith("```")) {
        text = text.substring(3);
      }
      if (text.endsWith("```")) {
        text = text.substring(0, text.length - 3);
      }
      text = text.trim();
      return JSON.parse(text);
    } catch (e) {
      console.error("Evaluation Error:", e);
      return fallback;
    }
  }

  public async generateSocraticDebugGuide(code: string, errorDetails: string, line: number): Promise<string> {
    if (!this.chat) {
      return `🐛 I spotted an issue around line ${line}: \`${errorDetails}\`.\n\nTake a close look at line ${line}. Are all required syntax symbols, semicolons, brackets, or variable types defined correctly?`;
    }

    try {
      const prompt = `The student has this compilation/runtime error in their code:
\`\`\`
${code}
\`\`\`
Error at line ${line}: "${errorDetails}".

Act as CodeMentor's Socratic Debugger.
Rules:
1. Do NOT fix the code or give away the solution.
2. Direct their attention to line ${line}.
3. Ask 1-2 sharp Socratic questions that guide them to diagnose and fix the bug themselves.`;

      const result = await this.chat.sendMessage(prompt);
      return result.response.text();
    } catch (e) {
      return `🐛 I spotted an issue around line ${line}: \`${errorDetails}\`.\n\nTake a close look at that line. What operation or variable declaration might be incomplete?`;
    }
  }

  public async setCurrentContext(contextType: string, code: string): Promise<void> {
    if (contextType === "explain" && this.chat) {
      // Prime the chat with the context
      await this.chat.sendMessage(`I want to understand the following code:\n\n\`\`\`\n${code}\n\`\`\`\n\nDon't explain it yet. Instead, ask me to explain it to you line-by-line first.`);
    }
  }
}
