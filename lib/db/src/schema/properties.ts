import {
  pgTable,
  serial,
  text,
  numeric,
  integer,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const propertiesTable = pgTable(
  "properties",
  {
    id: serial("id").primaryKey(),
    address: text("address").notNull(),
    postcode: text("postcode").notNull(),
    propertyType: text("property_type").notNull(),
    bedrooms: integer("bedrooms").notNull().default(1),
    bathrooms: integer("bathrooms"),
    purchasePrice: numeric("purchase_price", { precision: 12, scale: 2 }).notNull(),
    estimatedValue: numeric("estimated_value", { precision: 12, scale: 2 }),
    estimatedRent: numeric("estimated_rent", { precision: 10, scale: 2 }),
    epcRating: text("epc_rating"),
    tenure: text("tenure"),
    leaseYearsRemaining: integer("lease_years_remaining"),
    notes: text("notes"),
    investmentScore: numeric("investment_score", { precision: 5, scale: 2 }),
    grossYield: numeric("gross_yield", { precision: 6, scale: 4 }),
    netYield: numeric("net_yield", { precision: 6, scale: 4 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("properties_postcode_idx").on(table.postcode),
    index("properties_created_at_idx").on(table.createdAt),
    index("properties_investment_score_idx").on(table.investmentScore),
  ],
);

export const insertPropertySchema = createInsertSchema(propertiesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProperty = z.infer<typeof insertPropertySchema>;
export type Property = typeof propertiesTable.$inferSelect;
