import {
  pgTable,
  serial,
  text,
  numeric,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { propertiesTable } from "./properties";

export const propertyAnalysisTable = pgTable(
  "property_analysis",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").references(() => propertiesTable.id, {
      onDelete: "cascade",
    }),
    purchasePrice: numeric("purchase_price", { precision: 12, scale: 2 }).notNull(),
    monthlyRent: numeric("monthly_rent", { precision: 10, scale: 2 }),
    deposit: numeric("deposit", { precision: 12, scale: 2 }),
    mortgageRate: numeric("mortgage_rate", { precision: 6, scale: 4 }),
    mortgageTerm: integer("mortgage_term"),
    grossYield: numeric("gross_yield", { precision: 6, scale: 4 }),
    netYield: numeric("net_yield", { precision: 6, scale: 4 }),
    cashOnCashReturn: numeric("cash_on_cash_return", { precision: 6, scale: 4 }),
    monthlyCashFlow: numeric("monthly_cash_flow", { precision: 10, scale: 2 }),
    stampDuty: numeric("stamp_duty", { precision: 10, scale: 2 }),
    totalAcquisitionCost: numeric("total_acquisition_cost", { precision: 12, scale: 2 }),
    investmentScore: numeric("investment_score", { precision: 5, scale: 2 }),
    opportunityScore: numeric("opportunity_score", { precision: 5, scale: 2 }),
    riskScore: numeric("risk_score", { precision: 5, scale: 2 }),
    confidenceScore: numeric("confidence_score", { precision: 5, scale: 2 }),
    grade: text("grade"),
    financialMetrics: jsonb("financial_metrics"),
    scoringResult: jsonb("scoring_result"),
    comparables: jsonb("comparables"),
    rentalComparables: jsonb("rental_comparables"),
    postcodeAnalytics: jsonb("postcode_analytics"),
    scenarioResult: jsonb("scenario_result"),
    epcData: jsonb("epc_data"),
    recommendations: jsonb("recommendations"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("property_analysis_property_id_idx").on(table.propertyId),
    index("property_analysis_created_at_idx").on(table.createdAt),
  ],
);

export const insertPropertyAnalysisSchema = createInsertSchema(
  propertyAnalysisTable,
).omit({ id: true, createdAt: true });

export type InsertPropertyAnalysis = z.infer<typeof insertPropertyAnalysisSchema>;
export type PropertyAnalysis = typeof propertyAnalysisTable.$inferSelect;
