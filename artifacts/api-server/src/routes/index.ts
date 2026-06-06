import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { profileRouter } from "./profile";
import { telegramRouter } from "./telegram";
import { ordersRouter } from "./orders";
import { eventsRouter } from "./events";
import { dashboardRouter } from "./dashboard";
import { cronRouter } from "./cron";

const router: IRouter = Router();

router.use(healthRouter);
router.use(profileRouter);
router.use(telegramRouter);
router.use(ordersRouter);
router.use(eventsRouter);
router.use(dashboardRouter);
router.use(cronRouter);

export default router;
