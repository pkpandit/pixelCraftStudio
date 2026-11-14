import http from "http";
import assert from "assert";
import app from "../app";
import { prisma } from "../config/prisma";
import { verifyOrderAccessToken } from "../utils/jwt";

async function runRazorpayCheckoutTests(): Promise<void> {
  console.log("===============================================================================");
  console.log("🇮🇳 PixelCraftStudio Razorpay UPI QR Checkout Tests (Step 2)");
  console.log("===============================================================================\n");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to obtain test server port");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const testEmail = `upi-buyer-${Date.now()}@pixelcraft.test`;

  let createdProductId: string | null = null;
  let createdOrderNumber: string | null = null;

  try {
    // -------------------------------------------------------------------------
    // Setup test fixtures
    // -------------------------------------------------------------------------
    const category =
      (await prisma.category.findFirst()) ||
      (await prisma.category.create({
        data: {
          name: "UPI Test Category",
          slug: `upi-cat-${Date.now()}`,
        },
      }));

    const product = await prisma.product.create({
      data: {
        title: "UPI Test Next.js Theme",
        slug: `upi-theme-${Date.now()}`,
        description: "High performance digital theme for UPI checkout tests",
        price: 50.0, // $50 USD
        currency: "USD",
        productType: "NEXTJS_TEMPLATE",
        thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71",
        categoryId: category.id,
        downloadUrl: "https://storage.pixelcraftstudio.test/packages/upi-theme.zip",
        isActive: true,
      },
    });
    createdProductId = product.id;

    // -------------------------------------------------------------------------
    // Test 1: Validation - Rejects malformed payload
    // -------------------------------------------------------------------------
    console.log("▶ [Test 1] Zod validation rejects invalid customer email and empty items...");
    const badRes = await fetch(`${baseUrl}/api/checkout/razorpay/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer: { name: "A", email: "not-an-email" },
        items: [],
      }),
    });
    assert.strictEqual(
      badRes.status,
      400,
      `Expected HTTP 400 for malformed payload, got ${badRes.status}`
    );
    console.log("  ✅ PASS: Invalid email and empty cart rejected with HTTP 400.\n");

    // -------------------------------------------------------------------------
    // Test 2: Server-Side Price Verification & UPI Order Creation
    // -------------------------------------------------------------------------
    console.log("▶ [Test 2] POST /api/checkout/razorpay/create generates pending order & UPI data...");
    const createRes = await fetch(`${baseUrl}/api/checkout/razorpay/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer: {
          name: "Aarav Sharma",
          email: testEmail,
          phone: "+91 9876543210",
        },
        items: [
          {
            productId: product.id,
            quantity: 2,
            // Client attempts to pass a fake price of ₹1 - MUST BE IGNORED by backend
            price: 1,
          },
        ],
      }),
    });

    assert.strictEqual(
      createRes.status,
      200,
      `Expected HTTP 200, got ${createRes.status}`
    );

    const json = await createRes.json();
    assert.strictEqual(json.success, true, "Expected success: true");
    const data = json.data;
    assert.ok(data, "Expected response data");
    createdOrderNumber = data.orderNumber;

    console.log(`  Order Number: ${data.orderNumber}`);
    console.log(`  Razorpay Order ID: ${data.razorpayOrderId}`);
    console.log(`  Calculated INR Amount: ₹${data.amount} ${data.currency}`);

    // Verify amount: $50 * 2 = $100 -> ₹8,500 (ignoring client fake price)
    assert.strictEqual(
      data.amount,
      8500,
      `Expected INR 8500 (from DB $50 * 2 * 85), got ${data.amount}`
    );
    assert.strictEqual(data.currency, "INR", "Expected currency to be INR");

    // Verify QR Code Data URL is generated
    assert.ok(
      data.qrCodeUrl && data.qrCodeUrl.startsWith("data:image/png;base64,"),
      "Expected valid base64 PNG QR code data URL"
    );
    console.log("  ✅ PASS: High-resolution QR code data URL generated.");

    // Verify UPI Intent Deep Link
    assert.ok(
      data.upiDeepLink && data.upiDeepLink.startsWith("upi://pay?"),
      "Expected valid upi://pay intent URI"
    );
    assert.ok(
      data.upiDeepLink.includes("am=8500.00"),
      "Expected UPI deep link to contain formatted INR amount"
    );
    assert.ok(
      data.upiDeepLink.includes(encodeURIComponent(data.orderNumber)),
      "Expected UPI deep link to contain order reference"
    );
    console.log("  ✅ PASS: Standard NPCI UPI intent deep link generated.");

    // Verify Order Access Token
    assert.ok(data.orderAccessToken, "Expected orderAccessToken in response");
    const verifiedToken = verifyOrderAccessToken(data.orderAccessToken);
    assert.ok(verifiedToken, "Order access token must be cryptographically verifiable");
    assert.strictEqual(verifiedToken.email, testEmail, "Token must be bound to customer email");
    console.log("  ✅ PASS: Signed short-lived order access token issued for tracking.\n");

    // -------------------------------------------------------------------------
    // Test 3: Database Verification (Order in PostgreSQL)
    // -------------------------------------------------------------------------
    console.log("▶ [Test 3] Verifying database records in PostgreSQL...");
    const dbOrder = await prisma.order.findUnique({
      where: { orderNumber: data.orderNumber },
      include: { customer: true, items: true },
    });

    assert.ok(dbOrder, "Order must exist in database");
    assert.strictEqual(dbOrder.status, "PENDING", "Order status must strictly be PENDING");
    assert.strictEqual(dbOrder.paymentProvider, "razorpay", "Payment provider must be razorpay");
    assert.strictEqual(Number(dbOrder.totalAmount), 8500, "DB totalAmount must be 8500 INR");
    assert.strictEqual(dbOrder.currency, "INR", "DB currency must be INR");
    assert.strictEqual(dbOrder.customer.email, testEmail, "Customer email must match");
    assert.strictEqual(dbOrder.customer.phone, "+91 9876543210", "Customer phone must match");
    assert.strictEqual(dbOrder.items.length, 1, "Must have 1 order item line");
    assert.strictEqual(dbOrder.items[0].quantity, 2, "Quantity must be 2");
    assert.strictEqual(Number(dbOrder.items[0].unitPrice), 4250, "Unit price must be ₹4250");
    assert.strictEqual(Number(dbOrder.items[0].totalPrice), 8500, "Line total must be ₹8500");
    assert.strictEqual(dbOrder.paidAt, null, "paidAt must be null for pending order");

    console.log("  ✅ PASS: Order recorded in PostgreSQL with status PENDING and exact INR pricing.\n");

    // -------------------------------------------------------------------------
    // Test 4: Activity Log Verification
    // -------------------------------------------------------------------------
    console.log("▶ [Test 4] Verifying activity log audit trail...");
    const log = await prisma.activityLog.findFirst({
      where: {
        entityId: dbOrder.id,
        action: "RAZORPAY_CHECKOUT_ORDER_CREATED",
      },
    });

    assert.ok(log, "Expected RAZORPAY_CHECKOUT_ORDER_CREATED activity log to be created");
    assert.strictEqual(log.entityType, "Order");
    console.log("  ✅ PASS: Audit trail logged in activity_logs.\n");

    console.log("===============================================================================");
    console.log("🎉 ALL RAZORPAY UPI CHECKOUT (STEP 2) TESTS PASSED (4/4)");
    console.log("===============================================================================\n");
  } finally {
    server.close();
    // Cleanup fixtures
    if (createdOrderNumber) {
      await prisma.orderItem.deleteMany({
        where: { order: { orderNumber: createdOrderNumber } },
      });
      await prisma.activityLog.deleteMany({
        where: { description: { contains: createdOrderNumber } },
      });
      await prisma.order.deleteMany({
        where: { orderNumber: createdOrderNumber },
      });
    }
    if (testEmail) {
      await prisma.customer.deleteMany({
        where: { email: testEmail },
      });
    }
    if (createdProductId) {
      await prisma.product.deleteMany({
        where: { id: createdProductId },
      });
    }
  }
}

runRazorpayCheckoutTests().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});

