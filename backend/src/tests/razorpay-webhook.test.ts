import http from "http";
import assert from "assert";
import crypto from "crypto";
import app from "../app";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { signOrderAccessToken } from "../utils/jwt";

async function runRazorpayWebhookTests(): Promise<void> {
  console.log("===============================================================================");
  console.log("🇮🇳 PixelCraftStudio Razorpay Webhook & Payment Verification Tests (Step 4)");
  console.log("===============================================================================\n");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to obtain test server port");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const testEmail = `webhook-buyer-${Date.now()}@pixelcraft.test`;
  const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET || "placeholder_webhook_secret";

  let createdProductId: string | null = null;
  let testOrderNumber: string | null = null;
  let testRazorpayOrderId: string | null = null;
  let testFailedOrderNumber: string | null = null;
  let testFailedRzpOrderId: string | null = null;

  try {
    // -------------------------------------------------------------------------
    // Setup test fixtures (Product, Customer, Pending Orders)
    // -------------------------------------------------------------------------
    const category =
      (await prisma.category.findFirst()) ||
      (await prisma.category.create({
        data: {
          name: "Webhook Category",
          slug: `webhook-cat-${Date.now()}`,
        },
      }));

    const product = await prisma.product.create({
      data: {
        title: "Webhook Digital Template",
        slug: `webhook-template-${Date.now()}`,
        description: "Secure digital product for Razorpay webhook tests",
        price: 49.0,
        currency: "USD",
        productType: "NEXTJS_TEMPLATE",
        thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71",
        categoryId: category.id,
        downloadUrl: "https://storage.pixelcraftstudio.test/packages/webhook-item.zip",
        isActive: true,
      },
    });
    createdProductId = product.id;

    const customer = await prisma.customer.create({
      data: {
        name: "Devendra Verma",
        email: testEmail,
      },
    });

    testOrderNumber = `PCS-WH-${Date.now()}-1`;
    testRazorpayOrderId = `order_rzp_test_${Date.now()}`;

    const pendingOrder = await prisma.order.create({
      data: {
        orderNumber: testOrderNumber,
        customerId: customer.id,
        status: "PENDING",
        totalAmount: 4165, // ₹4,165 INR ($49 * 85)
        currency: "INR",
        paymentProvider: "razorpay",
        paymentReference: testRazorpayOrderId,
        razorpayOrderId: testRazorpayOrderId,
        items: {
          create: {
            productId: product.id,
            quantity: 1,
            unitPrice: 4165,
            totalPrice: 4165,
          },
        },
      },
    });

    const orderAccessToken = signOrderAccessToken({
      orderId: pendingOrder.id,
      orderNumber: pendingOrder.orderNumber,
      email: customer.email,
    });

    // Helper to compute HMAC-SHA256 signature
    function computeSignature(payload: string, secret = webhookSecret): string {
      return crypto.createHmac("sha256", secret).update(payload).digest("hex");
    }

    // -------------------------------------------------------------------------
    // Test 1: Reject request missing x-razorpay-signature header
    // -------------------------------------------------------------------------
    console.log("▶ [Test 1] Missing x-razorpay-signature header is rejected...");
    const missingSigRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "payment.captured" }),
    });
    assert.strictEqual(missingSigRes.status, 400, "Expected HTTP 400 for missing signature");
    const missingSigJson = await missingSigRes.json();
    assert.strictEqual(missingSigJson.message, "Missing x-razorpay-signature header");
    console.log("  ✅ PASS: Request without signature rejected with HTTP 400.\n");

    // -------------------------------------------------------------------------
    // Test 2: Reject invalid/tampered cryptographic signature
    // -------------------------------------------------------------------------
    console.log("▶ [Test 2] Invalid/tampered cryptographic signature is rejected...");
    const tamperedPayload = JSON.stringify({
      entity: "event",
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_tampered_123",
            order_id: testRazorpayOrderId,
            amount: 416500,
            status: "captured",
          },
        },
      },
    });

    const badSigRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "invalid_forged_signature_hex_0000000000000000",
      },
      body: tamperedPayload,
    });
    assert.strictEqual(badSigRes.status, 400, "Expected HTTP 400 for bad signature");
    const badSigJson = await badSigRes.json();
    assert.strictEqual(badSigJson.message, "Webhook signature verification failed");

    // Verify order remains strictly PENDING
    const orderAfterTamper = await prisma.order.findUnique({
      where: { orderNumber: testOrderNumber },
    });
    assert.strictEqual(orderAfterTamper?.status, "PENDING", "Order must remain PENDING on bad signature");

    // Verify security anomaly logged in activity_logs
    const securityLog = await prisma.activityLog.findFirst({
      where: { action: "RAZORPAY_WEBHOOK_SIGNATURE_FAILED" },
    });
    assert.ok(securityLog, "Security anomaly must be logged in activity_logs");
    console.log("  ✅ PASS: Tampered signature rejected and security log created.\n");

    // -------------------------------------------------------------------------
    // Test 3: Valid payment.captured event marks order as PAID & sets paidAt
    // -------------------------------------------------------------------------
    console.log("▶ [Test 3] Valid payment.captured webhook marks order as PAID...");
    const testPaymentId = `pay_rzp_test_${Date.now()}`;
    const testEventId = `evt_test_${Date.now()}`;

    const validCapturedPayload = JSON.stringify({
      entity: "event",
      account_id: "acc_test_merchant_1",
      event: "payment.captured",
      contains: ["payment"],
      payload: {
        payment: {
          entity: {
            id: testPaymentId,
            entity: "payment",
            amount: 416500,
            currency: "INR",
            status: "captured",
            order_id: testRazorpayOrderId,
            method: "upi",
            vpa: "customer@upi",
            description: `Order ${testOrderNumber}`,
            notes: {
              orderId: pendingOrder.id,
              orderNumber: testOrderNumber,
              customerEmail: testEmail,
            },
          },
        },
      },
      created_at: Math.floor(Date.now() / 1000),
    });

    const validCapturedSig = computeSignature(validCapturedPayload);

    const capturedRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validCapturedSig,
        "x-razorpay-event-id": testEventId,
      },
      body: validCapturedPayload,
    });

    assert.strictEqual(capturedRes.status, 200, `Expected HTTP 200, got ${capturedRes.status}`);
    const capturedJson = await capturedRes.json();
    assert.strictEqual(capturedJson.received, true);
    assert.strictEqual(capturedJson.orderNumber, testOrderNumber);
    assert.strictEqual(capturedJson.status, "PAID");

    // Verify database state
    const orderPaid = await prisma.order.findUnique({
      where: { orderNumber: testOrderNumber },
    });
    assert.strictEqual(orderPaid?.status, "PAID", "Order status must be updated to PAID");
    assert.ok(orderPaid?.paidAt, "Order paidAt must be set to timestamp");
    assert.strictEqual(orderPaid?.paymentReference, testPaymentId, "Payment reference must store payment ID");

    // Verify activity log
    const captureLog = await prisma.activityLog.findFirst({
      where: {
        entityId: pendingOrder.id,
        action: "RAZORPAY_PAYMENT_CAPTURED",
      },
    });
    assert.ok(captureLog, "Expected RAZORPAY_PAYMENT_CAPTURED activity log");
    console.log("  ✅ PASS: Order updated to PAID, paidAt recorded, activity logged.\n");

    // -------------------------------------------------------------------------
    // Test 4: Digital download access unlocked for verified PAID order
    // -------------------------------------------------------------------------
    console.log("▶ [Test 4] Verifying digital download access is unlocked for PAID order...");
    const trackRes = await fetch(`${baseUrl}/api/orders/track/${testOrderNumber}?token=${encodeURIComponent(orderAccessToken)}`);
    assert.strictEqual(trackRes.status, 200);
    const trackJson = await trackRes.json();
    const items = trackJson.data.items;
    assert.ok(items && items.length > 0);
    assert.ok(items[0].product.downloadUrl, "Download URL must be unlocked for PAID order");
    assert.ok(
      items[0].product.downloadUrl.includes("/api/orders/download?token="),
      "Download URL must be a signed token endpoint"
    );
    console.log("  ✅ PASS: Secure 15-minute download token generated and unlocked.\n");

    // -------------------------------------------------------------------------
    // Test 5: Idempotency - Replaying identical webhook does not duplicate actions
    // -------------------------------------------------------------------------
    console.log("▶ [Test 5] Idempotency: Replaying webhook returns alreadyProcessed: true...");
    const initialLogCount = await prisma.activityLog.count({
      where: { entityId: pendingOrder.id },
    });

    const replayRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validCapturedSig,
        "x-razorpay-event-id": testEventId,
      },
      body: validCapturedPayload,
    });

    assert.strictEqual(replayRes.status, 200, "Expected HTTP 200 for replayed webhook");
    const replayJson = await replayRes.json();
    assert.strictEqual(replayJson.alreadyProcessed, true, "Expected alreadyProcessed: true");

    const finalLogCount = await prisma.activityLog.count({
      where: { entityId: pendingOrder.id },
    });
    assert.strictEqual(finalLogCount, initialLogCount, "Replaying webhook must not duplicate activity logs");
    console.log("  ✅ PASS: Replayed webhook acknowledged idempotently with 0 duplicate logs.\n");

    // -------------------------------------------------------------------------
    // Test 6: payment.failed transitions PENDING order to FAILED
    // -------------------------------------------------------------------------
    console.log("▶ [Test 6] payment.failed transitions PENDING order to FAILED...");
    testFailedOrderNumber = `PCS-FAIL-${Date.now()}`;
    testFailedRzpOrderId = `order_fail_rzp_${Date.now()}`;

    const failedOrderFixture = await prisma.order.create({
      data: {
        orderNumber: testFailedOrderNumber,
        customerId: customer.id,
        status: "PENDING",
        totalAmount: 1000,
        currency: "INR",
        paymentProvider: "razorpay",
        paymentReference: testFailedRzpOrderId,
        razorpayOrderId: testFailedRzpOrderId,
        items: {
          create: {
            productId: product.id,
            quantity: 1,
            unitPrice: 1000,
            totalPrice: 1000,
          },
        },
      },
    });

    const failedPayload = JSON.stringify({
      entity: "event",
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: `pay_failed_${Date.now()}`,
            order_id: testFailedRzpOrderId,
            amount: 100000,
            status: "failed",
            error_code: "BAD_REQUEST_ERROR",
            error_description: "Payment was declined by customer bank UPI",
            notes: {
              orderId: failedOrderFixture.id,
              orderNumber: testFailedOrderNumber,
            },
          },
        },
      },
    });

    const failedSig = computeSignature(failedPayload);
    const failEventId = `evt_fail_${Date.now()}`;

    const failRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": failedSig,
        "x-razorpay-event-id": failEventId,
      },
      body: failedPayload,
    });

    assert.strictEqual(failRes.status, 200);
    const failJson = await failRes.json();
    assert.strictEqual(failJson.status, "FAILED");

    const orderFailedInDb = await prisma.order.findUnique({
      where: { orderNumber: testFailedOrderNumber },
    });
    assert.strictEqual(orderFailedInDb?.status, "FAILED", "Order status must be FAILED");
    assert.strictEqual(orderFailedInDb?.paidAt, null, "paidAt must remain null");

    // Verify digital downloads remain locked
    const failedTrackToken = signOrderAccessToken({
      orderId: failedOrderFixture.id,
      orderNumber: testFailedOrderNumber,
      email: customer.email,
    });
    const failedTrackRes = await fetch(`${baseUrl}/api/orders/track/${testFailedOrderNumber}?token=${encodeURIComponent(failedTrackToken)}`);
    const failedTrackJson = await failedTrackRes.json();
    assert.strictEqual(
      failedTrackJson.data.items[0].product.downloadUrl,
      null,
      "Download URL must remain null for FAILED order"
    );
    console.log("  ✅ PASS: payment.failed sets status to FAILED and keeps downloads locked.\n");

    console.log("===============================================================================");
    console.log("🎉 ALL RAZORPAY WEBHOOK (STEP 4) TESTS PASSED (6/6)");
    console.log("===============================================================================\n");
  } finally {
    server.close();
    // Cleanup fixtures
    if (testOrderNumber) {
      await prisma.orderItem.deleteMany({
        where: { order: { orderNumber: testOrderNumber } },
      });
      await prisma.activityLog.deleteMany({
        where: { description: { contains: testOrderNumber } },
      });
      await prisma.order.deleteMany({
        where: { orderNumber: testOrderNumber },
      });
    }
    if (testFailedOrderNumber) {
      await prisma.orderItem.deleteMany({
        where: { order: { orderNumber: testFailedOrderNumber } },
      });
      await prisma.activityLog.deleteMany({
        where: { description: { contains: testFailedOrderNumber } },
      });
      await prisma.order.deleteMany({
        where: { orderNumber: testFailedOrderNumber },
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

runRazorpayWebhookTests().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});

