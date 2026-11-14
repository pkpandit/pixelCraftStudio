import dotenv from "dotenv";
import bcrypt from "bcrypt";
import { AdminRole, Admin } from "@prisma/client";
import { prisma } from "../config/prisma";

dotenv.config();

export interface SeedSuperAdminOptions {
  name?: string;
  email?: string;
  password?: string;
  exitOnComplete?: boolean;
  silent?: boolean;
}

/**
 * Super Admin Seeder Script
 * Creates or synchronizes the single bootstrap Super Administrator using environment variables:
 * - SUPER_ADMIN_NAME
 * - SUPER_ADMIN_EMAIL
 * - SUPER_ADMIN_PASSWORD
 * 
 * Strict Single Bootstrap Guarantee:
 * The seed script will create only one bootstrap Super Admin in the system.
 * Subsequent runs will idempotently synchronize credentials if the email matches,
 * or safely skip creation if a Super Admin is already established.
 */
export async function seedSuperAdmin(options?: SeedSuperAdminOptions): Promise<Admin> {
  const name = options?.name || process.env.SUPER_ADMIN_NAME || "Studio Superadmin";
  const email = (options?.email || process.env.SUPER_ADMIN_EMAIL || "admin@pixelcraftstudio.com").toLowerCase().trim();
  const password = options?.password || process.env.SUPER_ADMIN_PASSWORD || "AdminPassword123!";
  const exitOnComplete = options?.exitOnComplete ?? (require.main === module);
  const silent = options?.silent ?? false;

  const log = (msg: string) => {
    if (!silent) console.log(msg);
  };

  log(`\n🌱 [Seed Admin] Initializing Super Admin provisioning for: ${email}...`);

  try {
    // 1. Check if a Super Admin already exists in the database
    const existingSuperAdmin = await prisma.admin.findFirst({
      where: { role: AdminRole.SUPER_ADMIN },
    });

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    if (existingSuperAdmin) {
      if (existingSuperAdmin.email.toLowerCase() === email) {
        log(`ℹ️ Bootstrap Super Admin "${email}" already exists. Ensuring credentials and active status...`);
        const updated = await prisma.admin.update({
          where: { id: existingSuperAdmin.id },
          data: {
            name,
            role: AdminRole.SUPER_ADMIN,
            isActive: true,
            passwordHash,
          },
        });

        await prisma.activityLog.create({
          data: {
            adminId: updated.id,
            action: "SYSTEM_SEED_UPDATE",
            entityType: "Admin",
            entityId: updated.id,
            description: `Super Admin account "${email}" refreshed via seeder script`,
          },
        });

        log(`✅ Super Admin "${updated.email}" synchronized successfully.`);
        if (exitOnComplete) process.exit(0);
        return updated;
      } else {
        log(`ℹ️ Bootstrap Super Admin already exists with email: "${existingSuperAdmin.email}".`);
        log(`   Skipping creation: Seed script enforces only one bootstrap Super Admin.`);
        if (exitOnComplete) process.exit(0);
        return existingSuperAdmin;
      }
    }

    // 2. No Super Admin exists yet: create the single bootstrap Super Admin
    const created = await prisma.admin.create({
      data: {
        name,
        email,
        passwordHash,
        role: AdminRole.SUPER_ADMIN,
        isActive: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        adminId: created.id,
        action: "SYSTEM_SEED_CREATE",
        entityType: "Admin",
        entityId: created.id,
        description: `Bootstrap Super Admin "${email}" created via seeder script`,
      },
    });

    log(`✅ Bootstrap Super Admin created successfully:`);
    log(`   Email: ${created.email}`);
    log(`   Role:  ${created.role}`);
    log(`\n🎉 Super Admin provisioning complete.\n`);

    if (exitOnComplete) process.exit(0);
    return created;
  } catch (error) {
    if (!silent) console.error("❌ Failed to seed Super Admin:", error);
    if (exitOnComplete) process.exit(1);
    throw error;
  }
}

// Auto-run if executed directly via CLI
if (require.main === module) {
  seedSuperAdmin().finally(async () => {
    await prisma.$disconnect();
  });
}
