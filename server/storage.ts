import {
  users, type User, type InsertUser,
  healthMetrics, type HealthMetrics, type InsertHealthMetrics,
  emotionalCheckIns, type EmotionalCheckIn, type InsertEmotionalCheckIn,
  aiChats, type AiChat, type InsertAiChat,
  transplantSteps, type TransplantStep, type InsertTransplantStep,
  userTransplantProgress, type UserTransplantProgress, type InsertUserTransplantProgress,
  journalEntries, type JournalEntry, type InsertJournalEntry,
  medicalDocuments, type MedicalDocument, type InsertMedicalDocument,
  educationResources, type EducationResource, type InsertEducationResource,
  healthAlerts, type HealthAlert, type InsertHealthAlert,
  medicationReminders, type MedicationReminder, type InsertMedicationReminder,
  medicalAppointments, type MedicalAppointment, type InsertMedicalAppointment,
  openLoops, type OpenLoop, type CreateOpenLoop, type UpdateOpenLoop
} from "@shared/schema";

import session from "express-session";
import { db } from "./db";
import { eq, and, desc, between } from "drizzle-orm";
import connectPg from "connect-pg-simple";

// Define types for Replit Auth
export type UpsertReplitUser = {
  replitUserId: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
};

export interface IStorage {
  // User methods (existing auth)
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined>;
  
  // Replit Auth methods
  upsertReplitUser(userData: UpsertReplitUser): Promise<User>;
  getUserByReplitId(replitUserId: string): Promise<User | undefined>;

  // Health metrics methods
  getHealthMetrics(userId: number, limit?: number): Promise<HealthMetrics[]>;
  getHealthMetricsByDate(userId: number, startDate: Date, endDate: Date): Promise<HealthMetrics[]>;
  createHealthMetrics(metrics: InsertHealthMetrics): Promise<HealthMetrics>;
  getHealthMetricsForUser(userId: number, limit?: number): Promise<HealthMetrics[]>;
  saveHealthMetrics(metrics: InsertHealthMetrics): Promise<HealthMetrics>;

  // Emotional check-in methods
  getEmotionalCheckIns(userId: number, limit?: number): Promise<EmotionalCheckIn[]>;
  createEmotionalCheckIn(checkIn: InsertEmotionalCheckIn): Promise<EmotionalCheckIn>;

  // AI chat methods
  getAiChats(userId: number, limit?: number): Promise<AiChat[]>;
  createAiChat(chat: InsertAiChat): Promise<AiChat>;

  // Transplant roadmap methods
  getTransplantSteps(): Promise<TransplantStep[]>;
  createTransplantStep(step: InsertTransplantStep): Promise<TransplantStep>;
  getUserTransplantProgress(userId: number): Promise<UserTransplantProgress[]>;
  updateUserTransplantProgress(id: number, progress: Partial<InsertUserTransplantProgress>): Promise<UserTransplantProgress | undefined>;
  createUserTransplantProgress(progress: InsertUserTransplantProgress): Promise<UserTransplantProgress>;
  
  // Journal entries methods
  getJournalEntries(userId: number, limit?: number): Promise<JournalEntry[]>;
  createJournalEntry(entry: InsertJournalEntry): Promise<JournalEntry>;
  updateJournalEntry(id: number, entry: Partial<InsertJournalEntry>): Promise<JournalEntry | undefined>;
  
  // Medical documents methods
  getMedicalDocuments(userId: number, documentType?: string): Promise<MedicalDocument[]>;
  createMedicalDocument(document: InsertMedicalDocument): Promise<MedicalDocument>;
  updateMedicalDocument(id: number, document: Partial<InsertMedicalDocument>): Promise<MedicalDocument | undefined>;
  
  // Education resources methods
  getEducationResources(category?: string): Promise<EducationResource[]>;
  createEducationResource(resource: InsertEducationResource): Promise<EducationResource>;
  
  // Health alerts methods
  getHealthAlerts(userId: number): Promise<HealthAlert[]>;
  getHealthAlert(id: number): Promise<HealthAlert | undefined>;
  createHealthAlert(alert: InsertHealthAlert): Promise<HealthAlert>;
  acknowledgeHealthAlert(id: number): Promise<HealthAlert | undefined>;
  
