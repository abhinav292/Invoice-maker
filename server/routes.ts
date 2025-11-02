import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, isAdmin } from "./replitAuth";
import {
  insertTemplateSchema,
  insertTaxConfigSchema,
  insertInvoiceSchema,
  insertLineItemSchema,
  insertLocalUserSchema,
  type InsertTemplate,
  type InsertTaxConfig,
  type InsertInvoice,
  type InsertLineItem,
  type InsertLocalUser,
} from "@shared/schema";
import { fromZodError } from "zod-validation-error";
import bcrypt from "bcryptjs";

export async function registerRoutes(app: Express): Promise<Server> {
  await setupAuth(app);

  // Auth routes
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Template routes (admin only)
  app.get("/api/templates", isAuthenticated, async (req, res) => {
    try {
      const templates = await storage.getTemplates();
      res.json(templates);
    } catch (error) {
      console.error("Error fetching templates:", error);
      res.status(500).json({ message: "Failed to fetch templates" });
    }
  });

  app.post("/api/templates", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const userId = (req.user as any).claims.sub;
      const validationResult = insertTemplateSchema.omit({ createdBy: true }).safeParse(req.body);
      
      if (!validationResult.success) {
        const validationError = fromZodError(validationResult.error);
        return res.status(400).json({ message: validationError.message });
      }

      const templateData: InsertTemplate = {
        ...validationResult.data,
        createdBy: userId,
      };
      const template = await storage.createTemplate(templateData);
      res.json(template);
    } catch (error) {
      console.error("Error creating template:", error);
      res.status(500).json({ message: "Failed to create template" });
    }
  });

  app.delete("/api/templates/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      await storage.deleteTemplate(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting template:", error);
      res.status(500).json({ message: "Failed to delete template" });
    }
  });

  app.put("/api/templates/:id/set-default", isAuthenticated, isAdmin, async (req, res) => {
    try {
      await storage.setDefaultTemplate(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error setting default template:", error);
      res.status(500).json({ message: "Failed to set default template" });
    }
  });

  // Tax config routes (admin only)
  app.get("/api/tax-configs", isAuthenticated, async (req, res) => {
    try {
      const configs = await storage.getTaxConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching tax configs:", error);
      res.status(500).json({ message: "Failed to fetch tax configs" });
    }
  });

  app.post("/api/tax-configs", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const validationResult = insertTaxConfigSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        const validationError = fromZodError(validationResult.error);
        return res.status(400).json({ message: validationError.message });
      }

      const config = await storage.createTaxConfig(validationResult.data);
      res.json(config);
    } catch (error) {
      console.error("Error creating tax config:", error);
      res.status(500).json({ message: "Failed to create tax config" });
    }
  });

  app.put("/api/tax-configs/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const validationResult = insertTaxConfigSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        const validationError = fromZodError(validationResult.error);
        return res.status(400).json({ message: validationError.message });
      }

      const config = await storage.updateTaxConfig(req.params.id, validationResult.data);
      res.json(config);
    } catch (error) {
      console.error("Error updating tax config:", error);
      res.status(500).json({ message: "Failed to update tax config" });
    }
  });

  app.patch("/api/tax-configs/:id/toggle", isAuthenticated, isAdmin, async (req, res) => {
    try {
      await storage.toggleTaxConfig(req.params.id, req.body.isEnabled);
      res.json({ success: true });
    } catch (error) {
      console.error("Error toggling tax config:", error);
      res.status(500).json({ message: "Failed to toggle tax config" });
    }
  });

  app.delete("/api/tax-configs/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      await storage.deleteTaxConfig(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting tax config:", error);
      res.status(500).json({ message: "Failed to delete tax config" });
    }
  });

  // Invoice routes
  app.get("/api/invoices", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const isAdminUser = user?.role === "admin";
      
      const invoices = await storage.getInvoices(userId, isAdminUser);
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching invoices:", error);
      res.status(500).json({ message: "Failed to fetch invoices" });
    }
  });

  app.get("/api/invoices/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const isAdminUser = user?.role === "admin";
      
      const invoice = await storage.getInvoice(req.params.id, userId, isAdminUser);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }
      res.json(invoice);
    } catch (error) {
      console.error("Error fetching invoice:", error);
      res.status(500).json({ message: "Failed to fetch invoice" });
    }
  });

  app.post("/api/invoices", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { lineItems, ...invoiceData } = req.body;
      
      const invoiceValidation = insertInvoiceSchema.omit({ createdBy: true, invoiceNumber: true }).safeParse(invoiceData);
      if (!invoiceValidation.success) {
        const validationError = fromZodError(invoiceValidation.error);
        return res.status(400).json({ message: validationError.message });
      }

      if (lineItems && Array.isArray(lineItems)) {
        for (const item of lineItems) {
          const itemValidation = insertLineItemSchema.omit({ invoiceId: true }).safeParse(item);
          if (!itemValidation.success) {
            const validationError = fromZodError(itemValidation.error);
            return res.status(400).json({ message: `Line item validation: ${validationError.message}` });
          }
        }
      }

      const insertInvoice: InsertInvoice = {
        ...invoiceValidation.data,
        invoiceDate: typeof invoiceValidation.data.invoiceDate === "string" 
          ? new Date(invoiceValidation.data.invoiceDate) 
          : invoiceValidation.data.invoiceDate,
        dueDate: invoiceValidation.data.dueDate 
          ? (typeof invoiceValidation.data.dueDate === "string" 
              ? new Date(invoiceValidation.data.dueDate) 
              : invoiceValidation.data.dueDate)
          : undefined,
        createdBy: userId,
      } as InsertInvoice;

      const invoice = await storage.createInvoice(insertInvoice, lineItems || []);
      res.json(invoice);
    } catch (error) {
      console.error("Error creating invoice:", error);
      res.status(500).json({ message: "Failed to create invoice" });
    }
  });

  app.put("/api/invoices/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const isAdminUser = user?.role === "admin";
      
      const existingInvoice = await storage.getInvoice(req.params.id, userId, isAdminUser);
      if (!existingInvoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      const { lineItems, ...invoiceData } = req.body;
      
      const invoiceValidation = insertInvoiceSchema.omit({ createdBy: true, invoiceNumber: true }).safeParse(invoiceData);
      if (!invoiceValidation.success) {
        const validationError = fromZodError(invoiceValidation.error);
        return res.status(400).json({ message: validationError.message });
      }

      if (lineItems && Array.isArray(lineItems)) {
        for (const item of lineItems) {
          const itemValidation = insertLineItemSchema.omit({ invoiceId: true }).safeParse(item);
          if (!itemValidation.success) {
            const validationError = fromZodError(itemValidation.error);
            return res.status(400).json({ message: `Line item validation: ${validationError.message}` });
          }
        }
      }

      const insertInvoice: InsertInvoice = {
        ...invoiceValidation.data,
        invoiceDate: typeof invoiceValidation.data.invoiceDate === "string" 
          ? new Date(invoiceValidation.data.invoiceDate) 
          : invoiceValidation.data.invoiceDate,
        dueDate: invoiceValidation.data.dueDate 
          ? (typeof invoiceValidation.data.dueDate === "string" 
              ? new Date(invoiceValidation.data.dueDate) 
              : invoiceValidation.data.dueDate)
          : undefined,
        createdBy: existingInvoice.createdBy,
      } as InsertInvoice;

      const invoice = await storage.updateInvoice(req.params.id, insertInvoice, lineItems || []);
      res.json(invoice);
    } catch (error) {
      console.error("Error updating invoice:", error);
      res.status(500).json({ message: "Failed to update invoice" });
    }
  });

  app.delete("/api/invoices/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const isAdminUser = user?.role === "admin";
      
      const invoice = await storage.getInvoice(req.params.id, userId, isAdminUser);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      await storage.deleteInvoice(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting invoice:", error);
      res.status(500).json({ message: "Failed to delete invoice" });
    }
  });

  // Bulk operations
  app.post("/api/invoices/:id/duplicate", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const isAdminUser = user?.role === "admin";
      
      const existingInvoice = await storage.getInvoice(req.params.id, userId, isAdminUser);
      if (!existingInvoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      // Create a copy with a new invoice number and today's date
      const newInvoice: InsertInvoice = {
        customerName: existingInvoice.customerName,
        customerEmail: existingInvoice.customerEmail,
        customerAddress: existingInvoice.customerAddress,
        customerPhone: existingInvoice.customerPhone,
        invoiceDate: new Date(),
        dueDate: existingInvoice.dueDate ? new Date(new Date().getTime() + (new Date(existingInvoice.dueDate).getTime() - new Date(existingInvoice.invoiceDate).getTime())) : null,
        calculationMode: existingInvoice.calculationMode,
        subtotal: existingInvoice.subtotal,
        taxAmount: existingInvoice.taxAmount,
        total: existingInvoice.total,
        templateId: existingInvoice.templateId,
        taxBreakdown: existingInvoice.taxBreakdown as Record<string, number>,
        notes: existingInvoice.notes,
        status: "draft" as const,
        createdBy: userId,
      };

      const newLineItems = existingInvoice.lineItems.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        amount: item.amount,
        order: item.order,
      }));

      const duplicatedInvoice = await storage.createInvoice(newInvoice, newLineItems);
      res.json(duplicatedInvoice);
    } catch (error) {
      console.error("Error duplicating invoice:", error);
      res.status(500).json({ message: "Failed to duplicate invoice" });
    }
  });

  app.post("/api/invoices/bulk-delete", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const isAdminUser = user?.role === "admin";
      const { invoiceIds } = req.body;

      if (!Array.isArray(invoiceIds) || invoiceIds.length === 0) {
        return res.status(400).json({ message: "Invalid invoice IDs" });
      }

      // Verify all invoices exist and user has access
      for (const id of invoiceIds) {
        const invoice = await storage.getInvoice(id, userId, isAdminUser);
        if (!invoice) {
          return res.status(404).json({ message: `Invoice ${id} not found` });
        }
      }

      // Delete all invoices
      for (const id of invoiceIds) {
        await storage.deleteInvoice(id);
      }

      res.json({ success: true, deletedCount: invoiceIds.length });
    } catch (error) {
      console.error("Error bulk deleting invoices:", error);
      res.status(500).json({ message: "Failed to bulk delete invoices" });
    }
  });

  // Admin Panel Routes
  app.post("/api/admin/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      if (username === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD) {
        req.session.adminAuth = { isAdmin: true, username };
        res.json({ success: true, message: "Admin logged in successfully" });
      } else {
        res.status(401).json({ message: "Invalid credentials" });
      }
    } catch (error) {
      console.error("Error during admin login:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.post("/api/admin/logout", (req, res) => {
    req.session.adminAuth = undefined;
    res.json({ success: true });
  });

  app.get("/api/admin/check", (req, res) => {
    const isAdmin = req.session?.adminAuth?.isAdmin === true;
    res.json({ isAdmin });
  });

  // Admin middleware
  const requireAdmin = (req: any, res: any, next: any) => {
    if (req.session?.adminAuth?.isAdmin) {
      next();
    } else {
      res.status(403).json({ message: "Admin access required" });
    }
  };

  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      // Don't send password hashes to client
      const sanitizedUsers = users.map(({ password, ...user }) => user);
      res.json(sanitizedUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.post("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const validationResult = insertLocalUserSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        const validationError = fromZodError(validationResult.error);
        return res.status(400).json({ message: validationError.message });
      }

      const data = validationResult.data;

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(data.email);
      if (existingUser) {
        return res.status(400).json({ message: "User with this email already exists" });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(data.password, 10);

      // Create user
      const user = await storage.createLocalUser({
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        password: hashedPassword,
        isLocalAccount: true,
        role: data.role,
        accountValidFrom: data.accountValidFrom ? new Date(data.accountValidFrom) : null,
        accountValidUntil: data.accountValidUntil ? new Date(data.accountValidUntil) : null,
        isActive: true,
      });

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  app.put("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { email, firstName, lastName, role, accountValidFrom, accountValidUntil, isActive, password } = req.body;

      const updateData: any = {
        email,
        firstName,
        lastName,
        role,
        isActive,
        accountValidFrom: accountValidFrom ? new Date(accountValidFrom) : null,
        accountValidUntil: accountValidUntil ? new Date(accountValidUntil) : null,
      };

      // Only update password if provided
      if (password) {
        updateData.password = await bcrypt.hash(password, 10);
      }

      const user = await storage.updateUser(id, updateData);
      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteUser(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
