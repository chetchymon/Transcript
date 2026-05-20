import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API Routes
app.post("/api/transcript", async (req, res) => {
  const { url } = req.body;
  console.log(`[API] Fetching transcript for: ${url}`);
  if (!url) {
    return res.status(400).json({ error: "URL is required" });
  }

  try {
    const apiKey = process.env.SUPADATA_API_KEY || "sd_a7b177fcded07806b9e073b6fc119c2b";
    console.log(`[API] Using Supadata API key: ${apiKey ? "present" : "missing"}`);
    
    // Supadata API call
    console.log(`[API] Calling Supadata for URL: ${url}`);
    const response = await fetch(`https://api.supadata.ai/v1/youtube/transcript?url=${encodeURIComponent(url)}&text=true`, {
      headers: {
        "x-api-key": apiKey
      }
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error(`[API] Supadata error: ${response.status} ${JSON.stringify(errorData)}`);
      return res.status(response.status).json({ 
        error: errorData.message || "Failed to fetch transcript from Supadata" 
      });
    }

    const data = await response.json();
    console.log(`[API] Supadata response success`);
    res.json(data);
  } catch (error: any) {
    console.error("[API] Transcript error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/formatTranscript", async (req, res) => {
  const { transcript } = req.body;
  if (!transcript) {
    return res.status(400).json({ error: "Transcript is required" });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Please reformat the following YouTube video transcript to improve its structure, spacing, and paragraphing for better readability.
      Do NOT change any of the words, grammar, or punctuation in the original text. ONLY improve the structural formatting (paragraph breaks, indentation, etc.).
      
      Transcript:
      ${transcript.substring(0, 30000)}`, // Limit to avoid token limits if transcript is huge
    });

    res.json({ formattedTranscript: response.text });
  } catch (error: any) {
    console.error("Formatting error:", error);
    res.status(500).json({ error: error.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
