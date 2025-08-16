import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import fetch from "node-fetch";
import nodemailer from "nodemailer";

dotenv.config();

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Healthcheck
app.get("/api/health", (_req, res) =>
  res.json({ ok: true, uptime: process.uptime() })
);

// Utility: fallback summarizer
function naiveSummarize(text, instruction) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const bullets = [];
  const actionRegex = /(action|todo|follow\s*up|deadline|owner|assign|next\s*step)/i;
  for (const l of lines) {
    if (actionRegex.test(l) || l.endsWith(".") || l.length > 60) {
      bullets.push("• " + l.replace(/^\-+\s*/, ""));
    }
    if (bullets.length >= 12) break;
  }
  const header = instruction ? `Instruction: ${instruction}\n\n` : "";
  return (
    header +
    (bullets.length
      ? bullets.join("\n")
      : lines.slice(0, 8).map(l => "• " + l).join("\n"))
  );
}

async function callOpenAI(prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  try {
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You are a precise meeting notes summarizer. Return clean, structured output in markdown. Be concise."
          },
          { role: "user", content: prompt }
        ]
      })
    });
    if (!resp.ok) {
      console.error("OpenAI error:", resp.status, await resp.text());
      return null;
    }
    const data = await resp.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch (e) {
    console.error("OpenAI call failed", e);
    return null;
  }
}

async function callGroq(prompt) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  try {
    const base = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";
    const resp = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You are a precise meeting notes summarizer. Return clean, structured output in markdown. Be concise."
          },
          { role: "user", content: prompt }
        ]
      })
    });
    if (!resp.ok) {
      console.error("Groq error:", resp.status, await resp.text());
      return null;
    }
    const data = await resp.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch (e) {
    console.error("Groq call failed", e);
    return null;
  }
}

// POST /api/summarize
app.post("/api/summarize", upload.single("transcriptFile"), async (req, res) => {
  try {
    const instruction = (req.body.instruction || "").toString().slice(0, 400);
    let transcriptText = (req.body.transcriptText || "").toString();

    if (!transcriptText && req.file) {
      transcriptText = req.file.buffer.toString("utf-8");
    }
    if (!transcriptText) {
      return res.status(400).json({ error: "Missing transcript." });
    }

    const prompt = `Custom instruction: ${
      instruction || "Summarize the meeting with key points and action items."
    }\n\nTranscript:\n${transcriptText}`;

    let summary = null;
    if (process.env.GROQ_API_KEY) summary = await callGroq(prompt);
    if (!summary && process.env.OPENAI_API_KEY)
      summary = await callOpenAI(prompt);
    if (!summary) summary = naiveSummarize(transcriptText, instruction);

    res.json({ summary });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to summarize." });
  }
});

// POST /api/send-email (Mailtrap SMTP only)
app.post("/api/send-email", async (req, res) => {
  try {
    const { to, subject, body } = req.body || {};
    if (!to || !subject || !body) {
      return res.status(400).json({ error: "Missing to, subject, or body." });
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.mailtrap.io",
      port: Number(process.env.SMTP_PORT || 587),
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM || "Notes Bot <test@example.com>",
      to,
      subject,
      html: body
    });

    res.json({ ok: true, provider: "mailtrap-smtp", messageId: info.messageId });
  } catch (e) {
    console.error("Mail send failed:", e);
    res.status(500).json({ error: "Failed to send email." });
  }
});

const port = process.env.PORT || 8080;
app.listen(port, () =>
  console.log("Server running on http://localhost:" + port)
);
