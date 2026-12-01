import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import aiRouter from "./routes/ai.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "assoai-ai-proxy", timestamp: new Date().toISOString() });
});
app.use("/api/ai", aiRouter);

app.listen(PORT, () => {
  console.log(`AssoAI AI proxy running on http://localhost:${PORT}`);
  console.log(`AI endpoint: POST http://localhost:${PORT}/api/ai`);
});
