import { Router } from "express";
import { db } from "@workspace/db";
import { propertiesTable, propertyAnalysisTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { AnalysePropertyBody, CalculateFinancialsBody, CalculateStampDutyBody, CalculateMortgageBody } from "@workspace/api-zod";
import { calculateFinancials, calculateStampDuty, calculateMortgage } from "../services/financialEngine.js";
import { scoreProperty } from "../services/investmentScoring.js";
import { runScenarioAnalysis } from "../services/scenarioAnalysis.js";
import { fetchSoldPricesFromLandRegistry, fetchPostcodeAnalytics, fetchRentalComparables, fetchEPCData } from "../services/ukDataIntegrations.js";
import { generateRecommendations } from "../services/recommendations.js";

const router = Router();

// POST /analyse — Full property analysis engine
router.post("/analyse", async (req, res) => {
  const body = AnalysePropertyBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "Bad Request", message: body.error.message });

  const {
    address,
    postcode,
    propertyType,
    bedrooms,
    purchasePrice,
    estimatedValue,
    estimatedRent,
    deposit = purchasePrice * 0.25,
    mortgageRate = 5.39,
    mortgageTerm = 25,
    isFirstTimeBuyer = false,
    isAdditionalProperty = true,
    epcRating,
    savePropertyId,
  } = body.data;

  const monthlyRent = estimatedRent ?? 0;

  try {
    // Run all data fetches in parallel
    const [comparablesResult, rentalResult, postcodeData, epcData] = await Promise.all([
      fetchSoldPricesFromLandRegistry(postcode, propertyType, 12, 20),
      fetchRentalComparables(postcode, bedrooms, propertyType),
      fetchPostcodeAnalytics(postcode),
      epcRating ? Promise.resolve({ postcode, rating: epcRating, dataSource: "user-provided", recommendations: [] } as any) : fetchEPCData(postcode, address),
    ]);

    // Financial calculations
    const financial = calculateFinancials({
      purchasePrice,
      estimatedValue,
      monthlyRent,
      deposit,
      mortgageRate,
      mortgageTerm,
      isFirstTimeBuyer,
      isAdditionalProperty,
    });

    // Investment scoring
    const scoring = scoreProperty({
      purchasePrice,
      estimatedValue,
      monthlyRent,
      grossYield: financial.grossYield,
      netYield: financial.netYield,
      cashOnCashReturn: financial.cashOnCashReturn,
      monthlyCashFlow: financial.monthlyCashFlow,
      ltv: financial.ltv,
      postcode,
      propertyType,
      bedrooms,
      epcRating: epcRating ?? epcData?.rating,
      priceGrowth5yr: postcodeData.priceGrowth5yr,
      rentalDemandScore: postcodeData.rentalDemandScore,
      comparablesSummary: comparablesResult.summary.count > 0 ? comparablesResult.summary : null,
      rentalSummary: rentalResult.summary.count > 0 ? rentalResult.summary : null,
    });

    // Scenario analysis
    const scenarios = runScenarioAnalysis({
      purchasePrice,
      deposit,
      monthlyRent,
      mortgageRate,
      mortgageTerm,
      currentMonthlyCashFlow: financial.monthlyCashFlow,
      isAdditionalProperty,
    });

    // Recommendations
    const recommendations = generateRecommendations(financial, scoring, postcodeData, epcRating ?? epcData?.rating);

    const result = {
      financial,
      scoring,
      comparables: {
        postcode,
        comparables: comparablesResult.comparables,
        summary: comparablesResult.summary,
        dataSource: "HM Land Registry Price Paid",
        lastUpdated: new Date().toISOString(),
      },
      rentalComparables: {
        postcode,
        bedrooms,
        rentalComparables: rentalResult.rentalComparables,
        summary: rentalResult.summary,
        dataSource: "Market estimate",
        lastUpdated: new Date().toISOString(),
      },
      postcodeAnalytics: postcodeData,
      epc: epcData,
      scenarios,
      recommendations,
      analysedAt: new Date().toISOString(),
    };

    // Optionally save to a property record
    if (savePropertyId) {
      const [existing] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, savePropertyId));
      if (existing) {
        await Promise.all([
          db.insert(propertyAnalysisTable).values({
            propertyId: savePropertyId,
            purchasePrice: String(purchasePrice),
            monthlyRent: monthlyRent > 0 ? String(monthlyRent) : null,
            deposit: String(deposit),
            mortgageRate: String(mortgageRate),
            mortgageTerm,
            grossYield: String(financial.grossYield),
            netYield: String(financial.netYield),
            cashOnCashReturn: String(financial.cashOnCashReturn),
            monthlyCashFlow: String(financial.monthlyCashFlow),
            stampDuty: String(financial.stampDuty),
            totalAcquisitionCost: String(financial.totalAcquisitionCost),
            investmentScore: String(scoring.overallScore),
            opportunityScore: String(scoring.opportunityScore),
            riskScore: String(scoring.riskScore),
            confidenceScore: String(scoring.confidenceScore),
            grade: scoring.grade,
            financialMetrics: financial as any,
            scoringResult: scoring as any,
            comparables: result.comparables as any,
            rentalComparables: result.rentalComparables as any,
            postcodeAnalytics: postcodeData as any,
            scenarioResult: scenarios as any,
            epcData: epcData as any,
            recommendations: recommendations as any,
          }),
          db.update(propertiesTable)
            .set({
              investmentScore: String(scoring.overallScore),
              grossYield: String(financial.grossYield),
              netYield: String(financial.netYield),
              estimatedRent: monthlyRent > 0 ? String(monthlyRent) : existing.estimatedRent,
              updatedAt: new Date(),
            })
            .where(eq(propertiesTable.id, savePropertyId)),
        ]);
      }
    }

    return res.json(result);
  } catch (err) {
    req.log.error({ err }, "Analysis failed");
    return res.status(500).json({ error: "Analysis Failed", message: String(err) });
  }
});

