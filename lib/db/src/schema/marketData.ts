import {
  pgTable,
  serial,
  text,
  numeric,
  integer,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const postcodeMetricsTable = pgTable(
  "postcode_metrics",
  {
    id: serial("id").primaryKey(),
    postcode: text("postcode").notNull(),
    district: text("district").notNull(),
    region: text("region"),
    averagePropertyPrice: numeric("average_property_price", { precision: 12, scale: 2 }),
    averageRentalYield: numeric("average_rental_yield", { precision: 6, scale: 4 }),
    priceGrowth1yr: numeric("price_growth_1yr", { precision: 6, scale: 4 }),
    priceGrowth5yr: numeric("price_growth_5yr", { precision: 6, scale: 4 }),
    priceGrowth10yr: numeric("price_growth_10yr", { precision: 6, scale: 4 }),
    averageMonthlyRent: numeric("average_monthly_rent", { precision: 10, scale: 2 }),
    rentalDemandScore: numeric("rental_demand_score", { precision: 5, scale: 2 }),
    transactionVolume12m: integer("transaction_volume_12m"),
    liquidityScore: numeric("liquidity_score", { precision: 5, scale: 2 }),
    affordabilityRatio: numeric("affordability_ratio", { precision: 6, scale: 2 }),
    investmentGrade: text("investment_grade"),
    keyInsights: jsonb("key_insights"),
    rawData: jsonb("raw_data"),
    dataSource: text("data_source").notNull(),
    cachedAt: timestamp("cached_at").notNull().defaultNow(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => [
    index("postcode_metrics_postcode_idx").on(table.postcode),
    index("postcode_metrics_district_idx").on(table.district),
    index("postcode_metrics_expires_at_idx").on(table.expiresAt),
  ],
);

export const comparableSalesTable = pgTable(
  "comparable_sales",
  {
    id: serial("id").primaryKey(),
    address: text("address").notNull(),
    postcode: text("postcode").notNull(),
    district: text("district").notNull(),
    propertyType: text("property_type"),
    bedrooms: integer("bedrooms"),
    soldPrice: numeric("sold_price", { precision: 12, scale: 2 }).notNull(),
    soldDate: text("sold_date").notNull(),
    newBuild: text("new_build"),
    tenure: text("tenure"),
    pricePerSqFt: numeric("price_per_sq_ft", { precision: 8, scale: 2 }),
    transactionId: text("transaction_id"),
    rawData: jsonb("raw_data"),
    dataSource: text("data_source").notNull(),
    importedAt: timestamp("imported_at").notNull().defaultNow(),
  },
  (table) => [
    index("comparable_sales_postcode_idx").on(table.postcode),
    index("comparable_sales_district_idx").on(table.district),
    index("comparable_sales_sold_date_idx").on(table.soldDate),
    index("comparable_sales_property_type_idx").on(table.propertyType),
  ],
);

export const cachedApiResponsesTable = pgTable(
  "cached_api_responses",
  {
    id: serial("id").primaryKey(),
    cacheKey: text("cache_key").notNull(),
    dataType: text("data_type").notNull(),
    payload: jsonb("payload").notNull(),
    dataSource: text("data_source").notNull(),
    cachedAt: timestamp("cached_at").notNull().defaultNow(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => [
    uniqueIndex("cached_api_responses_cache_key_idx").on(table.cacheKey),
    index("cached_api_responses_expires_at_idx").on(table.expiresAt),
    index("cached_api_responses_data_type_idx").on(table.dataType),
  ],
);

export const insertPostcodeMetricsSchema = createInsertSchema(
  postcodeMetricsTable,
).omit({ id: true });

export const insertComparableSaleSchema = createInsertSchema(
  comparableSalesTable,
).omit({ id: true });

export const insertCachedApiResponseSchema = createInsertSchema(
  cachedApiResponsesTable,
).omit({ id: true });

export type InsertPostcodeMetrics = z.infer<typeof insertPostcodeMetricsSchema>;
export type PostcodeMetrics = typeof postcodeMetricsTable.$inferSelect;
export type InsertComparableSale = z.infer<typeof insertComparableSaleSchema>;
export type ComparableSale = typeof comparableSalesTable.$inferSelect;
export type InsertCachedApiResponse = z.infer<typeof insertCachedApiResponseSchema>;
export type CachedApiResponse = typeof cachedApiResponsesTable.$inferSelect;