  // Medication reminders methods
  getMedicationReminders(userId: number): Promise<MedicationReminder[]>;
  getMedicationReminder(id: number): Promise<MedicationReminder | undefined>;
  createMedicationReminder(reminder: InsertMedicationReminder): Promise<MedicationReminder>;
  updateMedicationReminder(id: number, reminder: Partial<InsertMedicationReminder>): Promise<MedicationReminder | undefined>;
  deleteMedicationReminder(id: number): Promise<boolean>;
  
  // Medical appointments methods
  getMedicalAppointments(userId: number): Promise<MedicalAppointment[]>;
  getMedicalAppointment(id: number): Promise<MedicalAppointment | undefined>;
  createMedicalAppointment(appointment: InsertMedicalAppointment): Promise<MedicalAppointment>;
  updateMedicalAppointment(id: number, appointment: Partial<InsertMedicalAppointment>): Promise<MedicalAppointment | undefined>;
  deleteMedicalAppointment(id: number): Promise<boolean>;

  // Open loops. Every method is scoped to the owner in the query itself.
  getOpenLoops(userId: number): Promise<OpenLoop[]>;
  createOpenLoop(userId: number, loop: CreateOpenLoop): Promise<OpenLoop>;
  updateOpenLoop(userId: number, id: number, patch: UpdateOpenLoop): Promise<OpenLoop | undefined>;
  deleteOpenLoop(userId: number, id: number): Promise<boolean>;
  
  // Session storage
  sessionStore: session.Store;
}

class DatabaseStorage implements IStorage {
  // Session store for express-session
  public sessionStore: session.Store;

  constructor() {
    // Initialize session store with PostgreSQL
    const PostgresSessionStore = connectPg(session);
    this.sessionStore = new PostgresSessionStore({ 
      conObject: { connectionString: process.env.DATABASE_URL },
      createTableIfMissing: true 
    });
  }

  // Seed required data. Called from server/index.ts after runMigrations()
  // so the tables exist before we query them.
  async initializeDatabase() {
    try {
      // Check if transplant steps already exist
      const existingSteps = await db.select().from(transplantSteps);
      
      // Only initialize if no steps exist
      if (existingSteps.length === 0) {
        console.log('[database] Initializing database with transplant steps');
        await this.initializeTransplantSteps();
      }
    } catch (error) {
      console.error('Error initializing database:', error);
    }
  }

  // Initialize transplant steps
  private async initializeTransplantSteps() {
    const steps = [
      { title: "Initial Evaluation", description: "Complete medical history, physical examination, and lab tests.", orderIndex: 1 },
      { title: "Transplant Center Selection", description: "Research and choose transplant centers to apply to.", orderIndex: 2 },
      { title: "Waitlist Placement", description: "Get placed on the national transplant waiting list.", orderIndex: 3 },
      { title: "Living Donor Evaluation", description: "Identify and evaluate potential living donors.", orderIndex: 4 },
      { title: "Pre-Transplant Preparation", description: "Complete final tests and preparations before surgery.", orderIndex: 5 },
      { title: "Transplant Surgery", description: "Undergo kidney transplant surgery.", orderIndex: 6 },
      { title: "Post-Transplant Care", description: "Follow post-surgery care plan and medication regimen.", orderIndex: 7 },
      { title: "Long-term Follow-up", description: "Regular check-ups and ongoing care to maintain kidney health.", orderIndex: 8 },
    ];

    for (const step of steps) {
      await db.insert(transplantSteps).values(step);
    }
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: number, userUpdate: Partial<InsertUser>): Promise<User | undefined> {
    // First, get the existing user to preserve gender if not specified
    const existingUser = await this.getUser(id);
    if (!existingUser) {
      console.error(`Cannot update non-existent user with id ${id}`);
      return undefined;
    }
    
    // Special handling for gender to make sure it's never lost
    if (userUpdate.gender === null || userUpdate.gender === undefined || userUpdate.gender === '') {
      // Preserve the existing gender value
      userUpdate.gender = existingUser.gender;
      
      // Log for debugging
      console.log(`Preserved gender "${existingUser.gender}" for user ${id} during update`);
    }
    
    // Log the gender state for debugging
    console.log("Database update - Gender state:", {
      userId: id,
      originalGender: existingUser.gender,
      updatedGender: userUpdate.gender
    });
    
    // Proceed with the update
    const [updatedUser] = await db
      .update(users)
      .set(userUpdate)
      .where(eq(users.id, id))
      .returning();
    
    // Additional verification of the result
    if (updatedUser) {
      console.log(`User ${id} updated successfully. Gender: ${updatedUser.gender}`);
    }
    
    return updatedUser;
  }