// POST /financial/calculate
router.post("/financial/calculate", async (req, res) => {
  const body = CalculateFinancialsBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "Bad Request", message: body.error.message });

  try {
    const result = calculateFinancials({
      purchasePrice: body.data.purchasePrice,
      estimatedValue: body.data.estimatedValue,
      monthlyRent: body.data.monthlyRent,
      deposit: body.data.deposit,
      mortgageRate: body.data.mortgageRate,
      mortgageTerm: body.data.mortgageTerm,
      isFirstTimeBuyer: body.data.isFirstTimeBuyer,
      isAdditionalProperty: body.data.isAdditionalProperty,
      annualMaintenancePercent: body.data.annualMaintenancePercent,
      managementFeePercent: body.data.managementFeePercent,
      annualInsurance: body.data.annualInsurance,
      voidPeriodWeeks: body.data.voidPeriodWeeks,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: "Calculation Error", message: String(err) });
  }
});

// POST /financial/stamp-duty
router.post("/financial/stamp-duty", async (req, res) => {
  const body = CalculateStampDutyBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "Bad Request", message: body.error.message });

  try {
    const result = calculateStampDuty({
      price: body.data.price,
      isFirstTimeBuyer: body.data.isFirstTimeBuyer,
      isAdditionalProperty: body.data.isAdditionalProperty,
      isCompany: body.data.isCompany,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: "Calculation Error", message: String(err) });
  }
});

// POST /financial/mortgage
router.post("/financial/mortgage", async (req, res) => {
  const body = CalculateMortgageBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "Bad Request", message: body.error.message });

  try {
    const result = calculateMortgage({
      propertyValue: body.data.propertyValue,
      deposit: body.data.deposit,
      annualRate: body.data.annualRate,
      termYears: body.data.termYears,
      repaymentType: body.data.repaymentType as "repayment" | "interest-only",
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: "Calculation Error", message: String(err) });
  }
});

export default router;
