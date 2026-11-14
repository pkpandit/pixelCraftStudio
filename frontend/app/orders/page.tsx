"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  Mail,
  FileText,
  ShieldCheck,
  Search,
  RefreshCw,
  AlertCircle,
  PackageCheck,
  ArrowLeft,
} from "lucide-react";
import { lookupOrder } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";

export default function OrderLookupPage() {
  const router = useRouter();

  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedOrder = orderNumber.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedOrder) {
      setErrorMessage("Please enter your order number (e.g., PCS-...)");
      return;
    }

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMessage("Please enter a valid customer email address.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await lookupOrder(trimmedOrder, trimmedEmail);

      if (res.success && res.data) {
        const token = res.data.orderAccessToken;
        const redirectUrl = token
          ? `/orders/${encodeURIComponent(res.data.orderNumber)}?token=${encodeURIComponent(token)}`
          : `/orders/${encodeURIComponent(res.data.orderNumber)}`;

        router.push(redirectUrl);
      } else {
        setErrorMessage(
          res.message ||
            "Order number and email combination could not be verified. Please check your purchase receipt and try again."
        );
        setIsSubmitting(false);
      }
    } catch {
      setErrorMessage("Verification failed due to a network connection issue. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-900 dark:text-white py-12 sm:py-20 flex items-center justify-center">
      <Container>
        <div className="max-w-lg mx-auto">
          {/* Back link */}
          <div className="mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </Link>
          </div>

          <Card className="p-6 sm:p-10 space-y-6 rounded-[28px] border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/90 shadow-2xl">
            <div className="text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto shadow-sm">
                <PackageCheck className="w-7 h-7" />
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-white/10">
                <Lock className="w-3.5 h-3.5 text-indigo-500" />
                <span>Authorized Order Tracking</span>
              </div>

              <h1 className="font-heading text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">
                Track Your Order
              </h1>

              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-sm mx-auto">
                Enter your order number and the buyer email used at checkout to access your receipt and digital downloads.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 pt-2">
              {/* Order Number Field */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Order Number *
                </label>
                <div className="relative">
                  <FileText className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="PCS-XXXXX-XXXX"
                    className="w-full pl-11 pr-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/60 text-sm font-mono text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors uppercase"
                  />
                </div>
              </div>

              {/* Email Address Field */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Buyer Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pl-11 pr-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/60 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 block">
                  Must match the exact email entered during checkout.
                </span>
              </div>

              {/* Error Message */}
              {errorMessage && (
                <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isSubmitting || !orderNumber.trim() || !email.trim()}
                size="lg"
                className="w-full rounded-full py-5 font-bold shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying Authorization...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Verify & View Downloads</span>
                  </>
                )}
              </Button>
            </form>

            <div className="border-t border-zinc-100 dark:border-white/5 pt-4 text-center space-y-2">
              <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Protected by 256-bit cryptographic token authentication</span>
              </div>
              <div>
                <Link
                  href="/contact"
                  className="text-xs text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 font-medium transition-colors"
                >
                  Need assistance finding your order? Contact Support →
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </Container>
    </div>
  );
}

