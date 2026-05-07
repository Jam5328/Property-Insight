import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { propertiesTable } from "./properties";

export const savedScenariosTable = pgTable(
  "saved_scenarios",
  {
    id: serial("id").primaryKey(),
    propertyId: integer("property_id").references(() => propertiesTable.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    scenarioType: text("scenario_type").notNull().default("custom"),
    input: jsonb("input").notNull(),
    result: jsonb("result").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("saved_scenarios_property_id_idx").on(table.propertyId),
    index("saved_scenarios_created_at_idx").on(table.createdAt),
  ],
);

export const insertSavedScenarioSchema = createInsertSchema(
  savedScenariosTable,
).omit({ id: true, createdAt: true });

export type InsertSavedScenario = z.infer<typeof insertSavedScenarioSchema>;
export type SavedScenario = typeof savedScenariosTable.$inferSelect;