  // Health metrics methods
  async getHealthMetrics(userId: number, limit?: number): Promise<HealthMetrics[]> {
    const baseQuery = db.select()
      .from(healthMetrics)
      .where(eq(healthMetrics.userId, userId))
      .orderBy(desc(healthMetrics.date));

    return limit ? await baseQuery.limit(limit) : await baseQuery;
  }

  async getHealthMetricsByDate(userId: number, startDate: Date, endDate: Date): Promise<HealthMetrics[]> {
    return await db.select()
      .from(healthMetrics)
      .where(
        and(
          eq(healthMetrics.userId, userId),
          between(healthMetrics.date, startDate, endDate)
        )
      )
      .orderBy(desc(healthMetrics.date));
  }

  async createHealthMetrics(metrics: InsertHealthMetrics): Promise<HealthMetrics> {
    const [result] = await db.insert(healthMetrics).values(metrics).returning();
    return result;
  }

  async getHealthMetricsForUser(userId: number, limit?: number): Promise<HealthMetrics[]> {
    return this.getHealthMetrics(userId, limit);
  }

  async saveHealthMetrics(metrics: InsertHealthMetrics): Promise<HealthMetrics> {
    return this.createHealthMetrics(metrics);
  }

  // Emotional check-in methods
  async getEmotionalCheckIns(userId: number, limit?: number): Promise<EmotionalCheckIn[]> {
    const baseQuery = db.select()
      .from(emotionalCheckIns)
      .where(eq(emotionalCheckIns.userId, userId))
      .orderBy(desc(emotionalCheckIns.date));

    return limit ? await baseQuery.limit(limit) : await baseQuery;
  }

  async createEmotionalCheckIn(checkIn: InsertEmotionalCheckIn): Promise<EmotionalCheckIn> {
    const [result] = await db.insert(emotionalCheckIns).values(checkIn).returning();
    return result;
  }

  // AI chat methods
  async getAiChats(userId: number, limit?: number): Promise<AiChat[]> {
    const baseQuery = db.select()
      .from(aiChats)
      .where(eq(aiChats.userId, userId))
      .orderBy(desc(aiChats.timestamp));

    return limit ? await baseQuery.limit(limit) : await baseQuery;
  }

  async createAiChat(chat: InsertAiChat): Promise<AiChat> {
    const [result] = await db.insert(aiChats).values(chat).returning();
    return result;
  }

  // Transplant roadmap methods
  async getTransplantSteps(): Promise<TransplantStep[]> {
    return await db.select().from(transplantSteps).orderBy(transplantSteps.orderIndex);
  }

  async createTransplantStep(step: InsertTransplantStep): Promise<TransplantStep> {
    const [result] = await db.insert(transplantSteps).values(step).returning();
    return result;
  }

  async getUserTransplantProgress(userId: number): Promise<UserTransplantProgress[]> {
    return await db.select()
      .from(userTransplantProgress)
      .where(eq(userTransplantProgress.userId, userId));
  }

  async updateUserTransplantProgress(id: number, progressUpdate: Partial<InsertUserTransplantProgress>): Promise<UserTransplantProgress | undefined> {
    const [result] = await db
      .update(userTransplantProgress)
      .set(progressUpdate)
      .where(eq(userTransplantProgress.id, id))
      .returning();
    return result;
  }

  async createUserTransplantProgress(progress: InsertUserTransplantProgress): Promise<UserTransplantProgress> {
    const [result] = await db.insert(userTransplantProgress).values(progress).returning();
    return result;
  }

  // Journal entries methods
  async getJournalEntries(userId: number, limit?: number): Promise<JournalEntry[]> {
    const baseQuery = db.select()
      .from(journalEntries)
      .where(eq(journalEntries.userId, userId))
      .orderBy(desc(journalEntries.date));

    return limit ? await baseQuery.limit(limit) : await baseQuery;
  }

  async createJournalEntry(entry: InsertJournalEntry): Promise<JournalEntry> {
    const [result] = await db.insert(journalEntries).values(entry).returning();
    return result;
  }

