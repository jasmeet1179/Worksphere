import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js"
import { orgGuard } from "../middlewares/org.middleware.js"
import { listMyTasks } from "../controllers/task.controller.js";

const router = Router({mergeParams: true});

router.use(authenticate, orgGuard);
router.get('/', listMyTasks);

export default router;