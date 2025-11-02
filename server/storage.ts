import {
  users,
  templates,
  taxConfigs,
  invoices,
  lineItems,
  type User,
  type UpsertUser,
  type Template,
  type InsertTemplate,
  type TaxConfig,
  type InsertTaxConfig,
  type Invoice,
  type InsertInvoice,
  type LineItem,
  type InsertLineItem,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  upsertUser(user: UpsertUser): Promise<User>;
  createLocalUser(user: UpsertUser): Promise<User>;
  updateUser(id: string, user: Partial<UpsertUser>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  
  // Template operations
  getTemplates(): Promise<Template[]>;
  getTemplate(id: string): Promise<Template | undefined>;
  createTemplate(template: InsertTemplate): Promise<Template>;
  deleteTemplate(id: string): Promise<void>;
  setDefaultTemplate(id: string): Promise<void>;
  
  // Tax config operations
  getTaxConfigs(): Promise<TaxConfig[]>;
  getTaxConfig(id: string): Promise<TaxConfig | undefined>;
  createTaxConfig(config: InsertTaxConfig): Promise<TaxConfig>;
  updateTaxConfig(id: string, config: InsertTaxConfig): Promise<TaxConfig>;
  deleteTaxConfig(id: string): Promise<void>;
  toggleTaxConfig(id: string, isEnabled: boolean): Promise<void>;
  
  // Invoice operations
  getInvoices(userId: string, isAdmin: boolean): Promise<Invoice[]>;
  getInvoice(id: string, userId: string, isAdmin: boolean): Promise<(Invoice & { lineItems: LineItem[]; template?: Template }) | undefined>;
  createInvoice(invoice: InsertInvoice, lineItemsData: InsertLineItem[]): Promise<Invoice>;
  updateInvoice(id: string, invoice: InsertInvoice, lineItemsData: InsertLineItem[]): Promise<Invoice>;
  deleteInvoice(id: string): Promise<void>;
  getNextInvoiceNumber(): Promise<string>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  async createLocalUser(userData: UpsertUser): Promise<User> {
    const [user] = await db.insert(users).values(userData).returning();
    return user;
  }

  async updateUser(id: string, userData: Partial<UpsertUser>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async getTemplates(): Promise<Template[]> {
    return await db.select().from(templates).orderBy(desc(templates.createdAt));
  }

  async getTemplate(id: string): Promise<Template | undefined> {
    const [template] = await db.select().from(templates).where(eq(templates.id, id));
    return template;
  }

  async createTemplate(templateData: InsertTemplate): Promise<Template> {
    const [template] = await db.insert(templates).values(templateData).returning();
    return template;
  }

  async deleteTemplate(id: string): Promise<void> {
    await db.delete(templates).where(eq(templates.id, id));
  }

  async setDefaultTemplate(id: string): Promise<void> {
    await db.update(templates).set({ isDefault: false }).where(eq(templates.isDefault, true));
    await db.update(templates).set({ isDefault: true }).where(eq(templates.id, id));
  }

  async getTaxConfigs(): Promise<TaxConfig[]> {
    return await db.select().from(taxConfigs).orderBy(desc(taxConfigs.createdAt));
  }

  async getTaxConfig(id: string): Promise<TaxConfig | undefined> {
    const [config] = await db.select().from(taxConfigs).where(eq(taxConfigs.id, id));
    return config;
  }

  async createTaxConfig(configData: InsertTaxConfig): Promise<TaxConfig> {
    const [config] = await db.insert(taxConfigs).values(configData).returning();
    return config;
  }

  async updateTaxConfig(id: string, configData: InsertTaxConfig): Promise<TaxConfig> {
    const [config] = await db
      .update(taxConfigs)
      .set({ ...configData, updatedAt: new Date() })
      .where(eq(taxConfigs.id, id))
      .returning();
    return config;
  }

  async deleteTaxConfig(id: string): Promise<void> {
    await db.delete(taxConfigs).where(eq(taxConfigs.id, id));
  }

  async toggleTaxConfig(id: string, isEnabled: boolean): Promise<void> {
    await db.update(taxConfigs).set({ isEnabled }).where(eq(taxConfigs.id, id));
  }

  async getInvoices(userId: string, isAdmin: boolean): Promise<Invoice[]> {
    if (isAdmin) {
      return await db.select().from(invoices).orderBy(desc(invoices.createdAt));
    }
    return await db.select().from(invoices).where(eq(invoices.createdBy, userId)).orderBy(desc(invoices.createdAt));
  }

  async getInvoice(id: string, userId: string, isAdmin: boolean): Promise<(Invoice & { lineItems: LineItem[]; template?: Template }) | undefined> {
    const [invoice] = isAdmin
      ? await db.select().from(invoices).where(eq(invoices.id, id))
      : await db.select().from(invoices).where(and(eq(invoices.id, id), eq(invoices.createdBy, userId)));

    if (!invoice) return undefined;

    const items = await db.select().from(lineItems).where(eq(lineItems.invoiceId, id)).orderBy(lineItems.order);
    
    let template: Template | undefined;
    if (invoice.templateId) {
      const [tmpl] = await db.select().from(templates).where(eq(templates.id, invoice.templateId));
      template = tmpl;
    }

    return { ...invoice, lineItems: items, template };
  }

  async createInvoice(invoiceData: InsertInvoice, lineItemsData: InsertLineItem[]): Promise<Invoice> {
    const invoiceNumber = await this.getNextInvoiceNumber();
    
    const [invoice] = await db
      .insert(invoices)
      .values({ ...invoiceData, invoiceNumber })
      .returning();

    if (lineItemsData.length > 0) {
      await db.insert(lineItems).values(
        lineItemsData.map((item) => ({ ...item, invoiceId: invoice.id }))
      );
    }

    return invoice;
  }

  async updateInvoice(id: string, invoiceData: InsertInvoice, lineItemsData: InsertLineItem[]): Promise<Invoice> {
    const [invoice] = await db
      .update(invoices)
      .set({ ...invoiceData, updatedAt: new Date() })
      .where(eq(invoices.id, id))
      .returning();

    await db.delete(lineItems).where(eq(lineItems.invoiceId, id));

    if (lineItemsData.length > 0) {
      await db.insert(lineItems).values(
        lineItemsData.map((item) => ({ ...item, invoiceId: invoice.id }))
      );
    }

    return invoice;
  }

  async deleteInvoice(id: string): Promise<void> {
    await db.delete(invoices).where(eq(invoices.id, id));
  }

  async getNextInvoiceNumber(): Promise<string> {
    const [latestInvoice] = await db
      .select()
      .from(invoices)
      .orderBy(desc(invoices.createdAt))
      .limit(1);

    if (!latestInvoice) {
      return "INV-0001";
    }

    const lastNumber = parseInt(latestInvoice.invoiceNumber.split("-")[1] || "0");
    const nextNumber = lastNumber + 1;
    return `INV-${nextNumber.toString().padStart(4, "0")}`;
  }
}

export const storage = new DatabaseStorage();
