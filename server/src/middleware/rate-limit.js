import { rateLimit } from "express-rate-limit";

const createLimiter = (limit, message, skipSuccessfulRequests = false) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests,
  message: { message },
});

export const loginLimiter = createLimiter(
  5,
  "Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.",
  true
);

export const registrationLimiter = createLimiter(
  5,
  "Terlalu banyak percobaan daftar. Coba lagi dalam 15 menit."
);

export const emailSendLimiter = createLimiter(
  3,
  "Terlalu banyak permintaan email. Coba lagi dalam 15 menit."
);

export const tokenActionLimiter = createLimiter(
  10,
  "Terlalu banyak percobaan token. Coba lagi dalam 15 menit."
);
