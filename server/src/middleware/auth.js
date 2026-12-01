import jwt from "jsonwebtoken";
import process from "node:process";

export function authenticate(req, res, next) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) return res.status(401).json({ message: "Token tidak ada" });
  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ message: "Konfigurasi autentikasi server belum lengkap" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Token tidak valid atau kedaluwarsa" });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Hanya admin yang boleh mengakses" });
  }
  next();
}