import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import process from "node:process";
import adminRoutes from "./routes/admin.routes.js";
import authRoutes from "./routes/auth.routes.js";
import contentRoutes from "./routes/content.routes.js";
import projectRequestRoutes from "./routes/project-request.routes.js";

const app = express();
app.set("trust proxy", process.env.TRUST_PROXY === "1" ? 1 : false);
if (process.env.NODE_ENV === "production" && !process.env.CLIENT_URL) {
  throw new Error("CLIENT_URL wajib dikonfigurasi untuk production");
}
const clientOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
if (process.env.NODE_ENV === "production" && !clientOrigin.startsWith("https://")) {
  throw new Error("CLIENT_URL harus menggunakan HTTPS untuk production");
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