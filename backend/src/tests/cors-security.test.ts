import http from "http";
import assert from "assert";
import { OrderStatus } from "@prisma/client";
import app from "../app";
import { prisma } from "../config/prisma";
import { corsOptions } from "../config/cors";

async function runCorsSecurityTests(): Promise<void> {
  console.log("===============================================================================");
  console.log("🛡️  PixelCraftStudio CORS & Order Authorization Preflight Tests");
  console.log("===============================================================================\n");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to obtain server port");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const testOrderNumber = `PCS-CORS-${Date.now()}`;
  const testCustomerEmail = "cors-customer@pixelcraft.test";

  try {
    // -------------------------------------------------------------------------
    // Setup: Create test customer and test order
    // -------------------------------------------------------------------------
    const customer = await prisma.customer.create({
      data: {
        name: "CORS Test Buyer",
        email: testCustomerEmail,
      },
    });

    const order = await prisma.order.create({
      data: {
        orderNumber: testOrderNumber,
        customerId: customer.id,
        totalAmount: 49.0,
        currency: "USD",
        status: OrderStatus.PAID,
      },
    });

    // =========================================================================
    // Test 1: Allowed Headers Configuration Inspection
    // =========================================================================
    console.log("▶ [Test 1] Inspecting CORS allowedHeaders specification...");
    const headersList = Array.isArray(corsOptions.allowedHeaders)
      ? corsOptions.allowedHeaders
      : [];

    assert.ok(
      headersList.includes("Content-Type"),
      "allowedHeaders must include Content-Type"
    );
    assert.ok(
      headersList.includes("Authorization"),
      "allowedHeaders must include Authorization"
    );
    assert.ok(
      headersList.includes("X-Requested-With"),
      "allowedHeaders must include X-Requested-With"
    );
    assert.ok(
      headersList.includes("x-order-token"),
      "allowedHeaders must include x-order-token"
    );
    assert.ok(
      headersList.includes("x-download-token"),
      "allowedHeaders must include x-download-token"
    );
    assert.ok(
      !headersList.includes("stripe-signature"),
      "allowedHeaders must NOT include stripe-signature (webhooks are server-to-server)"
    );
    assert.ok(
      !headersList.includes("x-order-email"),
      "allowedHeaders must NOT include x-order-email (email alone must never authorize access)"
    );
    assert.strictEqual(
      corsOptions.credentials,
      true,
      "credentials must be true for HTTP-only cookie support"
    );

    console.log("  ✅ PASS: Allowed headers strictly configured with no stripe-signature or x-order-email.\n");

    // =========================================================================
    // Test 2: CORS Preflight for Order Tracking (/api/orders/track/:orderNumber)
    // =========================================================================
    console.log("▶ [Test 2] Testing CORS preflight for order tracking endpoint...");

    const trackPreflightRes = await fetch(`${baseUrl}/api/orders/track/${testOrderNumber}`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:3000",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "content-type, authorization, x-order-token",
      },
    });

    assert.strictEqual(
      trackPreflightRes.status,
      204,
      `Expected preflight status 204, got ${trackPreflightRes.status}`
    );
    assert.strictEqual(
      trackPreflightRes.headers.get("access-control-allow-origin"),
      "http://localhost:3000",
      "Preflight must allow origin http://localhost:3000"
    );
    assert.strictEqual(
      trackPreflightRes.headers.get("access-control-allow-credentials"),
      "true",
      "Preflight must include access-control-allow-credentials: true"
    );

    const trackAllowedHeaders = trackPreflightRes.headers.get("access-control-allow-headers") || "";
    assert.ok(
      trackAllowedHeaders.toLowerCase().includes("x-order-token"),
      `Preflight must allow x-order-token header, got: ${trackAllowedHeaders}`
    );
    assert.ok(
      trackAllowedHeaders.toLowerCase().includes("content-type"),
      "Preflight must allow content-type header"
    );

    console.log("  ✅ PASS: Preflight for order tracking succeeds with x-order-token allowed.\n");

    // =========================================================================
    // Test 3: CORS Preflight for Digital Download Endpoint (/api/orders/download)
    // =========================================================================
    console.log("▶ [Test 3] Testing CORS preflight for digital download endpoint...");

    const downloadPreflightRes = await fetch(`${baseUrl}/api/orders/download`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:3000",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "content-type, x-download-token",
      },
    });

    assert.strictEqual(
      downloadPreflightRes.status,
      204,
      `Expected preflight status 204, got ${downloadPreflightRes.status}`
    );
    assert.strictEqual(
      downloadPreflightRes.headers.get("access-control-allow-origin"),
      "http://localhost:3000",
      "Download preflight must allow origin http://localhost:3000"
    );
    assert.strictEqual(
      downloadPreflightRes.headers.get("access-control-allow-credentials"),
      "true",
      "Download preflight must allow credentials"
    );

    const downloadAllowedHeaders = downloadPreflightRes.headers.get("access-control-allow-headers") || "";
    assert.ok(
      downloadAllowedHeaders.toLowerCase().includes("x-download-token"),
      `Download preflight must allow x-download-token header, got: ${downloadAllowedHeaders}`
    );

    console.log("  ✅ PASS: Preflight for digital download succeeds with x-download-token allowed.\n");

    // =========================================================================
    // Test 4: Unauthorized Origin Preflight Rejection
    // =========================================================================
    console.log("▶ [Test 4] Testing CORS preflight rejection for untrusted origin...");

    const untrustedRes = await fetch(`${baseUrl}/api/orders/track/${testOrderNumber}`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://malicious-site.example.com",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "content-type, x-order-token",
      },
    });

    const untrustedAllowOrigin = untrustedRes.headers.get("access-control-allow-origin");
    assert.notStrictEqual(
      untrustedAllowOrigin,
      "https://malicious-site.example.com",
      "CORS must not allow unauthorized origin"
    );

    console.log("  ✅ PASS: Untrusted origin blocked by CORS.\n");

    // =========================================================================
    // Test 5: Email Alone Never Authorizes Order Access
    // =========================================================================
    console.log("▶ [Test 5] Verifying that email alone CANNOT access order tracking...");

    // Attempt 1: Without token or email
    const noTokenRes = await fetch(`${baseUrl}/api/orders/track/${testOrderNumber}`, {
      headers: {
        Origin: "http://localhost:3000",
      },
    });
    assert.strictEqual(
      noTokenRes.status,
      401,
      `Expected 401 Unauthorized when tracking without token, got ${noTokenRes.status}`
    );

    // Attempt 2: Passing email alone (via header or query param)
    const emailHeaderRes = await fetch(`${baseUrl}/api/orders/track/${testOrderNumber}?email=${encodeURIComponent(testCustomerEmail)}`, {
      headers: {
        Origin: "http://localhost:3000",
        "x-order-email": testCustomerEmail,
      },
    });
    assert.strictEqual(
      emailHeaderRes.status,
      401,
      `Expected 401 Unauthorized: Email alone must NEVER authorize order access, got ${emailHeaderRes.status}`
    );

    console.log("  ✅ PASS: Order tracking denied when using email alone without signed token.\n");

    // =========================================================================
    // Test 6: Verification Endpoint Issues Short-Lived Signed Token
    // =========================================================================
    console.log("▶ [Test 6] Verifying email via lookup endpoint to obtain signed orderAccessToken...");

    const lookupRes = await fetch(`${baseUrl}/api/orders/track/lookup`, {
      method: "POST",
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        orderNumber: testOrderNumber,
        email: testCustomerEmail,
      }),
    });

    assert.strictEqual(lookupRes.status, 200, `Expected 200 OK from lookup, got ${lookupRes.status}`);
    const lookupJson = await lookupRes.json();
    assert.ok(lookupJson.data?.orderAccessToken, "Lookup must issue a short-lived signed orderAccessToken");
    const token = lookupJson.data.orderAccessToken;

    // Use signed token via x-order-token header to track order
    const trackWithTokenRes = await fetch(`${baseUrl}/api/orders/track/${testOrderNumber}`, {
      headers: {
        Origin: "http://localhost:3000",
        "x-order-token": token,
      },
    });

    assert.strictEqual(
      trackWithTokenRes.status,
      200,
      `Expected 200 OK when tracking with signed x-order-token, got ${trackWithTokenRes.status}`
    );
    const trackJson = await trackWithTokenRes.json();
    assert.strictEqual(trackJson.data.orderNumber, testOrderNumber);

    console.log("  ✅ PASS: Order tracking succeeds with short-lived signed order-access token.\n");

    console.log("===============================================================================");
    console.log("🎉 ALL CORS & ORDER AUTHORIZATION TESTS PASSED SUCCESSFULLY (6/6)");
    console.log("===============================================================================");
  } finally {
    // Clean up test order and customer
    await prisma.order.deleteMany({
      where: { orderNumber: testOrderNumber },
    });
    await prisma.customer.deleteMany({
      where: { email: testCustomerEmail },
    });

    server.close();
    await prisma.$disconnect();
  }
}

runCorsSecurityTests().catch((err) => {
  console.error("❌ CORS Test run failed:", err);
  process.exit(1);
});
