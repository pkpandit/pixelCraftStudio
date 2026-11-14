import Stripe from "stripe";
import { env } from "./env";

const stripeSecretKey = env.STRIPE_SECRET_KEY || "";

/**
 * Checks whether a genuine Stripe secret key (test or live) is configured.
 */
export const isStripeConfigured = Boolean(
  stripeSecretKey &&
    !stripeSecretKey.includes("placeholder") &&
    (stripeSecretKey.startsWith("sk_test_") || stripeSecretKey.startsWith("sk_live_"))
);

if (!isStripeConfigured) {
  console.warn(
    "⚠️ [Stripe Configuration] STRIPE_SECRET_KEY is either missing or using a placeholder value. Live Stripe API calls require a valid 'sk_test_...' key in your backend/.env file."
  );
} else if (stripeSecretKey.startsWith("sk_test_")) {
  console.log("💳 [Stripe Configuration] Stripe client initialized in TEST mode (sk_test_...)");
} else if (stripeSecretKey.startsWith("sk_live_")) {
  console.log("🔒 [Stripe Configuration] Stripe client initialized in LIVE mode (sk_live_...)");
}

/**
 * Stripe SDK singleton client
 */
export const stripe = new Stripe(stripeSecretKey || "sk_test_placeholder_key", {
  apiVersion: "2025-01-27.acacia" as any,
  typescript: true,
  appInfo: {
    name: "PixelCraftStudio",
    version: "1.0.0",
  },
});
