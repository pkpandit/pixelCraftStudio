import http from "http";
import assert from "assert";
import { AdminRole } from "@prisma/client";
import app from "../app";
import { prisma } from "../config/prisma";
import { signAccessToken } from "../utils/jwt";
import { hashPassword } from "../utils/password";

// Valid 100x100 JPEG Buffer
const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
  0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
  0x09, 0x08, 0x0a, 0x0c, 0x14, 0x0d, 0x0c, 0x0b, 0x0b, 0x0c, 0x19, 0x12,
  0x13, 0x0f, 0x14, 0x1d, 0x1a, 0x1f, 0x1e, 0x1d, 0x1a, 0x1c, 0x1c, 0x20,
  0x24, 0x2e, 0x27, 0x20, 0x22, 0x2c, 0x23, 0x1c, 0x1c, 0x28, 0x37, 0x29,
  0x2c, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1f, 0x27, 0x39, 0x3d, 0x38, 0x32,
  0x3c, 0x2e, 0x33, 0x34, 0x32, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x64,
  0x00, 0x64, 0x01, 0x01, 0x11, 0x00, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01,
  0x00, 0x00, 0x3f, 0x00, 0xbf, 0x00, 0xff, 0xd9,
]);

// Valid 100x100 PNG Buffer
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG Signature
  0x00, 0x00, 0x00, 0x0d, // IHDR chunk length = 13
  0x49, 0x48, 0x44, 0x52, // IHDR
  0x00, 0x00, 0x00, 0x64, // Width = 100
  0x00, 0x00, 0x00, 0x64, // Height = 100
  0x08, 0x02, 0x00, 0x00, 0x00, // Bit depth, color type, compression, filter, interlace
  0x5b, 0xde, 0x3d, 0x72, // CRC
  0x00, 0x00, 0x00, 0x00, // IEND chunk length = 0
  0x49, 0x45, 0x4e, 0x44, // IEND
  0xae, 0x42, 0x60, 0x82, // CRC
]);

// Valid WebP Buffer
const VALID_WEBP_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, // "RIFF"
  0x20, 0x00, 0x00, 0x00, // File size - 8
  0x57, 0x45, 0x42, 0x50, // "WEBP"
  0x56, 0x50, 0x38, 0x20, // "VP8 "
  0x14, 0x00, 0x00, 0x00, // Chunk size
  0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a,
  0x64, 0x00, 0x64, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
]);

// Valid AVIF Buffer
const VALID_AVIF_BUFFER = Buffer.from([
  0x00, 0x00, 0x00, 0x20, // Box size = 32
  0x66, 0x74, 0x79, 0x70, // "ftyp"
  0x61, 0x76, 0x69, 0x66, // Major brand "avif"
  0x00, 0x00, 0x00, 0x00, // Minor version
  0x61, 0x76, 0x69, 0x66, // Compatible brand "avif"
  0x6d, 0x69, 0x66, 0x31, // Compatible brand "mif1"
  0x6d, 0x69, 0x61, 0x66, // Compatible brand "miaf"
  0x4d, 0x41, 0x31, 0x42, // Compatible brand "MA1B"
]);

// Malicious SVG with <script> tag
const MALICIOUS_SCRIPT_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="red"/><script type="text/javascript">alert("XSS Attack!");</script></svg>'
);

// Malicious SVG with onload attribute
const MALICIOUS_ONLOAD_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" onload="alert(\'Onload XSS\')"><rect width="100" height="100" fill="blue"/></svg>'
);

// Windows executable binary starting with MZ
const DISGUISED_EXE_BUFFER = Buffer.concat([
  Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00, 0xff, 0xff, 0x00, 0x00]),
  Buffer.from("This program cannot be run in DOS mode.\r\n$"),
  Buffer.alloc(128, 0),
]);

