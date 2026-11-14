import http from "http";
import assert from "assert";
import Stripe from "stripe";
import { OrderStatus } from "@prisma/client";
import app from "../app";
import { prisma } from "../config/prisma";
import { orderService } from "../modules/order/order.service";
import { signDownloadToken, verifyDownloadToken } from "../utils/jwt";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

async function runPreDeploymentAuditTests(): Promise<void> {
  console.log("===============================================================================");
  console.log("🚀 PixelCraftStudio Pre-Deployment Hardening & Audit Verification");
  console.log("===============================================================================\n");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to obtain test server port");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const testOrderNumber = `PCS-AUDIT-${Date.now()}`;
  const testEmail = "audit-buyer@pixelcraft.test";
  const testPaymentIntentId = `pi_audit_test_${Date.now()}`;
  const testSessionId = `cs_test_session_${Date.now()}`;

  try {
    // -------------------------------------------------------------------------
    // Setup test fixtures (Product, Customer, Order)
    // -------------------------------------------------------------------------
    const category = await prisma.category.findFirst() || await prisma.category.create({
      data: {
        name: "Audit Category",
        slug: `audit-cat-${Date.now()}`,
      },
    });

    const product = await prisma.product.create({
      data: {
        title: "Audit Test Product",
        slug: `audit-product-${Date.now()}`,
        description: "Test digital download item for pre-deployment audit",
        price: 99.0,
        productType: "NEXTJS_TEMPLATE",
        thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71",
        categoryId: category.id,
        downloadUrl: "https://storage.pixelcraftstudio.test/packages/audit-item.zip",
        isActive: true,
      },
    });

    const customer = await prisma.customer.create({
      data: {
        name: "Audit Customer",
        email: testEmail,
      },
    });

    const order = await prisma.order.create({
      data: {
        orderNumber: testOrderNumber,
        customerId: customer.id,
        status: OrderStatus.PENDING,
        totalAmount: 99.0,
        currency: "USD",
        paymentReference: testSessionId,
        items: {
          create: {
            productId: product.id,
            quantity: 1,
            unitPrice: 99.0,
            totalPrice: 99.0,
          },
        },
      },
      include: {
        items: true,
        customer: true,
      },
    });

    // =========================================================================
    // Test 1: Stripe Webhook Fulfillment & Idempotency
    // =========================================================================
    console.log("▶ [Test 1] Testing Stripe session fulfillment and replay idempotency...");

    const mockSession = {
      id: testSessionId,
      object: "checkout.session",
      payment_status: "paid",
      payment_intent: testPaymentIntentId,
      metadata: {
        orderNumber: testOrderNumber,
        orderId: order.id,
      },
      client_reference_id: testOrderNumber,
    } as unknown as Stripe.Checkout.Session;

    // First Fulfillment: Should transition PENDING -> PAID
    const firstFulfillment = await orderService.fulfillStripeCheckoutSession(mockSession);
    assert.strictEqual(firstFulfillment.order.status, "PAID");
    assert.strictEqual(firstFulfillment.alreadyProcessed, false);
    assert.ok(firstFulfillment.order.paidAt, "paidAt must be recorded");

    // Second Fulfillment (Webhook Replay): Should detect already PAID and avoid duplication
    const secondFulfillment = await orderService.fulfillStripeCheckoutSession(mockSession);
    assert.strictEqual(secondFulfillment.order.status, "PAID");
    assert.strictEqual(secondFulfillment.alreadyProcessed, true, "Duplicate webhook must be marked alreadyProcessed: true");

    console.log("  ✅ PASS: Webhook fulfillment is strictly idempotent with no duplicated state or logs.\n");

    // =========================================================================
    // Test 2: Refunded Orders Have Secure Download Revocation Policy
    // =========================================================================
    console.log("▶ [Test 2] Testing charge.refunded transition & download access revocation...");

    const mockCharge = {
      id: `ch_audit_${Date.now()}`,
      payment_intent: testPaymentIntentId,
      metadata: {
        orderNumber: testOrderNumber,
        orderId: order.id,
      },
    } as unknown as Stripe.Charge;

    const refundResult = await orderService.refundStripeOrder(mockCharge, `evt_refund_${Date.now()}`);
    assert.strictEqual(refundResult.order.status, "REFUNDED");

    // Generate signed download token
    const token = signDownloadToken({
      orderId: order.id,
      orderNumber: testOrderNumber,
      productId: product.id,
      email: testEmail,
    });

    // Attempt download on refunded order -> must throw 403 Forbidden
    let downloadBlocked = false;
    try {
      await orderService.processDownload(token);
    } catch (err: any) {
      downloadBlocked = true;
      assert.strictEqual(err.statusCode, 403);
      assert.ok(err.message.includes("refunded"), "Error message must cite order refund status");
    }
    assert.ok(downloadBlocked, "Digital downloads must be completely revoked on refunded orders");

    // Terminal State Protection: Attempting to mark refunded order as PAID must be rejected
    const replayOnRefunded = await orderService.fulfillStripeCheckoutSession(mockSession);
    assert.strictEqual(replayOnRefunded.order.status, "REFUNDED", "Refunded order must NEVER be reverted to PAID");

    console.log("  ✅ PASS: Refunded order download access is completely revoked and terminal state protected.\n");

    // =========================================================================
    // Test 3: Download Token Expiration (15 minutes) and Scope Binding
    // =========================================================================
    console.log("▶ [Test 3] Testing signed download token 15-minute expiry & tamper-resistance...");

    // 1. Valid token structure
    const validPayload = verifyDownloadToken(token);
    assert.strictEqual(validPayload.orderNumber, testOrderNumber);
    assert.strictEqual(validPayload.productId, product.id);
    assert.strictEqual(validPayload.email, testEmail);
    assert.strictEqual(validPayload.scope, "digital_download");

    // 2. Expired token rejection
    const expiredToken = jwt.sign(
      {
        orderId: order.id,
        orderNumber: testOrderNumber,
        productId: product.id,
        email: testEmail,
        scope: "digital_download",
      },
      env.JWT_SECRET,
      { expiresIn: "-1s" } // Already expired
    );

    let expiredRejected = false;
    try {
      verifyDownloadToken(expiredToken);
    } catch (err: any) {
      expiredRejected = true;
      assert.strictEqual(err.statusCode, 401);
      assert.ok(err.message.includes("expired"), "Must cite token expiration");
    }
    assert.ok(expiredRejected, "Expired download token must be rejected");

    // 3. Tampered scope rejection
    const wrongScopeToken = jwt.sign(
      {
        orderId: order.id,
        orderNumber: testOrderNumber,
        productId: product.id,
        email: testEmail,
        scope: "order_access", // Wrong scope
      },
      env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    let wrongScopeRejected = false;
    try {
      verifyDownloadToken(wrongScopeToken);
    } catch (err: any) {
      wrongScopeRejected = true;
      assert.strictEqual(err.statusCode, 401);
    }
    assert.ok(wrongScopeRejected, "Token with incorrect scope must be rejected");

    console.log("  ✅ PASS: 15-minute download tokens are cryptographically bound and tamper-resistant.\n");

    // =========================================================================
    // Test 4: Rate Limiting Enforcement
    // =========================================================================
    console.log("▶ [Test 4] Testing rate limiter enforcement on sensitive endpoints...");

    // Test contact rate limiting (limit: 5 per 15 minutes)
    let hitRateLimit = false;
    for (let i = 0; i < 7; i++) {
      const res = await fetch(`${baseUrl}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Spam Bot",
          email: "spambot@pixelcraft.test",
          message: "Automated test message for rate limit verification.",
        }),
      });

      if (res.status === 429) {
        hitRateLimit = true;
        assert.ok(res.headers.get("Retry-After"), "429 response must include Retry-After header");
        assert.strictEqual(res.headers.get("X-RateLimit-Remaining"), "0");
        break;
      }
    }

    assert.ok(hitRateLimit, "Contact endpoint must enforce rate limit and return HTTP 429");
    console.log("  ✅ PASS: Rate limiter correctly triggered HTTP 429 with Retry-After.\n");

    // =========================================================================
    // Test 5: Public APIs Never Expose downloadUrl
    // =========================================================================
    console.log("▶ [Test 5] Verifying public product APIs NEVER expose downloadUrl...");

    const publicProductRes = await fetch(`${baseUrl}/api/products/${product.slug}`);
    assert.strictEqual(publicProductRes.status, 200);
    const publicProductJson = await publicProductRes.json();
    assert.strictEqual(
      publicProductJson.data.downloadUrl,
      null,
      "Public product API must NEVER expose the internal downloadUrl"
    );

    console.log("  ✅ PASS: Public product API strictly suppresses internal downloadUrl.\n");

    console.log("===============================================================================");
    console.log("🎉 ALL PRE-DEPLOYMENT HARDENING AUDIT TESTS PASSED (5/5)");
    console.log("===============================================================================");
  } finally {
    // Clean up test data
    await prisma.orderItem.deleteMany({
      where: { order: { orderNumber: testOrderNumber } },
    });
    await prisma.order.deleteMany({
      where: { orderNumber: testOrderNumber },
    });
    await prisma.customer.deleteMany({
      where: { email: testEmail },
    });
    await prisma.product.deleteMany({
      where: { title: "Audit Test Product" },
    });

    server.close();
    await prisma.$disconnect();
  }
}

runPreDeploymentAuditTests().catch((err) => {
  console.error("❌ Pre-deployment audit test failed:", err);
  process.exit(1);
});
