import Razorpay from "razorpay";
import { env } from "./env";

const razorpayKeyId = env.RAZORPAY_KEY_ID || "";
const razorpayKeySecret = env.RAZORPAY_KEY_SECRET || "";
const razorpayWebhookSecret = env.RAZORPAY_WEBHOOK_SECRET || "";

/**
 * Checks whether a genuine Razorpay key pair (test or live) is configured.
 */
export const isRazorpayConfigured = Boolean(
  razorpayKeyId &&
    !razorpayKeyId.includes("placeholder") &&
    (razorpayKeyId.startsWith("rzp_test_") || razorpayKeyId.startsWith("rzp_live_")) &&
    razorpayKeySecret &&
    !razorpayKeySecret.includes("placeholder")
);

if (!isRazorpayConfigured) {
  console.warn(
    "⚠️ [Razorpay Configuration] RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing or using placeholder values. Live Razorpay API calls require valid 'rzp_test_...' credentials in your backend/.env file."
  );
} else if (razorpayKeyId.startsWith("rzp_test_")) {
  console.log("🇮🇳 [Razorpay Configuration] Razorpay client initialized in TEST mode (rzp_test_...)");
} else if (razorpayKeyId.startsWith("rzp_live_")) {
  console.log("🔒 [Razorpay Configuration] Razorpay client initialized in LIVE mode (rzp_live_...)");
}

/**
 * Razorpay SDK singleton client instance
 */
export const razorpay = new Razorpay({
  key_id: razorpayKeyId || "rzp_test_placeholder_key_id",
  key_secret: razorpayKeySecret || "placeholder_secret_key",
});

export const RAZORPAY_CONFIG = {
  keyId: razorpayKeyId,
  keySecret: razorpayKeySecret,
  webhookSecret: razorpayWebhookSecret,
  merchantVpa: env.RAZORPAY_MERCHANT_VPA || "pixelcraft@razorpay",
  isConfigured: isRazorpayConfigured,
  isTestMode: razorpayKeyId.startsWith("rzp_test_"),
};

