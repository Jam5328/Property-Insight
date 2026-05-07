import { Router } from "express";
import { db } from "@workspace/db";
import { propertiesTable, propertyAnalysisTable } from "@workspace/db";
import { eq, desc, asc, count, sql } from "drizzle-orm";
import {
  ListPropertiesQueryParams,
  CreatePropertyBody,
  UpdatePropertyBody,
  GetPropertyParams,
  UpdatePropertyParams,
  DeletePropertyParams,
} from "@workspace/api-zod";

const router = Router();

// GET /properties
router.get("/properties", async (req, res) => {
  const params = ListPropertiesQueryParams.safeParse(req.query);
  if (!params.success) {
    return res.status(400).json({ error: "Bad Request", message: params.error.message });
  }

  const { page, limit, sortBy, sortDir } = params.data;
  const offset = (page - 1) * limit;

  const orderCol =
    sortBy === "price"
      ? propertiesTable.purchasePrice
      : sortBy === "yield"
        ? propertiesTable.grossYield
        : sortBy === "score"
          ? propertiesTable.investmentScore
          : propertiesTable.createdAt;

  const orderFn = sortDir === "asc" ? asc : desc;

  const [properties, [{ total }]] = await Promise.all([
    db.select().from(propertiesTable).orderBy(orderFn(orderCol)).limit(limit).offset(offset),
    db.select({ total: count() }).from(propertiesTable),
  ]);

  return res.json({
    properties: properties.map(serializeProperty),
    total: Number(total),
    page,
    limit,
  });
});

// GET /properties/summary — must be before /:id
router.get("/properties/summary", async (req, res) => {
  const properties = await db.select().from(propertiesTable);

  if (properties.length === 0) {
    return res.json({
      totalProperties: 0,
      totalValue: 0,
      totalInvestment: 0,
      averageYield: 0,
      averageScore: 0,
      monthlyRentalIncome: 0,
      topPerformers: [],
      recentlyAdded: [],
      yieldDistribution: [],
    });
  }

  const totalValue = properties.reduce((s, p) => s + parseFloat(String(p.estimatedValue ?? p.purchasePrice)), 0);
  const totalInvestment = properties.reduce((s, p) => s + parseFloat(String(p.purchasePrice)), 0);
  const yields = properties.filter((p) => p.grossYield != null).map((p) => parseFloat(String(p.grossYield)));
  const scores = properties.filter((p) => p.investmentScore != null).map((p) => parseFloat(String(p.investmentScore)));
  const averageYield = yields.length > 0 ? yields.reduce((s, y) => s + y, 0) / yields.length : 0;
  const averageScore = scores.length > 0 ? scores.reduce((s, sc) => s + sc, 0) / scores.length : 0;
  const monthlyRentalIncome = properties.reduce((s, p) => s + parseFloat(String(p.estimatedRent ?? 0)), 0);

  const topPerformers = [...properties]
    .filter((p) => p.investmentScore != null)
    .sort((a, b) => parseFloat(String(b.investmentScore)) - parseFloat(String(a.investmentScore)))
    .slice(0, 5)
    .map(serializeProperty);

  const recentlyAdded = [...properties]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)
    .map(serializeProperty);

  // Yield distribution buckets
  const yieldDistribution = [
    { range: "<3%", count: 0 },
    { range: "3-4%", count: 0 },
    { range: "4-5%", count: 0 },
    { range: "5-6%", count: 0 },
    { range: "6-7%", count: 0 },
    { range: ">7%", count: 0 },
  ];

  for (const y of yields) {
    if (y < 3) yieldDistribution[0]!.count++;
    else if (y < 4) yieldDistribution[1]!.count++;
    else if (y < 5) yieldDistribution[2]!.count++;
    else if (y < 6) yieldDistribution[3]!.count++;
    else if (y < 7) yieldDistribution[4]!.count++;
    else yieldDistribution[5]!.count++;
  }

  return res.json({
    totalProperties: properties.length,
    totalValue: Math.round(totalValue),
    totalInvestment: Math.round(totalInvestment),
    averageYield: Math.round(averageYield * 100) / 100,
    averageScore: Math.round(averageScore * 10) / 10,
    monthlyRentalIncome: Math.round(monthlyRentalIncome),
    topPerformers,
    recentlyAdded,
    yieldDistribution,
  });
});

