import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("brandcraft.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password_hash TEXT
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    business_name TEXT,
    business_type TEXT,
    keywords TEXT,
    tone TEXT,
    generated_name TEXT,
    generated_tagline TEXT,
    palette TEXT,
    logo_prompt TEXT,
    logo_url TEXT,
    mission_statement TEXT,
    target_audience TEXT,
    social_strategy TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: "50mb" }));

  // Auth Routes
  app.post("/api/register", (req, res) => {
    const { username, password } = req.body;
    try {
      const hash = bcrypt.hashSync(password, 10);
      const stmt = db.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)");
      const result = stmt.run(username, hash);
      res.json({ success: true, userId: result.lastInsertRowid });
    } catch (error) {
      res.status(400).json({ error: "Username already exists" });
    }
  });

  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    const user: any = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
    if (user && bcrypt.compareSync(password, user.password_hash)) {
      res.json({ success: true, userId: user.id, username: user.username });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  // Project Routes
  app.post("/api/projects", (req, res) => {
    const { userId, businessName, businessType, keywords, tone, generatedName, generatedTagline, palette, logoPrompt, logoUrl, missionStatement, targetAudience, socialStrategy } = req.body;
    const stmt = db.prepare(`
      INSERT INTO projects (user_id, business_name, business_type, keywords, tone, generated_name, generated_tagline, palette, logo_prompt, logo_url, mission_statement, target_audience, social_strategy)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(userId, businessName, businessType, keywords, tone, generatedName, generatedTagline, JSON.stringify(palette), logoPrompt, logoUrl, missionStatement, targetAudience, JSON.stringify(socialStrategy));
    res.json({ success: true, projectId: result.lastInsertRowid });
  });

  app.get("/api/projects/:userId", (req, res) => {
    const { userId } = req.params;
    const projects = db.prepare("SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC").all(userId);
    res.json(projects.map((p: any) => ({ ...p, palette: JSON.parse(p.palette) })));
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
