import { Router } from "express";
import { createProjectRequest } from "../controllers/project-request.controller.js";

const router = Router();

router.post("/", createProjectRequest);

export default router;