  async updateJournalEntry(id: number, entryUpdate: Partial<InsertJournalEntry>): Promise<JournalEntry | undefined> {
    const [result] = await db
      .update(journalEntries)
      .set(entryUpdate)
      .where(eq(journalEntries.id, id))
      .returning();
    return result;
  }

  // Medical documents methods
  async getMedicalDocuments(userId: number, documentType?: string): Promise<MedicalDocument[]> {
    const condition = documentType
      ? and(eq(medicalDocuments.userId, userId), eq(medicalDocuments.documentType, documentType))
      : eq(medicalDocuments.userId, userId);

    return await db.select()
      .from(medicalDocuments)
      .where(condition)
      .orderBy(desc(medicalDocuments.uploadDate));
  }

  async createMedicalDocument(document: InsertMedicalDocument): Promise<MedicalDocument> {
    const [result] = await db.insert(medicalDocuments).values(document).returning();
    return result;
  }

  async updateMedicalDocument(id: number, documentUpdate: Partial<InsertMedicalDocument>): Promise<MedicalDocument | undefined> {
    const [result] = await db
      .update(medicalDocuments)
      .set(documentUpdate)
      .where(eq(medicalDocuments.id, id))
      .returning();
    return result;
  }

  // Education resources methods
  async getEducationResources(category?: string): Promise<EducationResource[]> {
    const query = category
      ? db.select().from(educationResources).where(eq(educationResources.category, category))
      : db.select().from(educationResources);

    return await query.orderBy(educationResources.sortOrder);
  }

  async createEducationResource(resource: InsertEducationResource): Promise<EducationResource> {
    const [result] = await db.insert(educationResources).values(resource).returning();
    return result;
  }
  
  // Health alert methods
  async getHealthAlerts(userId: number): Promise<HealthAlert[]> {
    return await db.select()
      .from(healthAlerts)
      .where(eq(healthAlerts.userId, userId))
      .orderBy(desc(healthAlerts.timestamp));
  }
  
  async getHealthAlert(id: number): Promise<HealthAlert | undefined> {
    const [alert] = await db.select()
      .from(healthAlerts)
      .where(eq(healthAlerts.id, id));
    return alert;
  }
  
  async createHealthAlert(alert: InsertHealthAlert): Promise<HealthAlert> {
    const [result] = await db.insert(healthAlerts).values({
      ...alert,
      isAcknowledged: alert.isAcknowledged !== undefined ? alert.isAcknowledged : false,
      timestamp: alert.timestamp || new Date()
    }).returning();
    
    console.log(`Created health alert with ID ${result.id} for user ${alert.userId}`);
    return result;
  }
  
  async acknowledgeHealthAlert(id: number): Promise<HealthAlert | undefined> {
    const [result] = await db
      .update(healthAlerts)
      .set({
        isAcknowledged: true,
        acknowledgedAt: new Date()
      })
      .where(eq(healthAlerts.id, id))
      .returning();
    
    console.log(`Acknowledged health alert with ID ${id}`);
    return result;
  }

  // Medication reminders methods
  async getMedicationReminders(userId: number): Promise<MedicationReminder[]> {
    return await db.select()
      .from(medicationReminders)
      .where(eq(medicationReminders.userId, userId))
      .orderBy(medicationReminders.medicationName);
  }

  async getMedicationReminder(id: number): Promise<MedicationReminder | undefined> {
    const [reminder] = await db.select()
      .from(medicationReminders)
      .where(eq(medicationReminders.id, id));
    return reminder;
  }