// GET /properties/:id
router.get("/properties/:id", async (req, res) => {
  const params = GetPropertyParams.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Bad Request", message: "Invalid ID" });

  const [property] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, params.data.id));
  if (!property) return res.status(404).json({ error: "Not Found", message: "Property not found" });

  const [analysis] = await db
    .select()
    .from(propertyAnalysisTable)
    .where(eq(propertyAnalysisTable.propertyId, property.id))
    .orderBy(desc(propertyAnalysisTable.createdAt))
    .limit(1);

  return res.json({
    property: serializeProperty(property),
    analysis: analysis
      ? {
          financial: analysis.financialMetrics,
          scoring: analysis.scoringResult,
          comparables: analysis.comparables,
          rentalComparables: analysis.rentalComparables,
          postcodeAnalytics: analysis.postcodeAnalytics,
          epc: analysis.epcData,
          scenarios: analysis.scenarioResult,
          recommendations: analysis.recommendations,
          analysedAt: analysis.createdAt.toISOString(),
        }
      : null,
    scenarios: [],
  });
});

// POST /properties
router.post("/properties", async (req, res) => {
  const body = CreatePropertyBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "Bad Request", message: body.error.message });

  const [property] = await db
    .insert(propertiesTable)
    .values({
      address: body.data.address,
      postcode: body.data.postcode.toUpperCase().trim(),
      propertyType: body.data.propertyType,
      bedrooms: body.data.bedrooms,
      bathrooms: body.data.bathrooms,
      purchasePrice: String(body.data.purchasePrice),
      estimatedValue: body.data.estimatedValue != null ? String(body.data.estimatedValue) : null,
      estimatedRent: body.data.estimatedRent != null ? String(body.data.estimatedRent) : null,
      epcRating: body.data.epcRating,
      tenure: body.data.tenure,
      leaseYearsRemaining: body.data.leaseYearsRemaining,
      notes: body.data.notes,
    })
    .returning();

  return res.status(201).json(serializeProperty(property!));
});

// PUT /properties/:id
router.put("/properties/:id", async (req, res) => {
  const params = UpdatePropertyParams.safeParse(req.params);
  const body = UpdatePropertyBody.safeParse(req.body);
  if (!params.success || !body.success)
    return res.status(400).json({ error: "Bad Request", message: "Invalid input" });

  const [existing] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, params.data.id));
  if (!existing) return res.status(404).json({ error: "Not Found", message: "Property not found" });

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (body.data.address !== undefined) updates["address"] = body.data.address;
  if (body.data.postcode !== undefined) updates["postcode"] = body.data.postcode.toUpperCase().trim();
  if (body.data.propertyType !== undefined) updates["propertyType"] = body.data.propertyType;
  if (body.data.bedrooms !== undefined) updates["bedrooms"] = body.data.bedrooms;
  if (body.data.bathrooms !== undefined) updates["bathrooms"] = body.data.bathrooms;
  if (body.data.purchasePrice !== undefined) updates["purchasePrice"] = String(body.data.purchasePrice);
  if (body.data.estimatedValue !== undefined) updates["estimatedValue"] = body.data.estimatedValue != null ? String(body.data.estimatedValue) : null;
  if (body.data.estimatedRent !== undefined) updates["estimatedRent"] = body.data.estimatedRent != null ? String(body.data.estimatedRent) : null;
  if (body.data.epcRating !== undefined) updates["epcRating"] = body.data.epcRating;
  if (body.data.tenure !== undefined) updates["tenure"] = body.data.tenure;
  if (body.data.leaseYearsRemaining !== undefined) updates["leaseYearsRemaining"] = body.data.leaseYearsRemaining;
  if (body.data.notes !== undefined) updates["notes"] = body.data.notes;

  const [updated] = await db
    .update(propertiesTable)
    .set(updates)
    .where(eq(propertiesTable.id, params.data.id))
    .returning();

  return res.json(serializeProperty(updated!));
});

// DELETE /properties/:id
router.delete("/properties/:id", async (req, res) => {
  const params = DeletePropertyParams.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Bad Request", message: "Invalid ID" });

  await db.delete(propertiesTable).where(eq(propertiesTable.id, params.data.id));
  return res.status(204).send();
});

function serializeProperty(p: typeof propertiesTable.$inferSelect) {
  return {
    id: p.id,
    address: p.address,
    postcode: p.postcode,
    propertyType: p.propertyType,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    purchasePrice: parseFloat(String(p.purchasePrice)),
    estimatedValue: p.estimatedValue != null ? parseFloat(String(p.estimatedValue)) : undefined,
    estimatedRent: p.estimatedRent != null ? parseFloat(String(p.estimatedRent)) : undefined,
    epcRating: p.epcRating,
    tenure: p.tenure,
    leaseYearsRemaining: p.leaseYearsRemaining,
    notes: p.notes,
    investmentScore: p.investmentScore != null ? parseFloat(String(p.investmentScore)) : null,
    grossYield: p.grossYield != null ? parseFloat(String(p.grossYield)) : null,
    netYield: p.netYield != null ? parseFloat(String(p.netYield)) : null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export default router;
