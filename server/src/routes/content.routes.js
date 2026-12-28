import { Router } from "express";
import { listPortfolios, listProjects } from "../controllers/content.controller.js";

const router = Router();

router.get("/projects", listProjects);
router.get("/portfolios", listPortfolios);

export default router;