  async createMedicationReminder(reminder: InsertMedicationReminder): Promise<MedicationReminder> {
    const [result] = await db.insert(medicationReminders).values({
      ...reminder,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    
    console.log(`Created medication reminder with ID ${result.id} for user ${reminder.userId}`);
    return result;
  }

  async updateMedicationReminder(id: number, reminder: Partial<InsertMedicationReminder>): Promise<MedicationReminder | undefined> {
    const [result] = await db
      .update(medicationReminders)
      .set({
        ...reminder,
        updatedAt: new Date()
      })
      .where(eq(medicationReminders.id, id))
      .returning();
    
    console.log(`Updated medication reminder with ID ${id}`);
    return result;
  }

  async deleteMedicationReminder(id: number): Promise<boolean> {
    const result = await db
      .delete(medicationReminders)
      .where(eq(medicationReminders.id, id));
    
    console.log(`Deleted medication reminder with ID ${id}`);
    return (result.rowCount ?? 0) > 0;
  }

  // Medical appointments methods
  async getMedicalAppointments(userId: number): Promise<MedicalAppointment[]> {
    return await db.select()
      .from(medicalAppointments)
      .where(eq(medicalAppointments.userId, userId))
      .orderBy(medicalAppointments.appointmentDate);
  }

  async getMedicalAppointment(id: number): Promise<MedicalAppointment | undefined> {
    const [appointment] = await db.select()
      .from(medicalAppointments)
      .where(eq(medicalAppointments.id, id));
    return appointment;
  }

  async createMedicalAppointment(appointment: InsertMedicalAppointment): Promise<MedicalAppointment> {
    const [result] = await db.insert(medicalAppointments).values({
      ...appointment,
      createdAt: new Date(),
      updatedAt: new Date()
    }).returning();
    
    console.log(`Created medical appointment with ID ${result.id} for user ${appointment.userId}`);
    return result;
  }

  async updateMedicalAppointment(id: number, appointment: Partial<InsertMedicalAppointment>): Promise<MedicalAppointment | undefined> {
    const [result] = await db
      .update(medicalAppointments)
      .set({
        ...appointment,
        updatedAt: new Date()
      })
      .where(eq(medicalAppointments.id, id))
      .returning();
    
    console.log(`Updated medical appointment with ID ${id}`);
    return result;
  }

  async deleteMedicalAppointment(id: number): Promise<boolean> {
    const result = await db
      .delete(medicalAppointments)
      .where(eq(medicalAppointments.id, id));
    
    console.log(`Deleted medical appointment with ID ${id}`);
    return (result.rowCount ?? 0) > 0;
  }

  // Replit Auth methods
  async upsertReplitUser(userData: UpsertReplitUser): Promise<User> {
    const existingUser = await this.getUserByReplitId(userData.replitUserId);

    if (existingUser) {
      const [user] = await db
        .update(users)
        .set({
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          authProvider: "replit",
        })
        .where(eq(users.replitUserId, userData.replitUserId))
        .returning();
      return user;
    }

    const [user] = await db
      .insert(users)
      .values({
        replitUserId: userData.replitUserId,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        profileImageUrl: userData.profileImageUrl,
        authProvider: "replit",
      })
      .returning();
    return user;
  }

  async getUserByReplitId(replitUserId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.replitUserId, replitUserId));
    return user;
  }

  // Open loops
  async getOpenLoops(userId: number): Promise<OpenLoop[]> {
    return await db.select()
      .from(openLoops)
      .where(eq(openLoops.userId, userId))
      .orderBy(desc(openLoops.updatedAt));
  }

  async createOpenLoop(userId: number, loop: CreateOpenLoop): Promise<OpenLoop> {
    const now = new Date();
    const closed = loop.status === "resolved" || loop.status === "dropped";
    const [result] = await db.insert(openLoops).values({
      ...loop,
      userId,
      createdAt: now,
      updatedAt: now,
      resolvedAt: closed ? now : null,
    }).returning();
    return result;
  }

  async updateOpenLoop(userId: number, id: number, patch: UpdateOpenLoop): Promise<OpenLoop | undefined> {
    const changes: Record<string, unknown> = { ...patch, updatedAt: new Date() };
    if (patch.status) {
      const closed = patch.status === "resolved" || patch.status === "dropped";
      changes.resolvedAt = closed ? new Date() : null;
    }
    const [result] = await db.update(openLoops)
      .set(changes)
      .where(and(eq(openLoops.id, id), eq(openLoops.userId, userId)))
      .returning();
    return result;
  }

  async deleteOpenLoop(userId: number, id: number): Promise<boolean> {
    const result = await db.delete(openLoops)
      .where(and(eq(openLoops.id, id), eq(openLoops.userId, userId)));
    return (result.rowCount ?? 0) > 0;
  }
}

// Use the database storage implementation instead of in-memory storage
export const storage = new DatabaseStorage();

// Update a health log entry by ID (used by routes.ts for partial updates)
export async function updateHealthMetrics(logId: number, data: Partial<InsertHealthMetrics>) {
  return db.update(healthMetrics)
    .set(data)
    .where(eq(healthMetrics.id, logId));
}