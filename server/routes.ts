import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import {
  insertClientSchema,
  insertCaseSchema,
  insertTimeEntrySchema,
  insertInvoiceSchema,
} from "@shared/schema";
import { z } from "zod";

// Extend Express Request to include user with claims
interface AuthenticatedRequest extends Request {
  user?: {
    claims?: {
      sub: string;
    };
  };
}

// Middleware to get or create user profile
const ensureUserProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    let profile = await storage.getUserProfile(userId);
    if (!profile) {
      profile = await storage.createUserProfile({
        userId,
        role: "attorney",
        hourlyRate: "150.00",
      });
    }
    (req as any).userProfile = profile;
    next();
  } catch (error) {
    console.error("Error ensuring user profile:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Role-based authorization middleware
const requireRole = (...allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const profile = (req as any).userProfile;
    if (!profile || !allowedRoles.includes(profile.role)) {
      return res.status(403).json({ message: "Forbidden: Insufficient permissions" });
    }
    next();
  };
};

// Partial update schemas for PATCH operations
const partialClientSchema = insertClientSchema.partial();
const partialCaseSchema = insertCaseSchema.partial();
const partialTimeEntrySchema = insertTimeEntrySchema.partial();
const partialInvoiceSchema = insertInvoiceSchema.partial();

// Profile update schema with strict validation
const profileUpdateSchema = z.object({
  hourlyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid hourly rate format").optional(),
  role: z.enum(["admin", "attorney", "paralegal"]).optional(),
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup authentication
  await setupAuth(app);
  registerAuthRoutes(app);

  // User Profile endpoint
  app.get("/api/profile", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    res.json((req as any).userProfile);
  });

  app.patch("/api/profile", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const profile = (req as any).userProfile;
      
      // Validate with Zod schema
      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid profile data", errors: parsed.error.errors });
      }
      
      // Only admins can change roles
      if (parsed.data.role && profile.role !== "admin") {
        return res.status(403).json({ message: "Only admins can change roles" });
      }

      const allowedUpdates: { hourlyRate?: string; role?: string } = {};
      if (parsed.data.hourlyRate) allowedUpdates.hourlyRate = parsed.data.hourlyRate;
      if (parsed.data.role && profile.role === "admin") allowedUpdates.role = parsed.data.role;

      const updated = await storage.updateUserProfile(userId!, allowedUpdates);
      res.json(updated);
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // Clients - all authenticated users can view, only admin can delete
  app.get("/api/clients", isAuthenticated, ensureUserProfile, async (req, res) => {
    try {
      const clients = await storage.getClients();
      res.json(clients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ message: "Failed to fetch clients" });
    }
  });

  app.get("/api/clients/:id", isAuthenticated, ensureUserProfile, async (req, res) => {
    try {
      const client = await storage.getClient(req.params.id);
      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      console.error("Error fetching client:", error);
      res.status(500).json({ message: "Failed to fetch client" });
    }
  });

  app.post("/api/clients", isAuthenticated, ensureUserProfile, async (req, res) => {
    try {
      const parsed = insertClientSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid client data", errors: parsed.error.errors });
      }
      const client = await storage.createClient(parsed.data);
      res.status(201).json(client);
    } catch (error) {
      console.error("Error creating client:", error);
      res.status(500).json({ message: "Failed to create client" });
    }
  });

  app.patch("/api/clients/:id", isAuthenticated, ensureUserProfile, async (req, res) => {
    try {
      const parsed = partialClientSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid client data", errors: parsed.error.errors });
      }
      const client = await storage.updateClient(req.params.id, parsed.data);
      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      console.error("Error updating client:", error);
      res.status(500).json({ message: "Failed to update client" });
    }
  });

  app.delete("/api/clients/:id", isAuthenticated, ensureUserProfile, requireRole("admin"), async (req, res) => {
    try {
      await storage.deleteClient(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting client:", error);
      res.status(500).json({ message: "Failed to delete client" });
    }
  });

  // Cases - attorneys can only see their own assigned cases unless admin
  app.get("/api/cases", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const profile = (req as any).userProfile;
      const userId = req.user?.claims?.sub;
      const allCases = await storage.getCases();
      
      // Admin can see all cases, others see only their assigned cases or unassigned
      if (profile.role === "admin") {
        res.json(allCases);
      } else {
        const filteredCases = allCases.filter(
          (c) => !c.assignedUserId || c.assignedUserId === userId
        );
        res.json(filteredCases);
      }
    } catch (error) {
      console.error("Error fetching cases:", error);
      res.status(500).json({ message: "Failed to fetch cases" });
    }
  });

  app.get("/api/cases/:id", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const profile = (req as any).userProfile;
      const userId = req.user?.claims?.sub;
      const caseItem = await storage.getCase(req.params.id);
      
      if (!caseItem) {
        return res.status(404).json({ message: "Case not found" });
      }
      
      // Check access: admin or assigned user or unassigned
      if (profile.role !== "admin" && caseItem.assignedUserId && caseItem.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied to this case" });
      }
      
      res.json(caseItem);
    } catch (error) {
      console.error("Error fetching case:", error);
      res.status(500).json({ message: "Failed to fetch case" });
    }
  });

  app.post("/api/cases", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const profile = (req as any).userProfile;
      const userId = req.user?.claims?.sub;
      
      const parsed = insertCaseSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid case data", errors: parsed.error.errors });
      }
      
      // Non-admins can only create cases assigned to themselves or unassigned
      const caseData = { ...parsed.data };
      if (profile.role !== "admin") {
        if (caseData.assignedUserId && caseData.assignedUserId !== userId) {
          return res.status(403).json({ message: "You can only create cases assigned to yourself" });
        }
      }
      
      const caseItem = await storage.createCase(caseData);
      res.status(201).json(caseItem);
    } catch (error) {
      console.error("Error creating case:", error);
      res.status(500).json({ message: "Failed to create case" });
    }
  });

  app.patch("/api/cases/:id", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const profile = (req as any).userProfile;
      const userId = req.user?.claims?.sub;
      const existingCase = await storage.getCase(req.params.id);
      
      if (!existingCase) {
        return res.status(404).json({ message: "Case not found" });
      }
      
      // Check access
      if (profile.role !== "admin" && existingCase.assignedUserId && existingCase.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied to this case" });
      }
      
      const parsed = partialCaseSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid case data", errors: parsed.error.errors });
      }
      
      // Non-admins cannot reassign cases to others
      const updateData = { ...parsed.data };
      if (profile.role !== "admin") {
        if (updateData.assignedUserId && updateData.assignedUserId !== userId) {
          return res.status(403).json({ message: "You cannot assign cases to other users" });
        }
      }
      
      const caseItem = await storage.updateCase(req.params.id, updateData);
      res.json(caseItem);
    } catch (error) {
      console.error("Error updating case:", error);
      res.status(500).json({ message: "Failed to update case" });
    }
  });

  app.delete("/api/cases/:id", isAuthenticated, ensureUserProfile, requireRole("admin"), async (req, res) => {
    try {
      await storage.deleteCase(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting case:", error);
      res.status(500).json({ message: "Failed to delete case" });
    }
  });

  // Time Entries - users can only see/modify their own entries unless admin
  app.get("/api/time-entries", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const profile = (req as any).userProfile;
      const userId = req.user?.claims?.sub;
      
      if (profile.role === "admin") {
        const entries = await storage.getTimeEntries();
        res.json(entries);
      } else {
        const entries = await storage.getTimeEntries(userId);
        res.json(entries);
      }
    } catch (error) {
      console.error("Error fetching time entries:", error);
      res.status(500).json({ message: "Failed to fetch time entries" });
    }
  });

  app.get("/api/time-entries/:id", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const profile = (req as any).userProfile;
      const userId = req.user?.claims?.sub;
      const entry = await storage.getTimeEntry(req.params.id);
      
      if (!entry) {
        return res.status(404).json({ message: "Time entry not found" });
      }
      
      // Check ownership
      if (profile.role !== "admin" && entry.userId !== userId) {
        return res.status(403).json({ message: "Access denied to this time entry" });
      }
      
      res.json(entry);
    } catch (error) {
      console.error("Error fetching time entry:", error);
      res.status(500).json({ message: "Failed to fetch time entry" });
    }
  });

  app.post("/api/time-entries", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const profile = (req as any).userProfile;
      
      const data = {
        ...req.body,
        userId,
        hourlyRate: req.body.hourlyRate || profile.hourlyRate || "150.00",
        date: req.body.date ? new Date(req.body.date) : new Date(),
      };
      
      const parsed = insertTimeEntrySchema.safeParse(data);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid time entry data", errors: parsed.error.errors });
      }
      
      const entry = await storage.createTimeEntry(parsed.data);
      res.status(201).json(entry);
    } catch (error) {
      console.error("Error creating time entry:", error);
      res.status(500).json({ message: "Failed to create time entry" });
    }
  });

  app.patch("/api/time-entries/:id", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const profile = (req as any).userProfile;
      const userId = req.user?.claims?.sub;
      const existingEntry = await storage.getTimeEntry(req.params.id);
      
      if (!existingEntry) {
        return res.status(404).json({ message: "Time entry not found" });
      }
      
      // Check ownership
      if (profile.role !== "admin" && existingEntry.userId !== userId) {
        return res.status(403).json({ message: "Access denied to this time entry" });
      }
      
      const parsed = partialTimeEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid time entry data", errors: parsed.error.errors });
      }
      
      const entry = await storage.updateTimeEntry(req.params.id, parsed.data);
      res.json(entry);
    } catch (error) {
      console.error("Error updating time entry:", error);
      res.status(500).json({ message: "Failed to update time entry" });
    }
  });

  app.delete("/api/time-entries/:id", isAuthenticated, ensureUserProfile, async (req: AuthenticatedRequest, res) => {
    try {
      const profile = (req as any).userProfile;
      const userId = req.user?.claims?.sub;
      const existingEntry = await storage.getTimeEntry(req.params.id);
      
      if (!existingEntry) {
        return res.status(404).json({ message: "Time entry not found" });
      }
      
      // Check ownership
      if (profile.role !== "admin" && existingEntry.userId !== userId) {
        return res.status(403).json({ message: "Access denied to this time entry" });
      }
      
      await storage.deleteTimeEntry(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting time entry:", error);
      res.status(500).json({ message: "Failed to delete time entry" });
    }
  });

  // Invoices - only admin can create/update/delete invoices
  app.get("/api/invoices", isAuthenticated, ensureUserProfile, async (req, res) => {
    try {
      const invoices = await storage.getInvoices();
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching invoices:", error);
      res.status(500).json({ message: "Failed to fetch invoices" });
    }
  });

  app.get("/api/invoices/:id", isAuthenticated, ensureUserProfile, async (req, res) => {
    try {
      const invoice = await storage.getInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }
      res.json(invoice);
    } catch (error) {
      console.error("Error fetching invoice:", error);
      res.status(500).json({ message: "Failed to fetch invoice" });
    }
  });

  app.post("/api/invoices", isAuthenticated, ensureUserProfile, requireRole("admin"), async (req, res) => {
    try {
      const data = {
        ...req.body,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        paidDate: req.body.paidDate ? new Date(req.body.paidDate) : null,
      };
      const parsed = insertInvoiceSchema.safeParse(data);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid invoice data", errors: parsed.error.errors });
      }
      const invoice = await storage.createInvoice(parsed.data);
      res.status(201).json(invoice);
    } catch (error) {
      console.error("Error creating invoice:", error);
      res.status(500).json({ message: "Failed to create invoice" });
    }
  });

  app.patch("/api/invoices/:id", isAuthenticated, ensureUserProfile, requireRole("admin"), async (req, res) => {
    try {
      const parsed = partialInvoiceSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid invoice data", errors: parsed.error.errors });
      }
      
      const data = { ...parsed.data };
      if (data.status === "paid" && !data.paidDate) {
        data.paidDate = new Date();
      }
      
      const invoice = await storage.updateInvoice(req.params.id, data);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }
      res.json(invoice);
    } catch (error) {
      console.error("Error updating invoice:", error);
      res.status(500).json({ message: "Failed to update invoice" });
    }
  });

  app.delete("/api/invoices/:id", isAuthenticated, ensureUserProfile, requireRole("admin"), async (req, res) => {
    try {
      await storage.deleteInvoice(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting invoice:", error);
      res.status(500).json({ message: "Failed to delete invoice" });
    }
  });

  return httpServer;
}
