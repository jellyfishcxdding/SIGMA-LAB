import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { Buffer } from "node:buffer";
import process from "node:process";
import adminRoutes from "./routes/admin.routes.js";
import authRoutes from "./routes/auth.routes.js";
import contentRoutes from "./routes/content.routes.js";
import projectRequestRoutes from "./routes/project-request.routes.js";

const app = express();
app.set("trust proxy", process.env.TRUST_PROXY === "1" ? 1 : false);
const isProduction = process.env.NODE_ENV === "production";
if (isProduction) {
  const requiredVariables = [
    "CLIENT_URL",
    "JWT_SECRET",
    "DB_HOST",
    "DB_NAME",
    "DB_USER",
    "DB_PASSWORD",
    "SMTP_HOST",
    "SMTP_FROM",
  ];
  const missingVariables = requiredVariables.filter((name) => !process.env[name]);
  if (missingVariables.length > 0) {
    throw new Error(`Konfigurasi production wajib diisi: ${missingVariables.join(", ")}`);
  }
  if (Buffer.byteLength(process.env.JWT_SECRET, "utf8") < 32) {
    throw new Error("JWT_SECRET production harus berisi minimal 32 byte acak");
  }
  if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASSWORD)) {
    throw new Error("SMTP_USER dan SMTP_PASSWORD harus diisi bersama");
  }
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("SMTP_PORT production tidak valid");
  }
  if (!["true", "false"].includes(process.env.SMTP_SECURE || "false")) {
    throw new Error("SMTP_SECURE harus bernilai true atau false");
  }
}
const clientOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
if (isProduction) {
  const clientUrl = new URL(process.env.CLIENT_URL);
  if (
    clientUrl.protocol !== "https:" ||
    clientUrl.pathname !== "/" ||
    clientUrl.search ||
    clientUrl.hash ||
    clientUrl.username ||
    clientUrl.password
  ) {
    throw new Error("CLIENT_URL production harus berupa HTTPS origin tanpa path");
  }
}

app.use(cors({
  origin: clientOrigin,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
}));

app.use(express.json());
app.use(cookieParser());

// Authentication Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", contentRoutes);
app.use("/api/project-requests", projectRequestRoutes);

// Health Check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "SIGMA API is running"
  });
});

app.use((req, res) => {
  res.status(404).json({ message: "Endpoint tidak ditemukan" });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error("Unhandled API error:", error);
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "JSON request tidak valid" });
  }
  if (error?.status === 413 || error?.type === "entity.too.large") {
    return res.status(413).json({ message: "Ukuran request terlalu besar" });
  }
  if (Number.isInteger(error?.status) && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ message: "Request tidak valid" });
  }
  return res.status(500).json({ message: "Terjadi kesalahan pada server" });
});

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`SIGMA API running on port ${PORT}`);
  });
}

export default app;