import {
  clients,
  cases,
  timeEntries,
  invoices,
  userProfiles,
  type Client,
  type InsertClient,
  type Case,
  type InsertCase,
  type TimeEntry,
  type InsertTimeEntry,
  type Invoice,
  type InsertInvoice,
  type UserProfile,
  type InsertUserProfile,
  type CaseWithClient,
  type InvoiceWithClient,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  // User Profiles
  getUserProfile(userId: string): Promise<UserProfile | undefined>;
  createUserProfile(profile: InsertUserProfile): Promise<UserProfile>;
  updateUserProfile(userId: string, data: Partial<InsertUserProfile>): Promise<UserProfile | undefined>;

  // Clients
  getClients(): Promise<Client[]>;
  getClient(id: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: string, data: Partial<InsertClient>): Promise<Client | undefined>;
  deleteClient(id: string): Promise<boolean>;

  // Cases
  getCases(): Promise<CaseWithClient[]>;
  getCase(id: string): Promise<CaseWithClient | undefined>;
  createCase(caseData: InsertCase): Promise<Case>;
  updateCase(id: string, data: Partial<InsertCase>): Promise<Case | undefined>;
  deleteCase(id: string): Promise<boolean>;

  // Time Entries
  getTimeEntries(userId?: string): Promise<TimeEntry[]>;
  getTimeEntry(id: string): Promise<TimeEntry | undefined>;
  createTimeEntry(entry: InsertTimeEntry): Promise<TimeEntry>;
  updateTimeEntry(id: string, data: Partial<InsertTimeEntry>): Promise<TimeEntry | undefined>;
  deleteTimeEntry(id: string): Promise<boolean>;

  // Invoices
  getInvoices(): Promise<InvoiceWithClient[]>;
  getInvoice(id: string): Promise<InvoiceWithClient | undefined>;
  createInvoice(invoice: InsertInvoice): Promise<Invoice>;
  updateInvoice(id: string, data: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  deleteInvoice(id: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // User Profiles
  async getUserProfile(userId: string): Promise<UserProfile | undefined> {
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId));
    return profile;
  }

  async createUserProfile(profile: InsertUserProfile): Promise<UserProfile> {
    const [created] = await db.insert(userProfiles).values(profile).returning();
    return created;
  }

  async updateUserProfile(
    userId: string,
    data: Partial<InsertUserProfile>
  ): Promise<UserProfile | undefined> {
    const [updated] = await db
      .update(userProfiles)
      .set(data)
      .where(eq(userProfiles.userId, userId))
      .returning();
    return updated;
  }

  // Clients
  async getClients(): Promise<Client[]> {
    return await db.select().from(clients).orderBy(desc(clients.createdAt));
  }

  async getClient(id: string): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client;
  }

  async createClient(client: InsertClient): Promise<Client> {
    const [created] = await db.insert(clients).values(client).returning();
    return created;
  }

  async updateClient(
    id: string,
    data: Partial<InsertClient>
  ): Promise<Client | undefined> {
    const [updated] = await db
      .update(clients)
      .set(data)
      .where(eq(clients.id, id))
      .returning();
    return updated;
  }

  async deleteClient(id: string): Promise<boolean> {
    const result = await db.delete(clients).where(eq(clients.id, id));
    return true;
  }

  // Cases
  async getCases(): Promise<CaseWithClient[]> {
    const allCases = await db
      .select()
      .from(cases)
      .orderBy(desc(cases.createdAt));

    const casesWithClients: CaseWithClient[] = [];
    for (const c of allCases) {
      const [client] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, c.clientId));
      casesWithClients.push({ ...c, client: client! });
    }
    return casesWithClients;
  }

  async getCase(id: string): Promise<CaseWithClient | undefined> {
    const [caseItem] = await db.select().from(cases).where(eq(cases.id, id));
    if (!caseItem) return undefined;

    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, caseItem.clientId));
    return { ...caseItem, client: client! };
  }

  async createCase(caseData: InsertCase): Promise<Case> {
    const [created] = await db.insert(cases).values(caseData).returning();
    return created;
  }

  async updateCase(
    id: string,
    data: Partial<InsertCase>
  ): Promise<Case | undefined> {
    const [updated] = await db
      .update(cases)
      .set(data)
      .where(eq(cases.id, id))
      .returning();
    return updated;
  }

  async deleteCase(id: string): Promise<boolean> {
    await db.delete(cases).where(eq(cases.id, id));
    return true;
  }

  // Time Entries
  async getTimeEntries(userId?: string): Promise<TimeEntry[]> {
    if (userId) {
      return await db
        .select()
        .from(timeEntries)
        .where(eq(timeEntries.userId, userId))
        .orderBy(desc(timeEntries.date));
    }
    return await db
      .select()
      .from(timeEntries)
      .orderBy(desc(timeEntries.date));
  }

  async getTimeEntry(id: string): Promise<TimeEntry | undefined> {
    const [entry] = await db
      .select()
      .from(timeEntries)
      .where(eq(timeEntries.id, id));
    return entry;
  }

  async createTimeEntry(entry: InsertTimeEntry): Promise<TimeEntry> {
    const [created] = await db.insert(timeEntries).values(entry).returning();
    return created;
  }

  async updateTimeEntry(
    id: string,
    data: Partial<InsertTimeEntry>
  ): Promise<TimeEntry | undefined> {
    const [updated] = await db
      .update(timeEntries)
      .set(data)
      .where(eq(timeEntries.id, id))
      .returning();
    return updated;
  }

  async deleteTimeEntry(id: string): Promise<boolean> {
    await db.delete(timeEntries).where(eq(timeEntries.id, id));
    return true;
  }

  // Invoices
  async getInvoices(): Promise<InvoiceWithClient[]> {
    const allInvoices = await db
      .select()
      .from(invoices)
      .orderBy(desc(invoices.createdAt));

    const invoicesWithClients: InvoiceWithClient[] = [];
    for (const inv of allInvoices) {
      const [client] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, inv.clientId));
      invoicesWithClients.push({ ...inv, client: client! });
    }
    return invoicesWithClients;
  }

  async getInvoice(id: string): Promise<InvoiceWithClient | undefined> {
    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, id));
    if (!invoice) return undefined;

    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, invoice.clientId));
    return { ...invoice, client: client! };
  }

  async createInvoice(invoice: InsertInvoice): Promise<Invoice> {
    const [created] = await db.insert(invoices).values(invoice).returning();
    return created;
  }

  async updateInvoice(
    id: string,
    data: Partial<InsertInvoice>
  ): Promise<Invoice | undefined> {
    const [updated] = await db
      .update(invoices)
      .set(data)
      .where(eq(invoices.id, id))
      .returning();
    return updated;
  }

  async deleteInvoice(id: string): Promise<boolean> {
    await db.delete(invoices).where(eq(invoices.id, id));
    return true;
  }
}

export const storage = new DatabaseStorage();
