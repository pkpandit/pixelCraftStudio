import http from "http";
import assert from "assert";
import { AdminRole } from "@prisma/client";
import app from "../app";
import { prisma } from "../config/prisma";
import { seedSuperAdmin } from "../seeds/seedAdmin";
import { signAccessToken } from "../utils/jwt";
import { hashPassword } from "../utils/password";

interface ApiResponse<T = any> {
  success: boolean;
  statusCode?: number;
  message?: string;
  data?: T;
}

async function request(
  server: http.Server,
  path: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: any;
  } = {}
): Promise<{ status: number; body: ApiResponse }> {
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Server address not available");
  }

  const port = address.port;
  const url = `http://127.0.0.1:${port}${path}`;

  const fetchHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    method: options.method || "GET",
    headers: fetchHeaders,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let body: ApiResponse;
  try {
    body = JSON.parse(text);
  } catch {
    body = { success: false, message: text };
  }

  return {
    status: response.status,
    body,
  };
}

async function runAdminSecurityTests(): Promise<void> {
  console.log("===============================================================================");
  console.log("🔒 PixelCraftStudio Admin Lifecycle & Authorization Security Tests");
  console.log("===============================================================================\n");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  const testRegularAdminEmail = "test-regular-admin@pixelcraft.test";
  const testNewStaffEmail = "test-newstaff@pixelcraft.test";
  const testRogueAdminEmail = "test-rogue@pixelcraft.test";

  try {
    // -------------------------------------------------------------------------
    // Setup / Clean previous test fixtures
    // -------------------------------------------------------------------------
    await prisma.admin.deleteMany({
      where: {
        email: {
          in: [testRegularAdminEmail, testNewStaffEmail, testRogueAdminEmail],
        },
      },
    });

    // =========================================================================
    // Test 1: Seed script creates only one bootstrap Super Admin
    // =========================================================================
    console.log("▶ [Test 1] Seed script creates only one bootstrap Super Admin...");
    
    // Run seed for bootstrap Super Admin
    const initialSuperAdmin = await seedSuperAdmin({
      exitOnComplete: false,
      silent: true,
    });
    assert.ok(initialSuperAdmin, "Bootstrap Super Admin should exist");
    assert.strictEqual(initialSuperAdmin.role, AdminRole.SUPER_ADMIN);

    const superAdminCountBefore = await prisma.admin.count({
      where: { role: AdminRole.SUPER_ADMIN },
    });

    // Attempt second seed run with a different email
    const secondSeedAttempt = await seedSuperAdmin({
      name: "Rogue Second Superadmin",
      email: testRogueAdminEmail,
      exitOnComplete: false,
      silent: true,
    });

    const superAdminCountAfter = await prisma.admin.count({
      where: { role: AdminRole.SUPER_ADMIN },
    });

    assert.strictEqual(
      superAdminCountAfter,
      superAdminCountBefore,
      "Super admin count must not increase when seed script runs again"
    );

    const rogueRecord = await prisma.admin.findUnique({
      where: { email: testRogueAdminEmail },
    });
    assert.strictEqual(
      rogueRecord,
      null,
      "Second bootstrap Super Admin must NOT be created"
    );

    assert.strictEqual(
      secondSeedAttempt.id,
      initialSuperAdmin.id,
      "Seed script must return existing bootstrap Super Admin without duplicating"
    );

    console.log("  ✅ PASS: Seed script creates only one bootstrap Super Admin.\n");

    // =========================================================================
    // Test 2: Unauthenticated register request returns 401/403/404
    // =========================================================================
    console.log("▶ [Test 2] Unauthenticated register request returns 404 (does not reveal endpoint)...");

    const registerRes = await request(server, "/api/auth/register", {
      method: "POST",
      body: {
        name: "Attacker",
        email: "attacker@pixelcraft.test",
        password: "Password123!",
      },
    });

    assert.strictEqual(
      registerRes.status,
      404,
      `Expected status 404 for disabled /register endpoint, got ${registerRes.status}`
    );
    assert.ok(
      registerRes.body.message?.includes("Route not found"),
      "Response must indicate route not found without exposing registration existence"
    );

    console.log("  ✅ PASS: Unauthenticated register request returns 404.\n");

    // =========================================================================
    // Create standard test ADMIN for authorization tests
    // =========================================================================
    const passwordHash = await hashPassword("AdminPassword123!");
    const regularAdmin = await prisma.admin.create({
      data: {
        name: "Regular Staff Admin",
        email: testRegularAdminEmail,
        passwordHash,
        role: AdminRole.ADMIN,
        isActive: true,
      },
    });

    const adminToken = signAccessToken({
      id: regularAdmin.id,
      email: regularAdmin.email,
      role: regularAdmin.role,
    });

    // =========================================================================
    // Test 3: ADMIN token cannot create a SUPER_ADMIN
    // =========================================================================
    console.log("▶ [Test 3] ADMIN token cannot create a SUPER_ADMIN (Forbidden 403)...");

    const nonSuperAdminAttempt = await request(server, "/api/admin/admins", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
      body: {
        name: "Privilege Escalation Attempt",
        email: "escalation@pixelcraft.test",
        password: "Password123!",
        role: "SUPER_ADMIN",
      },
    });

    assert.strictEqual(
      nonSuperAdminAttempt.status,
      403,
      `Expected status 403 Forbidden for non-super-admin, got ${nonSuperAdminAttempt.status}`
    );

    const escalationRecord = await prisma.admin.findUnique({
      where: { email: "escalation@pixelcraft.test" },
    });
    assert.strictEqual(
      escalationRecord,
      null,
      "Escalated admin account must NOT be created in database"
    );

    console.log("  ✅ PASS: ADMIN token cannot create a SUPER_ADMIN (blocked with 403).\n");

    // =========================================================================
    // Test 4: SUPER_ADMIN token can create an ADMIN
    // =========================================================================
    console.log("▶ [Test 4] SUPER_ADMIN token can create an ADMIN (201 Created)...");

    const superAdminToken = signAccessToken({
      id: initialSuperAdmin.id,
      email: initialSuperAdmin.email,
      role: initialSuperAdmin.role,
    });

    const createAdminRes = await request(server, "/api/admin/admins", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: {
        name: "New Studio Staff",
        email: testNewStaffEmail,
        password: "Password123!",
        role: "ADMIN",
      },
    });

    assert.strictEqual(
      createAdminRes.status,
      201,
      `Expected status 201 Created, got ${createAdminRes.status}: ${JSON.stringify(createAdminRes.body)}`
    );

    assert.strictEqual(
      createAdminRes.body.data.role,
      "ADMIN",
      "Created admin must have role ADMIN"
    );
    assert.strictEqual(
      createAdminRes.body.data.email,
      testNewStaffEmail,
      "Created admin must match provided email"
    );
    assert.strictEqual(
      createAdminRes.body.data.passwordHash,
      undefined,
      "passwordHash must NEVER be exposed in response"
    );

    // Verify database record
    const createdInDb = await prisma.admin.findUnique({
      where: { email: testNewStaffEmail },
    });
    assert.ok(createdInDb, "Admin must be created in PostgreSQL");
    assert.strictEqual(createdInDb.role, AdminRole.ADMIN);

    // Verify activity log
    const log = await prisma.activityLog.findFirst({
      where: {
        entityId: createdInDb.id,
        action: "ADMIN_CREATE",
      },
    });
    assert.ok(log, "ADMIN_CREATE activity log must be recorded");

    console.log("  ✅ PASS: SUPER_ADMIN token can create an ADMIN.\n");

    console.log("===============================================================================");
    console.log("🎉 ALL ADMIN SECURITY TESTS PASSED SUCCESSFULLY (4/4)");
    console.log("===============================================================================");
  } finally {
    // Clean test fixtures
    await prisma.activityLog.deleteMany({
      where: {
        description: { contains: "pixelcraft.test" },
      },
    });
    await prisma.admin.deleteMany({
      where: {
        email: {
          in: [testRegularAdminEmail, testNewStaffEmail, testRogueAdminEmail],
        },
      },
    });

    server.close();
    await prisma.$disconnect();
  }
}

runAdminSecurityTests().catch((error) => {
  console.error("❌ Test run failed with error:", error);
  process.exit(1);
});

