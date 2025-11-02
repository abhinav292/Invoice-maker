import { sql } from "drizzle-orm";
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  decimal,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Session storage table - Required for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);

// User storage table - Required for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role", { length: 20 }).notNull().default("user"), // 'admin' or 'user'
  password: varchar("password", { length: 255 }), // For local admin-created accounts
  isLocalAccount: boolean("is_local_account").notNull().default(false), // true for admin-created accounts
  accountValidFrom: timestamp("account_valid_from"), // Account validity start date
  accountValidUntil: timestamp("account_valid_until"), // Account validity end date
  isActive: boolean("is_active").notNull().default(true), // Can be disabled by admin
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Schema for creating local users via admin panel
export const insertLocalUserSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  password: z.string().min(6),
  role: z.enum(["user", "admin"]).default("user"),
  accountValidFrom: z.string().optional(),
  accountValidUntil: z.string().optional(),
});

export type InsertLocalUser = z.infer<typeof insertLocalUserSchema>;

// Letterhead templates
export const templates = pgTable("templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  htmlContent: text("html_content").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTemplateSchema = createInsertSchema(templates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTemplate = z.infer<typeof insertTemplateSchema>;
export type Template = typeof templates.$inferSelect;

// Tax configurations
export const taxConfigs = pgTable("tax_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 100 }).notNull(), // e.g., "GST", "TDS", "VAT"
  percentage: decimal("percentage", { precision: 5, scale: 2 }).notNull(),
  isEnabled: boolean("is_enabled").notNull().default(true),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTaxConfigSchema = createInsertSchema(taxConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTaxConfig = z.infer<typeof insertTaxConfigSchema>;
export type TaxConfig = typeof taxConfigs.$inferSelect;

// Invoices
export const invoices = pgTable("invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  invoiceNumber: varchar("invoice_number", { length: 50 }).notNull().unique(),
  
  // Customer details
  customerName: varchar("customer_name", { length: 255 }).notNull(),
  customerEmail: varchar("customer_email", { length: 255 }),
  customerAddress: text("customer_address"),
  customerPhone: varchar("customer_phone", { length: 50 }),
  
  // Invoice details
  invoiceDate: timestamp("invoice_date").notNull(),
  dueDate: timestamp("due_date"),
  
  // Calculation mode: 'pre_tax' or 'inclusive'
  calculationMode: varchar("calculation_mode", { length: 20 }).notNull().default("pre_tax"),
  
  // Financial details
  subtotal: decimal("subtotal", { precision: 12, scale: 2 }).notNull(),
  taxAmount: decimal("tax_amount", { precision: 12, scale: 2 }).notNull(),
  total: decimal("total", { precision: 12, scale: 2 }).notNull(),
  
  // Template reference
  templateId: varchar("template_id").references(() => templates.id),
  
  // Tax breakdown stored as JSON
  taxBreakdown: jsonb("tax_breakdown"), // { gst: 100, tds: 50, ... }
  
  // Notes
  notes: text("notes"),
  
  // Status
  status: varchar("status", { length: 20 }).notNull().default("draft"), // draft, sent, paid
  
  // Owner
  createdBy: varchar("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertInvoiceSchema = createInsertSchema(invoices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  invoiceDate: z.string().or(z.date()),
  dueDate: z.string().or(z.date()).optional().nullable(),
});

export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type Invoice = typeof invoices.$inferSelect;

// Invoice line items
export const lineItems = pgTable("line_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  invoiceId: varchar("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  unitPrice: decimal("unit_price", { precision: 12, scale: 2 }).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  order: integer("order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertLineItemSchema = createInsertSchema(lineItems).omit({
  id: true,
  createdAt: true,
});

export type InsertLineItem = z.infer<typeof insertLineItemSchema>;
export type LineItem = typeof lineItems.$inferSelect;

// Relations
export const invoicesRelations = relations(invoices, ({ many, one }) => ({
  lineItems: many(lineItems),
  template: one(templates, {
    fields: [invoices.templateId],
    references: [templates.id],
  }),
  creator: one(users, {
    fields: [invoices.createdBy],
    references: [users.id],
  }),
}));

export const lineItemsRelations = relations(lineItems, ({ one }) => ({
  invoice: one(invoices, {
    fields: [lineItems.invoiceId],
    references: [invoices.id],
  }),
}));

export const templatesRelations = relations(templates, ({ one }) => ({
  creator: one(users, {
    fields: [templates.createdBy],
    references: [users.id],
  }),
}));
