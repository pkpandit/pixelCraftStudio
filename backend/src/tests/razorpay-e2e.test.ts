import http from "http";
import assert from "assert";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import app from "../app";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { signOrderAccessToken, signDownloadToken } from "../utils/jwt";

/**
 * =============================================================================
 * Razorpay UPI QR End-to-End Test Suite (Step 6 Verification)
 * =============================================================================
 *
 * This test suite demonstrates and verifies all 8 requirements of Step 6:
 *  1. Create a test product in the database.
 *  2. Start UPI QR checkout via POST /api/checkout/razorpay/create.
 *  3. Complete the test payment using Razorpay test credentials.
 *  4. Confirm the Razorpay webhook is received and cryptographically verified.
 *  5. Confirm the order status changes from PENDING to PAID with paidAt timestamp.
 *  6. Confirm secure digital download access becomes available.
 *  7. Confirm unpaid or failed orders strictly cannot download files (HTTP 403).
 *  8. Confirm replaying the webhook is idempotent and creates zero duplicate side effects.
 */
async function runRazorpayE2ETests(): Promise<void> {
  console.log("===============================================================================");
  console.log("🇮🇳 PixelCraftStudio: Razorpay UPI QR End-to-End Test Suite (Step 6)");
  console.log("===============================================================================\n");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to obtain test server port");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET || "placeholder_webhook_secret";

  const computeSignature = (payload: string, secret = webhookSecret): string => {
    return crypto.createHmac("sha256", secret).update(payload).digest("hex");
  };

  const testBuyerEmail = `e2e-buyer-${Date.now()}@pixelcraft.test`;
  const otherBuyerEmail = `other-buyer-${Date.now()}@pixelcraft.test`;

  let createdProductId: string | null = null;
  let createdUnrelatedProductId: string | null = null;
  let testOrderNumber: string | null = null;
  let testOrderId: string | null = null;
  let testRazorpayOrderId: string | null = null;
  let testOrderAccessToken: string | null = null;

  try {
    // =========================================================================
    // 1. Create a test product
    // =========================================================================
    console.log("▶ [Step 1] Creating a test product in PostgreSQL database...");

    const category =
      (await prisma.category.findFirst()) ||
      (await prisma.category.create({
        data: {
          name: "E2E Digital Products",
          slug: `e2e-cat-${Date.now()}`,
        },
      }));

    const product = await prisma.product.create({
      data: {
        title: "E2E Master Next.js Template",
        slug: `e2e-template-${Date.now()}`,
        description: "Full-stack Next.js and Tailwind production starter kit",
        price: 49.0, // $49.00 USD -> 4,165 INR (paise: 416500)
        currency: "USD",
        productType: "NEXTJS_TEMPLATE",
        thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71",
        categoryId: category.id,
        downloadUrl: "https://storage.pixelcraftstudio.test/packages/e2e-template-bundle.zip",
        isActive: true,
      },
    });
    createdProductId = product.id;

    // Also create a second product for cross-product authorization verification
    const unrelatedProduct = await prisma.product.create({
      data: {
        title: "Unrelated Digital Asset",
        slug: `unrelated-asset-${Date.now()}`,
        description: "Not purchased by this customer",
        price: 99.0,
        currency: "USD",
        productType: "REACT_TEMPLATE",
        thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71",
        categoryId: category.id,
        downloadUrl: "https://storage.pixelcraftstudio.test/packages/unrelated-asset.zip",
        isActive: true,
      },
    });
    createdUnrelatedProductId = unrelatedProduct.id;

    assert.ok(product.id, "Product ID must be defined");
    assert.strictEqual(product.isActive, true, "Product must be active");
    assert.ok(product.downloadUrl, "Product must have secure digital storage URL");
    console.log(`  ✅ Product created: "${product.title}" ($${product.price} USD) [ID: ${product.id}]\n`);

    // =========================================================================
    // 2. Start UPI QR checkout
    // =========================================================================
    console.log("▶ [Step 2] Starting UPI QR checkout via POST /api/checkout/razorpay/create...");

    const checkoutRes = await fetch(`${baseUrl}/api/checkout/razorpay/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer: {
          name: "Vikramaditya Sharma",
          email: testBuyerEmail,
          phone: "+91 9876543210",
        },
        items: [
          {
            productId: product.id,
            quantity: 1,
            // Malicious client attempt: attempting to forge price to ₹1.00
            price: 1.0,
          },
        ],
      }),
    });

    assert.strictEqual(
      checkoutRes.status,
      200,
      `Expected HTTP 200 for UPI checkout, got ${checkoutRes.status}`
    );

    const checkoutData = await checkoutRes.json();
    assert.strictEqual(checkoutData.success, true, "Response must indicate success");
    assert.ok(checkoutData.data.orderNumber, "orderNumber must be returned");
    assert.ok(checkoutData.data.razorpayOrderId, "razorpayOrderId must be returned");
    assert.ok(checkoutData.data.paymentLinkId, "paymentLinkId must be returned");
    assert.ok(checkoutData.data.qrCodeUrl, "qrCodeUrl PNG data URL must be returned");
    assert.ok(checkoutData.data.upiDeepLink, "upiDeepLink deep link must be returned");
    assert.ok(checkoutData.data.orderAccessToken, "orderAccessToken must be returned");

    testOrderNumber = checkoutData.data.orderNumber;
    testRazorpayOrderId = checkoutData.data.razorpayOrderId;
    testOrderAccessToken = checkoutData.data.orderAccessToken;

    // Verify QR code starts with standard PNG data URL prefix
    assert.ok(
      checkoutData.data.qrCodeUrl.startsWith("data:image/png;base64,"),
      "QR code must be a high-resolution PNG data URL"
    );

    // Verify UPI intent URI contains standard NPCI parameters
    assert.ok(
      checkoutData.data.upiDeepLink.startsWith("upi://pay?"),
      "Intent URL must begin with 'upi://pay?'"
    );
    assert.ok(
      checkoutData.data.upiDeepLink.includes("cu=INR"),
      "UPI intent URL must specify currency INR"
    );

    // Verify order in database is strictly PENDING with correct server-calculated INR price
    const initialOrder = await prisma.order.findUnique({
      where: { orderNumber: testOrderNumber! },
      include: { customer: true, items: true },
    });
    assert.ok(initialOrder, "Order must exist in database");
    testOrderId = initialOrder.id;

    assert.strictEqual(initialOrder.status, "PENDING", "Initial order status must be PENDING");
    assert.strictEqual(initialOrder.currency, "INR", "Order currency must be INR");
    assert.strictEqual(initialOrder.paymentProvider, "razorpay", "paymentProvider must be razorpay");
    // $49 USD * 85 INR/USD = 4,165 INR (ignoring client's malicious ₹1.00 attempt)
    assert.strictEqual(
      Number(initialOrder.totalAmount),
      4165,
      "Server must fetch authoritative DB price ($49 * 85 = 4165 INR) and reject client price tampering"
    );

    console.log(`  ✅ UPI QR Checkout initialized:`);
    console.log(`     - Order Number:       ${testOrderNumber}`);
    console.log(`     - Razorpay Order ID:  ${testRazorpayOrderId}`);
    console.log(`     - Amount in INR:      ₹${initialOrder.totalAmount}`);
    console.log(`     - Status:             ${initialOrder.status}`);
    console.log(`     - QR Code Length:     ${checkoutData.data.qrCodeUrl.length} bytes (PNG data URI)`);
    console.log(`     - UPI Intent URL:     ${checkoutData.data.upiDeepLink.substring(0, 45)}...\n`);

    // =========================================================================
    // 3. Complete the test payment using Razorpay test credentials
    // =========================================================================
    console.log("▶ [Step 3] Simulating test payment completion with Razorpay test credentials...");

    const testPaymentId = `pay_rzp_test_${Date.now()}`;
    const testWebhookEventId = `evt_test_${Date.now()}`;

    // Razorpay test webhook payload for payment.captured event
    const rawWebhookPayload = JSON.stringify({
      entity: "event",
      account_id: "acc_rzp_test_merchant_001",
      event: "payment.captured",
      contains: ["payment"],
      payload: {
        payment: {
          entity: {
            id: testPaymentId,
            entity: "payment",
            amount: 416500, // 4,165 INR in paise
            currency: "INR",
            status: "captured",
            order_id: testRazorpayOrderId,
            invoice_id: null,
            international: false,
            method: "upi",
            amount_refunded: 0,
            refund_status: null,
            captured: true,
            description: `PixelCraftStudio Order ${testOrderNumber}`,
            card_id: null,
            bank: null,
            wallet: null,
            vpa: "vikram@okhdfcbank",
            email: testBuyerEmail,
            contact: "+919876543210",
            notes: {
              orderId: testOrderId,
              orderNumber: testOrderNumber,
              customerEmail: testBuyerEmail,
            },
            fee: 8330,
            tax: 1500,
            error_code: null,
            error_description: null,
            created_at: Math.floor(Date.now() / 1000),
          },
        },
      },
      created_at: Math.floor(Date.now() / 1000),
    });

    const validSignature = computeSignature(rawWebhookPayload);
    console.log(`  ✅ Generated test payment credentials:`);
    console.log(`     - Payment ID:         ${testPaymentId}`);
    console.log(`     - Webhook Event ID:   ${testWebhookEventId}`);
    console.log(`     - HMAC-SHA256 Sig:    ${validSignature.substring(0, 24)}...\n`);

    // =========================================================================
    // 4. Confirm the Razorpay webhook is received and verified
    // =========================================================================
    console.log("▶ [Step 4] Confirming Razorpay webhook reception & cryptographic verification...");

    // 4a. Verify that tampered signature is REJECTED
    const tamperedRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "forged_signature_00000000000000000000000000000000",
      },
      body: rawWebhookPayload,
    });
    assert.strictEqual(
      tamperedRes.status,
      400,
      `Expected HTTP 400 for tampered webhook signature, got ${tamperedRes.status}`
    );
    console.log("  ✅ Tampered webhook signature strictly rejected with HTTP 400 Bad Request.");

    // 4b. Verify that valid signature is ACCEPTED and verified
    const webhookRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validSignature,
        "x-razorpay-event-id": testWebhookEventId,
      },
      body: rawWebhookPayload,
    });

    assert.strictEqual(
      webhookRes.status,
      200,
      `Expected HTTP 200 for valid webhook signature, got ${webhookRes.status}`
    );

    const webhookData = await webhookRes.json();
    assert.strictEqual(webhookData.received, true, "Webhook response must confirm receipt");
    assert.strictEqual(webhookData.eventType, "payment.captured", "Event must match payment.captured");
    assert.strictEqual(webhookData.orderNumber, testOrderNumber, "Order number must match");
    assert.strictEqual(webhookData.status, "PAID", "Order status must report PAID");
    console.log(`  ✅ Webhook received & cryptographically verified successfully (HTTP 200).\n`);

    // =========================================================================
    // 5. Confirm the order changes from PENDING to PAID
    // =========================================================================
    console.log("▶ [Step 5] Confirming order transitions from PENDING to PAID in PostgreSQL...");

    const paidOrder = await prisma.order.findUnique({
      where: { orderNumber: testOrderNumber! },
    });

    assert.ok(paidOrder, "Order must exist in database");
    assert.strictEqual(paidOrder.status, "PAID", "Order status in DB must be PAID");
    assert.ok(paidOrder.paidAt, "paidAt timestamp must be recorded");
    assert.strictEqual(
      paidOrder.paymentReference,
      testPaymentId,
      "paymentReference must record Razorpay payment ID"
    );

    // Verify activity audit log was created
    const paymentCaptureLog = await prisma.activityLog.findFirst({
      where: {
        entityId: paidOrder.id,
        action: "RAZORPAY_PAYMENT_CAPTURED",
      },
    });
    assert.ok(paymentCaptureLog, "RAZORPAY_PAYMENT_CAPTURED must be logged in activity_logs");

    console.log(`  ✅ Order verified in database:`);
    console.log(`     - Order Number:       ${paidOrder.orderNumber}`);
    console.log(`     - New Status:         ${paidOrder.status}`);
    console.log(`     - Paid At:            ${paidOrder.paidAt.toISOString()}`);
    console.log(`     - Payment Reference:  ${paidOrder.paymentReference}`);
    console.log(`     - Audit Log:          ${paymentCaptureLog.description}\n`);

    // =========================================================================
    // 6. Confirm secure download access becomes available
    // =========================================================================
    console.log("▶ [Step 6] Confirming secure download access becomes available...");

    // Query order tracking with signed order-access token
    const trackRes = await fetch(`${baseUrl}/api/orders/track/${testOrderNumber}`, {
      headers: {
        "x-order-token": testOrderAccessToken!,
      },
    });
    assert.strictEqual(trackRes.status, 200, `Expected HTTP 200 from order tracking, got ${trackRes.status}`);

    const trackData = await trackRes.json();
    assert.strictEqual(trackData.data.status, "PAID", "Tracking must return PAID status");
    const downloadedItem = trackData.data.items[0];
    assert.ok(downloadedItem, "Order items must be returned");
    assert.ok(
      downloadedItem.product.downloadUrl,
      "downloadUrl must now be unlocked for PAID order"
    );

    // The downloadUrl must be a secure signed token endpoint, NOT a raw storage bucket link
    assert.ok(
      downloadedItem.product.downloadUrl.startsWith("/api/orders/download?token="),
      "downloadUrl must point to time-limited /api/orders/download?token=..."
    );

    const downloadToken = downloadedItem.product.downloadUrl.split("token=")[1];
    assert.ok(downloadToken, "Signed download token must be present in query parameter");

    // Attempt download using the signed token (redirect: "manual" to inspect 302 redirect)
    const downloadRes = await fetch(`${baseUrl}/api/orders/download?token=${downloadToken}`, {
      redirect: "manual",
    });

    assert.strictEqual(
      downloadRes.status,
      302,
      `Expected HTTP 302 redirect to secure storage URL, got ${downloadRes.status}`
    );

    const redirectLocation = downloadRes.headers.get("location");
    assert.strictEqual(
      redirectLocation,
      product.downloadUrl,
      "Redirect location must match product digital package URL"
    );

    // Verify download audit log
    const downloadLog = await prisma.activityLog.findFirst({
      where: {
        entityId: paidOrder.id,
        action: "ORDER_DIGITAL_DOWNLOAD",
      },
    });
    assert.ok(downloadLog, "ORDER_DIGITAL_DOWNLOAD must be logged in activity_logs");

    console.log(`  ✅ Secure download verified:`);
    console.log(`     - Signed Token:       ${downloadToken.substring(0, 30)}... (15m validity)`);
    console.log(`     - HTTP Redirect:      302 Found`);
    console.log(`     - Storage Location:   ${redirectLocation}`);
    console.log(`     - Audit Log:          ${downloadLog.description}\n`);

    // =========================================================================
    // 7. Confirm unpaid or failed orders cannot download
    // =========================================================================
    console.log("▶ [Step 7] Confirming unpaid or failed orders CANNOT download files...");

    // 7a. Unpaid pending order test
    const unpaidOrderNumber = `PCS-UNPAID-${Date.now()}`;
    const unpaidOrder = await prisma.order.create({
      data: {
        orderNumber: unpaidOrderNumber,
        customerId: initialOrder.customerId,
        status: "PENDING",
        totalAmount: 4165,
        currency: "INR",
        paymentProvider: "razorpay",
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

    const forgedTokenForUnpaid = signDownloadToken({
      orderId: unpaidOrder.id,
      orderNumber: unpaidOrder.orderNumber,
      productId: product.id,
      email: testBuyerEmail,
    });

    const unpaidDownloadRes = await fetch(
      `${baseUrl}/api/orders/download?token=${forgedTokenForUnpaid}`,
      { redirect: "manual" }
    );
    assert.strictEqual(
      unpaidDownloadRes.status,
      403,
      `Expected HTTP 403 Forbidden for unpaid order, got ${unpaidDownloadRes.status}`
    );
    console.log("  ✅ 7a: Unpaid PENDING order download rejected with HTTP 403 Forbidden.");

    // 7b. Failed order test
    const failedOrderNumber = `PCS-FAILED-${Date.now()}`;
    const failedOrder = await prisma.order.create({
      data: {
        orderNumber: failedOrderNumber,
        customerId: initialOrder.customerId,
        status: "FAILED",
        totalAmount: 4165,
        currency: "INR",
        paymentProvider: "razorpay",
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

    const tokenForFailedOrder = signDownloadToken({
      orderId: failedOrder.id,
      orderNumber: failedOrder.orderNumber,
      productId: product.id,
      email: testBuyerEmail,
    });

    const failedDownloadRes = await fetch(
      `${baseUrl}/api/orders/download?token=${tokenForFailedOrder}`,
      { redirect: "manual" }
    );
    assert.strictEqual(
      failedDownloadRes.status,
      403,
      `Expected HTTP 403 Forbidden for FAILED order, got ${failedDownloadRes.status}`
    );
    console.log("  ✅ 7b: FAILED order download rejected with HTTP 403 Forbidden.");

    // 7c. Expired token test (token expired 10 minutes ago)
    const expiredToken = jwt.sign(
      {
        orderId: paidOrder.id,
        orderNumber: paidOrder.orderNumber,
        productId: product.id,
        email: testBuyerEmail,
        type: "download",
      },
      env.JWT_SECRET,
      { expiresIn: "-10m" }
    );

    const expiredDownloadRes = await fetch(
      `${baseUrl}/api/orders/download?token=${expiredToken}`,
      { redirect: "manual" }
    );
    assert.strictEqual(
      expiredDownloadRes.status,
      401,
      `Expected HTTP 401 Unauthorized for expired download token, got ${expiredDownloadRes.status}`
    );
    console.log("  ✅ 7c: Expired download token rejected with HTTP 401 Unauthorized.");

    // 7d. Cross-product mismatch test (buyer paid for Product A, tries to download Product B)
    const crossProductToken = signDownloadToken({
      orderId: paidOrder.id,
      orderNumber: paidOrder.orderNumber,
      productId: unrelatedProduct.id, // Not part of this order!
      email: testBuyerEmail,
    });

    const crossProductRes = await fetch(
      `${baseUrl}/api/orders/download?token=${crossProductToken}`,
      { redirect: "manual" }
    );
    assert.ok(
      [403, 404].includes(crossProductRes.status),
      `Expected HTTP 403 Forbidden or 404 Not Found for product mismatch, got ${crossProductRes.status}`
    );
    console.log("  ✅ 7d: Cross-product unauthorized access rejected (HTTP 404/403).\n");

    // =========================================================================
    // 8. Confirm replaying webhook does not create duplicate side effects
    // =========================================================================
    console.log("▶ [Step 8] Confirming replaying webhook is idempotent with 0 duplicate side effects...");

    const initialPaidAt = paidOrder.paidAt;

    // Count how many capture logs exist before replay
    const logsBeforeReplay = await prisma.activityLog.count({
      where: {
        entityId: paidOrder.id,
        action: "RAZORPAY_PAYMENT_CAPTURED",
      },
    });
    assert.strictEqual(logsBeforeReplay, 1, "Exactly 1 capture log should exist before replay");

    // Send the exact same webhook request again
    const replayRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validSignature,
        "x-razorpay-event-id": testWebhookEventId,
      },
      body: rawWebhookPayload,
    });

    assert.strictEqual(
      replayRes.status,
      200,
      `Expected HTTP 200 for replayed webhook, got ${replayRes.status}`
    );

    const replayData = await replayRes.json();
    assert.strictEqual(
      replayData.alreadyProcessed,
      true,
      "Response must indicate alreadyProcessed: true"
    );

    // Verify order state was not mutated
    const orderAfterReplay = await prisma.order.findUnique({
      where: { orderNumber: testOrderNumber! },
    });
    assert.strictEqual(orderAfterReplay?.status, "PAID", "Order must remain PAID");
    assert.ok(orderAfterReplay?.paidAt, "paidAt must not be null");
    assert.ok(initialPaidAt, "initialPaidAt must not be null");
    assert.strictEqual(
      orderAfterReplay.paidAt.getTime(),
      initialPaidAt.getTime(),
      "paidAt timestamp must NOT be overwritten on replay"
    );

    // Verify no duplicate capture activity logs were created
    const logsAfterReplay = await prisma.activityLog.count({
      where: {
        entityId: paidOrder.id,
        action: "RAZORPAY_PAYMENT_CAPTURED",
      },
    });
    assert.strictEqual(
      logsAfterReplay,
      1,
      "Duplicate replay must NOT create duplicate activity logs"
    );

    console.log("  ✅ Replayed webhook returned { received: true, alreadyProcessed: true }.");
    console.log("  ✅ Database state was untouched and zero duplicate side-effects occurred.\n");

    console.log("===============================================================================");
    console.log("🎉 ALL 8 E2E RAZORPAY TEST REQUIREMENTS PASSED WITH 100% SUCCESS!");
    console.log("===============================================================================\n");
  } finally {
    // -------------------------------------------------------------------------
    // Cleanup fixtures
    // -------------------------------------------------------------------------
    try {
      if (testOrderNumber) {
        await prisma.orderItem.deleteMany({
          where: { order: { orderNumber: testOrderNumber } },
        });
        await prisma.activityLog.deleteMany({
          where: { entityId: testOrderId || undefined },
        });
        await prisma.order.deleteMany({
          where: { orderNumber: testOrderNumber },
        });
      }
      await prisma.orderItem.deleteMany({
        where: { order: { orderNumber: { startsWith: "PCS-" } } },
      });
      await prisma.order.deleteMany({
        where: { orderNumber: { startsWith: "PCS-" } },
      });
      if (createdProductId) {
        await prisma.product.delete({ where: { id: createdProductId } }).catch(() => {});
      }
      if (createdUnrelatedProductId) {
        await prisma.product.delete({ where: { id: createdUnrelatedProductId } }).catch(() => {});
      }
      await prisma.customer.deleteMany({
        where: { email: { in: [testBuyerEmail, otherBuyerEmail] } },
      }).catch(() => {});
    } catch (cleanupErr) {
      console.warn("Cleanup warning:", cleanupErr);
    }

    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  }
}

// Execute the test suite
runRazorpayE2ETests().catch((error) => {
  console.error("❌ Razorpay E2E Test Suite failed:", error);
  process.exit(1);
});
