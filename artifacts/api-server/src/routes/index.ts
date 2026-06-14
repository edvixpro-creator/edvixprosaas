import { Router, type IRouter } from "express";
import healthRouter from "./health";
import meRouter from "./me";
import adminRouter from "./admin";
import schoolRouter from "./school";
import peopleRouter from "./people";
import academicsRouter from "./academics";
import feesRouter, { publicFeesRouter } from "./fees";
import commsRouter from "./comms";
import portalsRouter from "./portals";
import modulesRouter from "./modules";
import circularsRouter, { publicCircularsRouter } from "./circulars";
import accountingRouter from "./accounting";
import hrDashboardRouter from "./hr-dashboard";
import studentDashboardRouter from "./student-dashboard";
import affiliatesRouter, { publicAffiliatesRouter } from "./affiliates";
import marketingResourcesRouter from "./marketing-resources";
import storageRouter from "./storage";
import promotionRouter from "./promotion";
import curriculumRouter from "./curriculum";
import userManagementRouter from "./user-management";
import ptmRouter from "./ptm";
import cmsRouter, { publicCmsRouter } from "./cms";
import assistantRouter from "./assistant";
import performanceRouter from "./performance";
import frontDeskRouter from "./front-desk";
import { requireAuth } from "../lib/auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(meRouter);
router.use(publicCircularsRouter);
router.use(publicFeesRouter);
router.use(publicAffiliatesRouter);
router.use(publicCmsRouter);

router.use(storageRouter);
router.use(requireAuth);
router.use(adminRouter);
router.use(affiliatesRouter);
router.use(marketingResourcesRouter);
router.use(promotionRouter);
// Portal routes (teacher/student/parent) must be registered BEFORE schoolRouter,
// peopleRouter, and academicsRouter because those have router-level
// requireRole("school_admin") middleware that blocks all non-admin requests.
router.use(portalsRouter);
router.use(curriculumRouter);
router.use(ptmRouter);
router.use(academicsRouter);
router.use(schoolRouter);
router.use(peopleRouter);
router.use(feesRouter);
router.use(commsRouter);
router.use(modulesRouter);
router.use(circularsRouter);
router.use(accountingRouter);
router.use(hrDashboardRouter);
router.use(studentDashboardRouter);
router.use(userManagementRouter);
router.use(cmsRouter);
router.use(assistantRouter);
router.use(performanceRouter);
router.use(frontDeskRouter);

export default router;