async function uploadFile(
  baseUrl: string,
  token: string,
  fileBuffer: Buffer,
  filename: string,
  mimetype: string
): Promise<{ status: number; body: any }> {
  const form = new FormData();
  form.append("image", new Blob([new Uint8Array(fileBuffer)], { type: mimetype }), filename);

  const res = await fetch(`${baseUrl}/api/upload/single`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  const text = await res.text();
  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    body = { message: text };
  }

  return { status: res.status, body };
}

async function runUploadSecurityTests(): Promise<void> {
  console.log("===============================================================================");
  console.log("🛡️  PixelCraftStudio Upload Middleware & SVG Defense Security Tests");
  console.log("===============================================================================\n");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to obtain server address");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const testAdminEmail = "upload-test-admin@pixelcraft.test";

  try {
    // -------------------------------------------------------------------------
    // Setup: Provision test admin
    // -------------------------------------------------------------------------
    await prisma.admin.deleteMany({ where: { email: testAdminEmail } });
    const passwordHash = await hashPassword("AdminPassword123!");
    const admin = await prisma.admin.create({
      data: {
        name: "Upload Test Admin",
        email: testAdminEmail,
        passwordHash,
        role: AdminRole.ADMIN,
        isActive: true,
      },
    });

    const adminToken = signAccessToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });

    // =========================================================================
    // Test 1: Malicious SVG with <script> is rejected (400)
    // =========================================================================
    console.log("▶ [Test 1] Testing rejection of malicious SVG with <script> tag...");

    const scriptSvgRes = await uploadFile(
      baseUrl,
      adminToken,
      MALICIOUS_SCRIPT_SVG,
      "exploit.svg",
      "image/svg+xml"
    );

    assert.strictEqual(
      scriptSvgRes.status,
      400,
      `Expected status 400 for SVG with script, got ${scriptSvgRes.status}: ${JSON.stringify(scriptSvgRes.body)}`
    );
    assert.ok(
      scriptSvgRes.body.message?.toLowerCase().includes("svg") ||
      scriptSvgRes.body.message?.toLowerCase().includes("not permitted"),
      "Response message should clearly explain that SVG uploads are not permitted"
    );

    console.log("  ✅ PASS: Malicious SVG with <script> is rejected with 400.\n");

    // =========================================================================
    // Test 2: SVG with onload attribute is rejected (400)
    // =========================================================================
    console.log("▶ [Test 2] Testing rejection of SVG with onload attribute...");

    const onloadSvgRes = await uploadFile(
      baseUrl,
      adminToken,
      MALICIOUS_ONLOAD_SVG,
      "payload.svg",
      "image/svg+xml"
    );

    assert.strictEqual(
      onloadSvgRes.status,
      400,
      `Expected status 400 for SVG with onload, got ${onloadSvgRes.status}: ${JSON.stringify(onloadSvgRes.body)}`
    );

    console.log("  ✅ PASS: SVG with onload attribute is rejected with 400.\n");

    // =========================================================================
    // Test 3: Disguised SVG (renamed as .jpg or .png) is rejected by magic bytes (400)
    // =========================================================================
    console.log("▶ [Test 3] Testing rejection of SVG disguised as JPEG...");

    const disguisedSvgRes = await uploadFile(
      baseUrl,
      adminToken,
      MALICIOUS_SCRIPT_SVG,
      "sneaky-svg.jpg",
      "image/jpeg"
    );

    assert.strictEqual(
      disguisedSvgRes.status,
      400,
      `Expected status 400 for disguised SVG, got ${disguisedSvgRes.status}: ${JSON.stringify(disguisedSvgRes.body)}`
    );
    assert.ok(
      disguisedSvgRes.body.message?.toLowerCase().includes("magic byte"),
      "Response must indicate magic byte validation failure"
    );

    console.log("  ✅ PASS: Disguised SVG is rejected by magic byte validation with 400.\n");

    // =========================================================================
    // Test 4: File renamed from .exe to .jpg is rejected by magic-byte validation (400)
    // =========================================================================
    console.log("▶ [Test 4] Testing rejection of .exe binary renamed to .jpg...");

    const exeRes = await uploadFile(
      baseUrl,
      adminToken,
      DISGUISED_EXE_BUFFER,
      "malware.jpg",
      "image/jpeg"
    );

    assert.strictEqual(
      exeRes.status,
      400,
      `Expected status 400 for .exe disguised as .jpg, got ${exeRes.status}: ${JSON.stringify(exeRes.body)}`
    );
    assert.ok(
      exeRes.body.message?.toLowerCase().includes("magic byte"),
      "Response must cite magic byte validation failure"
    );

    console.log("  ✅ PASS: Renamed .exe file is rejected by magic byte validation with 400.\n");

    // =========================================================================
    // Test 5: Valid JPEG uploads successfully (201)
    // =========================================================================
    console.log("▶ [Test 5] Testing valid JPEG upload...");

    const jpegRes = await uploadFile(
      baseUrl,
      adminToken,
      VALID_JPEG_BUFFER,
      "valid-photo.jpg",
      "image/jpeg"
    );

    assert.strictEqual(
      jpegRes.status,
      201,
      `Expected status 201 for valid JPEG, got ${jpegRes.status}: ${JSON.stringify(jpegRes.body)}`
    );
    assert.ok(jpegRes.body.data?.url, "Response must include uploaded asset URL");

    console.log("  ✅ PASS: Valid JPEG uploaded successfully.\n");

    // =========================================================================
    // Test 6: Valid PNG uploads successfully (201)
    // =========================================================================
    console.log("▶ [Test 6] Testing valid PNG upload...");

    const pngRes = await uploadFile(
      baseUrl,
      adminToken,
      VALID_PNG_BUFFER,
      "valid-graphic.png",
      "image/png"
    );

    assert.strictEqual(
      pngRes.status,
      201,
      `Expected status 201 for valid PNG, got ${pngRes.status}: ${JSON.stringify(pngRes.body)}`
    );
    assert.ok(pngRes.body.data?.url, "Response must include uploaded asset URL");

    console.log("  ✅ PASS: Valid PNG uploaded successfully.\n");

    // =========================================================================
    // Test 7: Valid WebP uploads successfully (201)
    // =========================================================================
    console.log("▶ [Test 7] Testing valid WebP upload...");

    const webpRes = await uploadFile(
      baseUrl,
      adminToken,
      VALID_WEBP_BUFFER,
      "valid-banner.webp",
      "image/webp"
    );

    assert.strictEqual(
      webpRes.status,
      201,
      `Expected status 201 for valid WebP, got ${webpRes.status}: ${JSON.stringify(webpRes.body)}`
    );
    assert.ok(webpRes.body.data?.url, "Response must include uploaded asset URL");

    console.log("  ✅ PASS: Valid WebP uploaded successfully.\n");

    // =========================================================================
    // Test 8: Valid AVIF uploads successfully (201)
    // =========================================================================
    console.log("▶ [Test 8] Testing valid AVIF upload...");

    const avifRes = await uploadFile(
      baseUrl,
      adminToken,
      VALID_AVIF_BUFFER,
      "valid-artwork.avif",
      "image/avif"
    );

    assert.strictEqual(
      avifRes.status,
      201,
      `Expected status 201 for valid AVIF, got ${avifRes.status}: ${JSON.stringify(avifRes.body)}`
    );
    assert.ok(avifRes.body.data?.url, "Response must include uploaded asset URL");

    console.log("  ✅ PASS: Valid AVIF uploaded successfully.\n");

    console.log("===============================================================================");
    console.log("🎉 ALL UPLOAD & MAGIC-BYTE SECURITY TESTS PASSED SUCCESSFULLY (8/8)");
    console.log("===============================================================================");
  } finally {
    await prisma.admin.deleteMany({ where: { email: testAdminEmail } });
    server.close();
    await prisma.$disconnect();
  }
}

runUploadSecurityTests().catch((err) => {
  console.error("❌ Upload test failed:", err);
  process.exit(1);
});
