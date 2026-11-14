import http from "http";
import assert from "assert";
import jwt from "jsonwebtoken";
import app from "../app";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { signOrderAccessToken, signDownloadToken } from "../utils/jwt";

async function runRazorpayDownloadSecurityTests(): Promise<void> {
  console.log("===============================================================================");
  console.log("🔒 PixelCraftStudio UPI Order Digital Download Security Tests (Step 5)");
  console.log("===============================================================================\n");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to obtain test server port");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const testEmail = `upi-download-${Date.now()}@pixelcraft.test`;
  let createdProductId: string | null = null;
  let createdOtherProductId: string | null = null;
  let testOrderNumber: string | null = null;

  try {
    // -------------------------------------------------------------------------
    // Setup test fixtures
    // -------------------------------------------------------------------------
    const category =
      (await prisma.category.findFirst()) ||
      (await prisma.category.create({
        data: {
          name: "Download Test Category",
          slug: `dl-cat-${Date.now()}`,
        },
      }));

    const product = await prisma.product.create({
      data: {
        title: "UPI Premium Digital Template",
        slug: `upi-dl-item-${Date.now()}`,
        description: "Protected digital download for UPI testing",
        price: 75.0,
        currency: "USD",
        productType: "NEXTJS_TEMPLATE",
        thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71",
        categoryId: category.id,
        downloadUrl: "https://storage.pixelcraftstudio.test/packages/upi-premium.zip",
        isActive: true,
      },
    });
    createdProductId = product.id;

    const otherProduct = await prisma.product.create({
      data: {
        title: "Unpurchased Other Product",
        slug: `unpurchased-item-${Date.now()}`,
        description: "Should not be downloadable",
        price: 150.0,
        currency: "USD",
        productType: "REACT_TEMPLATE",
        thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71",
        categoryId: category.id,
        downloadUrl: "https://storage.pixelcraftstudio.test/packages/other-secret.zip",
        isActive: true,
      },
    });
    createdOtherProductId = otherProduct.id;

    const customer = await prisma.customer.create({
      data: {
        name: "Rohit Deshmukh",
        email: testEmail,
      },
    });

    testOrderNumber = `PCS-DL-${Date.now()}`;
    const testRzpOrderId = `order_dl_${Date.now()}`;

    // Create order initially in PENDING status
    const order = await prisma.order.create({
      data: {
        orderNumber: testOrderNumber,
        customerId: customer.id,
        status: "PENDING",
        totalAmount: 6375, // $75 * 85 = ₹6,375 INR
        currency: "INR",
        paymentProvider: "razorpay",
        paymentReference: testRzpOrderId,
        razorpayOrderId: testRzpOrderId,
        items: {
          create: {
            productId: product.id,
            quantity: 1,
            unitPrice: 6375,
            totalPrice: 6375,
          },
        },
      },
    });

    const orderAccessToken = signOrderAccessToken({
      orderId: order.id,
      orderNumber: order.orderNumber,
      email: customer.email,
    });

    // -------------------------------------------------------------------------
    // Test 1: PENDING UPI order NEVER exposes download links
    // -------------------------------------------------------------------------
    console.log("▶ [Test 1] PENDING UPI order strictly suppresses downloadUrl...");
    const pendingTrackRes = await fetch(
      `${baseUrl}/api/orders/track/${testOrderNumber}?token=${encodeURIComponent(orderAccessToken)}`
    );
    assert.strictEqual(pendingTrackRes.status, 200);
    const pendingTrackJson = await pendingTrackRes.json();
    assert.strictEqual(
      pendingTrackJson.data.items[0].product.downloadUrl,
      null,
      "downloadUrl must be null for PENDING UPI order"
    );
    console.log("  ✅ PASS: PENDING order tracking returns downloadUrl: null.\n");

    // -------------------------------------------------------------------------
    // Test 2: Unpaid download token attempt is rejected with 403 Forbidden
    // -------------------------------------------------------------------------
    console.log("▶ [Test 2] Forged/manual download token for PENDING order is rejected with 403...");
    const pendingDownloadToken = signDownloadToken({
      orderId: order.id,
      orderNumber: order.orderNumber,
      productId: product.id,
      email: customer.email,
    });

    const pendingDlRes = await fetch(
      `${baseUrl}/api/orders/download?token=${encodeURIComponent(pendingDownloadToken)}`
    );
    assert.strictEqual(
      pendingDlRes.status,
      403,
      `Expected HTTP 403 for unpaid download attempt, got ${pendingDlRes.status}`
    );
    console.log("  ✅ PASS: Unpaid order download request rejected with HTTP 403.\n");

    // -------------------------------------------------------------------------
    // Test 3: PAID UPI order unlocks signed 15-minute download token
    // -------------------------------------------------------------------------
    console.log("▶ [Test 3] PAID UPI order unlocks valid signed 15-minute download token...");
    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        paidAt: new Date(),
      },
    });

    const paidTrackRes = await fetch(
      `${baseUrl}/api/orders/track/${testOrderNumber}?token=${encodeURIComponent(orderAccessToken)}`
    );
    assert.strictEqual(paidTrackRes.status, 200);
    const paidTrackJson = await paidTrackRes.json();
    const downloadEndpoint = paidTrackJson.data.items[0].product.downloadUrl;
    assert.ok(downloadEndpoint, "Download endpoint must be present for PAID order");
    assert.ok(
      downloadEndpoint.startsWith("/api/orders/download?token="),
      "Must point to internal download token endpoint"
    );

    // Extract token and verify
    const dlToken = downloadEndpoint.split("token=")[1];
    assert.ok(dlToken, "Must have token query parameter");

    // Decode token to verify 15-minute expiration window
    const decoded = jwt.decode(dlToken) as any;
    assert.ok(decoded && decoded.exp, "Token must have exp claim");
    const secondsRemaining = decoded.exp - Math.floor(Date.now() / 1000);
    assert.ok(
      secondsRemaining > 0 && secondsRemaining <= 15 * 60,
      `Expected token lifetime <= 15m, got ${secondsRemaining}s`
    );
    console.log(`  ✅ PASS: 15-minute signed token issued (lifetime: ${secondsRemaining}s remaining).\n`);

    // -------------------------------------------------------------------------
    // Test 4: Download execution and activity logging
    // -------------------------------------------------------------------------
    console.log("▶ [Test 4] Executing download request and verifying audit log...");
    const dlRes = await fetch(`${baseUrl}/api/orders/download?token=${encodeURIComponent(dlToken)}`, {
      redirect: "manual",
    });

    assert.ok(
      dlRes.status === 200 || dlRes.status === 302,
      `Expected HTTP 200 or 302 for valid download, got ${dlRes.status}`
    );

    // Verify rate limit headers
    assert.ok(dlRes.headers.get("x-ratelimit-limit"), "Expected X-RateLimit-Limit header");
    assert.ok(dlRes.headers.get("x-ratelimit-remaining"), "Expected X-RateLimit-Remaining header");

    // Verify audit log creation
    const dlLog = await prisma.activityLog.findFirst({
      where: {
        entityId: order.id,
        action: "ORDER_DIGITAL_DOWNLOAD",
      },
    });
    assert.ok(dlLog, "Expected ORDER_DIGITAL_DOWNLOAD log in activity_logs");
    assert.strictEqual(dlLog.entityType, "Order");
    console.log("  ✅ PASS: Download processed with rate limit headers and audit log written.\n");

    // -------------------------------------------------------------------------
    // Test 5: Token Binding - Token cannot access unpurchased products
    // -------------------------------------------------------------------------
    console.log("▶ [Test 5] Token binding: Token bound to Product A cannot download Product B...");
    const crossProductToken = signDownloadToken({
      orderId: order.id,
      orderNumber: order.orderNumber,
      productId: otherProduct.id, // Mismatched product ID not in this order
      email: customer.email,
    });

    const crossRes = await fetch(
      `${baseUrl}/api/orders/download?token=${encodeURIComponent(crossProductToken)}`
    );
    assert.strictEqual(crossRes.status, 404, `Expected HTTP 404 for mismatched product, got ${crossRes.status}`);
    console.log("  ✅ PASS: Cross-product download attempt rejected with HTTP 404.\n");

    // -------------------------------------------------------------------------
    // Test 6: Expired token rejection
    // -------------------------------------------------------------------------
    console.log("▶ [Test 6] Expired token rejection...");
    const expiredToken = jwt.sign(
      {
        orderId: order.id,
        orderNumber: order.orderNumber,
        productId: product.id,
        email: customer.email,
        scope: "digital_download",
      },
      env.JWT_SECRET,
      { expiresIn: "-1s" } // Expired 1 second ago
    );

    const expiredRes = await fetch(
      `${baseUrl}/api/orders/download?token=${encodeURIComponent(expiredToken)}`
    );
    assert.strictEqual(expiredRes.status, 401, `Expected HTTP 401 for expired token, got ${expiredRes.status}`);
    console.log("  ✅ PASS: Expired token rejected with HTTP 401.\n");

    console.log("===============================================================================");
    console.log("🎉 ALL UPI DIGITAL DOWNLOAD SECURITY (STEP 5) TESTS PASSED (6/6)");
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
    if (createdOtherProductId) {
      await prisma.product.deleteMany({
        where: { id: createdOtherProductId },
      });
    }
  }
}

runRazorpayDownloadSecurityTests().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});

