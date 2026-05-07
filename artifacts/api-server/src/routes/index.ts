import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import propertiesRouter from "./properties.js";
import analysisRouter from "./analysis.js";
import marketDataRouter from "./marketData.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(propertiesRouter);
router.use(analysisRouter);
router.use(marketDataRouter);

export default router;
