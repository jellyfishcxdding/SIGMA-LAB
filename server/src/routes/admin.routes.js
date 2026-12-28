import { Router } from "express";
import {
  createPortfolio,
  createProject,
  deletePortfolio,
  deleteProject,
  listProjectRequests,
  updatePortfolio,
  updateProject,
  updateProjectRequestStatus,
} from "../controllers/admin.controller.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";
import {
  listPortfolios as listPublicPortfolios,
  listProjects as listPublicProjects,
} from "../controllers/content.controller.js";

const router = Router();

router.use(authenticate, requireAdmin);

router.get("/projects", listPublicProjects);
router.post("/projects", createProject);
router.put("/projects/:id", updateProject);
router.delete("/projects/:id", deleteProject);

router.get("/portfolios", listPublicPortfolios);
router.post("/portfolios", createPortfolio);
router.put("/portfolios/:id", updatePortfolio);
router.delete("/portfolios/:id", deletePortfolio);

router.get("/project-requests", listProjectRequests);
router.patch("/project-requests/:id/status", updateProjectRequestStatus);

export default router;
