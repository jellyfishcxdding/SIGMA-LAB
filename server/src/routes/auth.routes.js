import { Router } from "express";
import {
  changePassword,
  forgotPassword,
  googleLogin,
  login,
  logout,
  me,
  register,
  resendVerification,
  resetPassword,
  updateProfile,
  verifyEmail,
} from "../controllers/auth.controller.js";
import { authenticate, requireTrustedOrigin } from "../middleware/auth.js";
import {
  emailSendLimiter,
  loginLimiter,
  registrationLimiter,
  tokenActionLimiter,
} from "../middleware/rate-limit.js";

const router = Router();

router.use(requireTrustedOrigin);
router.post("/register", registrationLimiter, register);
router.post("/login", loginLimiter, login);
router.post("/google", loginLimiter, googleLogin);
router.post("/verify-email", tokenActionLimiter, verifyEmail);
router.post("/resend-verification", emailSendLimiter, resendVerification);
router.post("/forgot-password", emailSendLimiter, forgotPassword);
router.post("/reset-password", tokenActionLimiter, resetPassword);
router.post("/logout", logout);
router.get("/me", authenticate, me);
router.put("/profile", authenticate, updateProfile);
router.put("/change-password", authenticate, changePassword);

export default router;