import { Router } from "express";
import { ScorePropertyBody, RunScenarioAnalysisBody, GetComparablesQueryParams, GetRentalComparablesQueryParams, GetPostcodeAnalyticsParams, GetPostcodeHPIQueryParams, GetMortgageRatesQueryParams, GetEPCDataQueryParams, ListSavedScenariosQueryParams } from "@workspace/api-zod";
import { scoreProperty } from "../services/investmentScoring.js";
import { runScenarioAnalysis } from "../services/scenarioAnalysis.js";
import { fetchSoldPricesFromLandRegistry, fetchRentalComparables, fetchPostcodeAnalytics, fetchHPIData, fetchMortgageRates, fetchEPCData, fetchMarketOverview } from "../services/ukDataIntegrations.js";
import { db } from "@workspace/db";
import { savedScenariosTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

// GET /comparables
router.get("/comparables", async (req, res) => {
  const params = GetComparablesQueryParams.safeParse(req.query);
  if (!params.success) return res.status(400).json({ error: "Bad Request", message: params.error.message });

  const { postcode, propertyType, months, limit } = params.data;

  try {
    const { comparables, summary } = await fetchSoldPricesFromLandRegistry(postcode, propertyType, months, limit);
    return res.json({
      postcode,
      comparables,
      summary,
      dataSource: "HM Land Registry Price Paid",
      lastUpdated: new Date().toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Comparables fetch failed");
    return res.status(500).json({ error: "Fetch Failed", message: String(err) });
  }
});

// GET /comparables/rental
router.get("/comparables/rental", async (req, res) => {
  const params = GetRentalComparablesQueryParams.safeParse(req.query);
  if (!params.success) return res.status(400).json({ error: "Bad Request", message: params.error.message });

  const { postcode, bedrooms, propertyType } = params.data;

  try {
    const { rentalComparables, summary } = await fetchRentalComparables(postcode, bedrooms, propertyType);
    return res.json({
      postcode,
      bedrooms,
      rentalComparables,
      summary,
      dataSource: "Market estimate (Zoopla/Rightmove API integration ready)",
      lastUpdated: new Date().toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Rental comparables fetch failed");
    return res.status(500).json({ error: "Fetch Failed", message: String(err) });
  }
});

// GET /postcode/:postcode/analytics
router.get("/postcode/:postcode/analytics", async (req, res) => {
  const params = GetPostcodeAnalyticsParams.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Bad Request", message: "Invalid postcode" });

  try {
    const analytics = await fetchPostcodeAnalytics(params.data.postcode);
    return res.json(analytics);
  } catch (err) {
    req.log.error({ err }, "Postcode analytics failed");
    return res.status(500).json({ error: "Fetch Failed", message: String(err) });
  }
});

// GET /postcode/:postcode/hpi
router.get("/postcode/:postcode/hpi", async (req, res) => {
  const pathParams = GetPostcodeAnalyticsParams.safeParse(req.params);
  const queryParams = GetPostcodeHPIQueryParams.safeParse(req.query);
  if (!pathParams.success) return res.status(400).json({ error: "Bad Request", message: "Invalid postcode" });

  const years = queryParams.success ? queryParams.data.years : 5;
  const district = pathParams.data.postcode.split(" ")[0];

  try {
    const hpi = await fetchHPIData(district!, years);
    return res.json({ ...hpi, postcode: pathParams.data.postcode });
  } catch (err) {
    req.log.error({ err }, "HPI fetch failed");
    return res.status(500).json({ error: "Fetch Failed", message: String(err) });
  }
});

// POST /scoring
router.post("/scoring", async (req, res) => {
  const body = ScorePropertyBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "Bad Request", message: body.error.message });

  try {
    const result = scoreProperty({
      purchasePrice: body.data.purchasePrice,
      estimatedValue: body.data.estimatedValue,
      monthlyRent: body.data.monthlyRent,
      grossYield: body.data.grossYield,
      netYield: body.data.netYield,
      cashOnCashReturn: body.data.cashOnCashReturn,
      monthlyCashFlow: body.data.monthlyCashFlow,
      ltv: body.data.ltv ?? 75,
      postcode: body.data.postcode,
      propertyType: body.data.propertyType,
      bedrooms: body.data.bedrooms,
      epcRating: body.data.epcRating,
      priceGrowth5yr: body.data.priceGrowth5yr,
      rentalDemandScore: body.data.rentalDemandScore,
      comparablesSummary: body.data.comparablesSummary as any,
      rentalSummary: body.data.rentalSummary as any,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: "Scoring Error", message: String(err) });
  }
});

// POST /scenarios
router.post("/scenarios", async (req, res) => {
  const body = RunScenarioAnalysisBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "Bad Request", message: body.error.message });

  try {
    const result = runScenarioAnalysis({
      purchasePrice: body.data.purchasePrice,
      deposit: body.data.deposit,
      monthlyRent: body.data.monthlyRent,
      mortgageRate: body.data.mortgageRate,
      mortgageTerm: body.data.mortgageTerm,
      currentMonthlyCashFlow: body.data.currentMonthlyCashFlow ?? 0,
      isAdditionalProperty: body.data.isAdditionalProperty,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: "Scenario Error", message: String(err) });
  }
});

// GET /scenarios/saved
router.get("/scenarios/saved", async (req, res) => {
  const params = ListSavedScenariosQueryParams.safeParse(req.query);

  const query = db.select().from(savedScenariosTable).orderBy(desc(savedScenariosTable.createdAt));

  const rows = await query;
  const pidFilter = params.success ? params.data.propertyId : undefined;
  const filtered = pidFilter != null
    ? rows.filter((r) => r.propertyId === pidFilter)
    : rows;

  return res.json(filtered.map((r) => ({
    id: r.id,
    propertyId: r.propertyId,
    name: r.name,
    scenarioType: r.scenarioType,
    input: r.input,
    result: r.result,
    createdAt: r.createdAt.toISOString(),
  })));
});

// POST /scenarios/saved
router.post("/scenarios/saved", async (req, res) => {
  const { name, scenarioType, propertyId, input, result } = req.body;
  if (!name || !scenarioType || !input || !result) {
    return res.status(400).json({ error: "Bad Request", message: "Missing required fields" });
  }

  const [saved] = await db.insert(savedScenariosTable).values({
    propertyId: propertyId ?? null,
    name,
    scenarioType,
    input,
    result,
  }).returning();

  return res.status(201).json({
    id: saved!.id,
    propertyId: saved!.propertyId,
    name: saved!.name,
    scenarioType: saved!.scenarioType,
    input: saved!.input,
    result: saved!.result,
    createdAt: saved!.createdAt.toISOString(),
  });
});

// GET /market/rates
router.get("/market/rates", async (req, res) => {
  const params = GetMortgageRatesQueryParams.safeParse(req.query);
  const ltv = params.success ? params.data.ltv : undefined;
  const type = params.success ? params.data.type : undefined;

  try {
    const rates = await fetchMortgageRates(ltv, type);
    return res.json(rates);
  } catch (err) {
    req.log.error({ err }, "Mortgage rates fetch failed");
    return res.status(500).json({ error: "Fetch Failed", message: String(err) });
  }
});

// GET /market/epc
router.get("/market/epc", async (req, res) => {
  const params = GetEPCDataQueryParams.safeParse(req.query);
  if (!params.success) return res.status(400).json({ error: "Bad Request", message: "Postcode required" });

  try {
    const epc = await fetchEPCData(params.data.postcode, params.data.address);
    return res.json(epc);
  } catch (err) {
    req.log.error({ err }, "EPC fetch failed");
    return res.status(500).json({ error: "Fetch Failed", message: String(err) });
  }
});

// GET /market/overview
router.get("/market/overview", async (req, res) => {
  try {
    const overview = await fetchMarketOverview();
    return res.json(overview);
  } catch (err) {
    req.log.error({ err }, "Market overview failed");
    return res.status(500).json({ error: "Fetch Failed", message: String(err) });
  }
});

export default router;
