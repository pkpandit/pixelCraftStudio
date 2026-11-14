"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ShieldCheck,
  Lock,
  AlertCircle,
  CreditCard,
  ArrowLeft,
  Loader2,
  Zap,
  CheckCircle2,
  Sparkles,
  QrCode,
  Smartphone,
  ExternalLink,
  Clock,
  RefreshCw,
  Download,
} from "lucide-react";
import type { DigitalProduct } from "@/lib/types";
import {
  fetchProductBySlug,
  fetchProducts,
  createStripeCheckoutSession,
  createRazorpayCheckout,
  fetchOrderTrack,
  RazorpayCheckoutResult,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";

export function CheckoutView() {
  const searchParams = useSearchParams();
  const productSlug = searchParams.get("product") || "";
  const isCancelled = searchParams.get("cancelled") === "true";

  const [product, setProduct] = useState<DigitalProduct | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(true);

  // Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"stripe" | "razorpay_upi">("stripe");
  const [razorpayData, setRazorpayData] = useState<RazorpayCheckoutResult | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<"PENDING" | "PAID" | "FAILED" | "EXPIRED">("PENDING");
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusFeedbackMessage, setStatusFeedbackMessage] = useState<string | null>(null);

  const checkPaymentStatus = useCallback(
    async (isAutoPoll = false) => {
      if (!razorpayData) return;
      if (!isAutoPoll) {
        setIsCheckingStatus(true);
        setStatusFeedbackMessage(null);
      }

      try {
        const res = await fetchOrderTrack(razorpayData.orderNumber, {
          token: razorpayData.orderAccessToken,
        });

        if (res.success && res.data) {
          const currentStatus = res.data.status;
          if (currentStatus === "PAID") {
            setPaymentStatus("PAID");
            setStatusFeedbackMessage("Payment verified successfully! Your digital products are unlocked.");
          } else if (currentStatus === "FAILED") {
            setPaymentStatus("FAILED");
            setStatusFeedbackMessage("Payment failed or was declined. You can generate a new QR code to try again.");
          } else if (currentStatus === "CANCELLED") {
            setPaymentStatus("EXPIRED");
            setStatusFeedbackMessage("Payment session was cancelled. Please generate a new QR code.");
          } else {
            setPaymentStatus("PENDING");
            if (!isAutoPoll) {
              setStatusFeedbackMessage("Payment is still pending. Once you approve the transaction in your UPI app, it will update automatically.");
            }
          }
        }
      } catch {
        if (!isAutoPoll) {
          setStatusFeedbackMessage("Could not check payment status. Please verify your connection.");
        }
      } finally {
        if (!isAutoPoll) setIsCheckingStatus(false);
      }
    },
    [razorpayData]
  );

  // Safe automated polling when waiting for UPI confirmation
  useEffect(() => {
    if (!razorpayData || paymentStatus === "PAID" || paymentStatus === "FAILED" || paymentStatus === "EXPIRED") {
      return;
    }

    let pollCount = 0;
    const maxPolls = 60; // 60 * 4s = 4 minutes safe polling window
    const interval = setInterval(() => {
      pollCount++;
      if (pollCount > maxPolls) {
        clearInterval(interval);
        setPaymentStatus("EXPIRED");
        setStatusFeedbackMessage("Payment session timed out. You may generate a fresh QR code.");
        return;
      }
      checkPaymentStatus(true);
    }, 4000);

    return () => clearInterval(interval);
  }, [razorpayData, paymentStatus, checkPaymentStatus]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadProduct() {
      try {
        if (!productSlug) {
          const allProducts = await fetchProducts();
          if (isMounted) {
            setProduct(allProducts[0] || null);
            setLoadingProduct(false);
          }
          return;
        }

        const p = await fetchProductBySlug(productSlug);
        if (isMounted) {
          setProduct(p || null);
          setLoadingProduct(false);
        }
      } catch {
        if (isMounted) {
          setProduct(null);
          setLoadingProduct(false);
        }
      }
    }

    loadProduct();
    return () => {
      isMounted = false;
    };
  }, [productSlug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!product) {
      setErrorMessage("Please select a valid product to purchase.");
      return;
    }

    if (!name.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (paymentMethod === "stripe") {
        // Create Stripe Checkout Session directly
        const sessionRes = await createStripeCheckoutSession({
          customer: {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim() || undefined,
          },
          items: [
            {
              productId: product.id || product.slug,
              quantity: 1,
            },
          ],
        });

        if (!sessionRes.success || !sessionRes.data?.url) {
          setErrorMessage(
            sessionRes.message || "Failed to initialize Stripe checkout. Please try again."
          );
          setIsSubmitting(false);
          return;
        }

        // Redirect customer to the Stripe Hosted Checkout URL
        window.location.href = sessionRes.data.url;
      } else {
        // Create Razorpay UPI QR Checkout
        const upiRes = await createRazorpayCheckout({
          customer: {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim() || undefined,
          },
          items: [
            {
              productId: product.id || product.slug,
              quantity: 1,
            },
          ],
        });

        if (!upiRes.success || !upiRes.data) {
          setErrorMessage(
            upiRes.message || "Failed to initialize Razorpay UPI checkout. Please try again."
          );
          setIsSubmitting(false);
          return;
        }

        setRazorpayData(upiRes.data);
        setPaymentStatus("PENDING");
        setStatusFeedbackMessage(null);
        setIsSubmitting(false);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected error occurred during checkout."
      );
      setIsSubmitting(false);
    }
  };

  if (loadingProduct) {
    return (
      <div className="min-h-screen py-24 flex items-center justify-center bg-white dark:bg-[#09090B]">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-indigo-500 mx-auto" />
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Preparing your secure checkout...
          </p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen py-24 flex items-center justify-center bg-white dark:bg-[#09090B]">
        <Card className="max-w-md p-8 text-center space-y-5 border-zinc-200 dark:border-white/10">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Product Not Found</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            The digital template you requested could not be located.
          </p>
          <Button href="/products" className="rounded-full w-full">
            Browse All Products
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-900 dark:text-white py-12 sm:py-20">
      <Container>
        {/* Navigation Breadcrumb */}
        <div className="mb-8">
          <Link
            href={`/products/${product.slug}`}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {product.title}</span>
          </Link>
        </div>

        {/* Page Header */}
        <div className="mb-10 text-center sm:text-left space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <Lock className="w-3 h-3" />
            <span>256-Bit SSL Encrypted Checkout</span>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-zinc-900 dark:text-white">
            Instant Digital Checkout
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-xl">
            Complete your order to immediately download source code, Figma assets, and your commercial license.
          </p>
        </div>

        {/* Checkout Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Checkout Form */}
          <div className="lg:col-span-7 space-y-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Step 1: Customer Information */}
              <Card className="p-6 sm:p-8 space-y-5 rounded-[24px] border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 shadow-sm">
                <div className="flex items-center gap-3 border-b border-zinc-100 dark:border-white/5 pb-4">
                  <div className="w-8 h-8 rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-sm">
                    1
                  </div>
                  <div>
                    <h2 className="font-heading text-lg font-bold text-zinc-900 dark:text-white">
                      Customer Information
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Where should we send your receipt and download access?
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jane Doe"
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/50 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jane@example.com"
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/50 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 block">
                      Download links will be permanently associated with this email.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Phone Number (Optional)
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (555) 000-0000"
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/50 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>
              </Card>

              {/* Step 2: Payment Details */}
              <Card className="p-6 sm:p-8 space-y-5 rounded-[24px] border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 shadow-sm">
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-white/5 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-sm">
                      2
                    </div>
                    <div>
                      <h2 className="font-heading text-lg font-bold text-zinc-900 dark:text-white">
                        Payment Method
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Choose your preferred secure payment method.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                    {paymentMethod === "stripe" ? "Stripe Checkout" : "Razorpay UPI"}
                  </span>
                </div>

                {/* Payment Option Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod("stripe");
                      setRazorpayData(null);
                    }}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                      paymentMethod === "stripe"
                        ? "border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/20 ring-2 ring-indigo-500/30"
                        : "border-zinc-200 dark:border-white/10 bg-zinc-50/50 dark:bg-zinc-950/30 hover:border-zinc-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <CreditCard className={`w-5 h-5 ${paymentMethod === "stripe" ? "text-indigo-500" : "text-zinc-400"}`} />
                      <span className="text-[10px] uppercase font-bold text-zinc-400">International</span>
                    </div>
                    <div className="font-heading font-bold text-sm text-zinc-900 dark:text-white">
                      Card / Global
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Visa, MC, Amex, Apple Pay
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod("razorpay_upi");
                    }}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                      paymentMethod === "razorpay_upi"
                        ? "border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/20 ring-2 ring-emerald-500/30"
                        : "border-zinc-200 dark:border-white/10 bg-zinc-50/50 dark:bg-zinc-950/30 hover:border-zinc-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <QrCode className={`w-5 h-5 ${paymentMethod === "razorpay_upi" ? "text-emerald-500" : "text-zinc-400"}`} />
                      <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        🇮🇳 India UPI
                      </span>
                    </div>
                    <div className="font-heading font-bold text-sm text-zinc-900 dark:text-white">
                      UPI QR Code
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      GPay, PhonePe, Paytm, BHIM
                    </div>
                  </button>
                </div>

                {/* Payment Option Details */}
                {paymentMethod === "stripe" ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <CreditCard className="w-5 h-5 text-indigo-500" />
                        <div>
                          <span className="text-xs font-bold text-zinc-900 dark:text-white block">
                            Official Stripe Hosted Checkout
                          </span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Credit/Debit Cards, Apple Pay, Google Pay & local payment methods
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-zinc-500">
                        <span>Visa</span>
                        <span>•</span>
                        <span>MC</span>
                        <span>•</span>
                        <span>Amex</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/40 text-xs text-zinc-600 dark:text-zinc-400 space-y-2">
                      <div className="flex items-center gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                        <Lock className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Encrypted Payment Processing</span>
                      </div>
                      <p className="leading-relaxed">
                        You will be redirected to Stripe’s secure, PCI-DSS Level 1 compliant checkout page to complete your payment with end-to-end 256-bit encryption.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {!razorpayData ? (
                      <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <QrCode className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-xs font-bold text-zinc-900 dark:text-white">
                              Direct UPI QR Payment
                            </span>
                          </div>
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            ₹{Math.round(Number(product.price) * 85)} INR
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          Scan the generated QR code using any UPI app on your phone (Google Pay, PhonePe, Paytm, BHIM, Cred, etc.) or click the mobile payment link to pay directly.
                        </p>
                      </div>
                    ) : (
                      <div className="p-6 rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/5 text-center space-y-4">
                        {/* Status Header Badge */}
                        <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                            <span>Order #{razorpayData.orderNumber}</span>
                          </div>

                          {paymentStatus === "PENDING" && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-400">
                              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                              <span>Awaiting UPI Payment</span>
                            </div>
                          )}

                          {paymentStatus === "PAID" && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500 text-white shadow-xs">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Paid & Verified</span>
                            </div>
                          )}

                          {paymentStatus === "FAILED" && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-600 dark:text-rose-400">
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span>Payment Failed</span>
                            </div>
                          )}

                          {paymentStatus === "EXPIRED" && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-500/20 text-zinc-600 dark:text-zinc-400">
                              <Clock className="w-3.5 h-3.5" />
                              <span>QR Expired</span>
                            </div>
                          )}
                        </div>

                        {/* State 1: PAID */}
                        {paymentStatus === "PAID" ? (
                          <div className="py-6 space-y-4">
                            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
                              <CheckCircle2 className="w-10 h-10" />
                            </div>
                            <h3 className="font-heading text-xl sm:text-2xl font-black text-zinc-900 dark:text-white">
                              Payment Confirmed!
                            </h3>
                            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 max-w-sm mx-auto">
                              Your UPI payment of ₹{razorpayData.amount} INR has been verified. Your download access and license are ready!
                            </p>
                            <Button
                              href={`/orders/${razorpayData.orderNumber}?token=${encodeURIComponent(razorpayData.orderAccessToken)}`}
                              className="w-full rounded-full py-5 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/25"
                            >
                              <Download className="w-4 h-4 mr-2" />
                              <span>Download Your Files & Receipt</span>
                            </Button>
                          </div>
                        ) : paymentStatus === "FAILED" ? (
                          /* State 2: FAILED */
                          <div className="py-6 space-y-4">
                            <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                              <AlertCircle className="w-10 h-10" />
                            </div>
                            <h3 className="font-heading text-xl font-bold text-zinc-900 dark:text-white">
                              Payment Could Not Be Completed
                            </h3>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-sm mx-auto">
                              The payment was declined by your UPI app or failed. No money was charged.
                            </p>
                            <Button
                              type="button"
                              onClick={() => {
                                setRazorpayData(null);
                                setPaymentStatus("PENDING");
                                setStatusFeedbackMessage(null);
                              }}
                              className="w-full rounded-full py-5 text-sm font-bold"
                            >
                              <RefreshCw className="w-4 h-4 mr-2" />
                              <span>Generate New QR Code</span>
                            </Button>
                          </div>
                        ) : paymentStatus === "EXPIRED" ? (
                          /* State 3: EXPIRED */
                          <div className="py-6 space-y-4">
                            <div className="w-16 h-16 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                              <Clock className="w-10 h-10" />
                            </div>
                            <h3 className="font-heading text-xl font-bold text-zinc-900 dark:text-white">
                              Payment Session Expired
                            </h3>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-sm mx-auto">
                              The QR code session timed out for your security. Please generate a fresh code to complete your order.
                            </p>
                            <Button
                              type="button"
                              onClick={() => {
                                setRazorpayData(null);
                                setPaymentStatus("PENDING");
                                setStatusFeedbackMessage(null);
                              }}
                              className="w-full rounded-full py-5 text-sm font-bold"
                            >
                              <RefreshCw className="w-4 h-4 mr-2" />
                              <span>Generate Fresh QR Code</span>
                            </Button>
                          </div>
                        ) : (
                          /* State 4: PENDING (Default QR display) */
                          <>
                            {/* QR Code Image Frame */}
                            <div className="relative mx-auto w-56 h-56 rounded-2xl bg-white p-3 shadow-md border border-zinc-200 dark:border-white/20 flex items-center justify-center">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={razorpayData.qrCodeUrl}
                                alt="Scan UPI QR Code"
                                className="w-full h-full object-contain"
                              />
                            </div>

                            {/* Amount & Payee */}
                            <div>
                              <div className="text-2xl font-black font-heading text-zinc-900 dark:text-white">
                                ₹{razorpayData.amount} <span className="text-sm font-semibold text-zinc-500">INR</span>
                              </div>
                              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                                Payee: <strong className="text-zinc-900 dark:text-white">PixelCraft Studio</strong>
                              </p>
                            </div>

                            {/* Payment Instructions */}
                            <div className="text-left text-xs bg-white/70 dark:bg-zinc-950/60 p-3.5 rounded-xl border border-zinc-200/80 dark:border-white/10 space-y-1.5">
                              <div className="font-bold text-zinc-800 dark:text-zinc-200 text-[11px] uppercase tracking-wider mb-1">
                                Quick Instructions:
                              </div>
                              <div className="flex items-start gap-2 text-zinc-600 dark:text-zinc-300">
                                <span className="font-bold text-indigo-500">1.</span>
                                <span>Open Google Pay, PhonePe, Paytm, or BHIM.</span>
                              </div>
                              <div className="flex items-start gap-2 text-zinc-600 dark:text-zinc-300">
                                <span className="font-bold text-indigo-500">2.</span>
                                <span>Scan the QR code above or tap mobile button.</span>
                              </div>
                              <div className="flex items-start gap-2 text-zinc-600 dark:text-zinc-300">
                                <span className="font-bold text-indigo-500">3.</span>
                                <span>Authorize payment; downloads unlock instantly.</span>
                              </div>
                            </div>

                            {/* Mobile Clickable UPI Intent Button */}
                            <div className="space-y-2 pt-1">
                              <a
                                href={razorpayData.upiDeepLink}
                                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors shadow-lg shadow-emerald-500/20"
                              >
                                <Smartphone className="w-4 h-4" />
                                <span>Pay with UPI App (Mobile)</span>
                              </a>

                              {razorpayData.paymentUrl && (
                                <a
                                  href={razorpayData.paymentUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs text-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 underline font-medium pt-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>Open Razorpay payment page</span>
                                </a>
                              )}
                            </div>

                            {/* Status Feedback Notice if present */}
                            {statusFeedbackMessage && (
                              <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-300">
                                {statusFeedbackMessage}
                              </div>
                            )}

                            {/* Action Buttons: Check Status & Complete */}
                            <div className="pt-2 border-t border-emerald-500/20 space-y-2.5">
                              <Button
                                type="button"
                                onClick={() => checkPaymentStatus(false)}
                                disabled={isCheckingStatus}
                                className="w-full rounded-full py-5 text-sm font-bold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-900 cursor-pointer"
                              >
                                {isCheckingStatus ? (
                                  <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    <span>Verifying Payment Status...</span>
                                  </>
                                ) : (
                                  <>
                                    <RefreshCw className="w-4 h-4 mr-2" />
                                    <span>Check Payment Status</span>
                                  </>
                                )}
                              </Button>

                              <Link
                                href={`/orders/${razorpayData.orderNumber}?token=${encodeURIComponent(razorpayData.orderAccessToken)}`}
                                className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-white font-medium"
                              >
                                <span>I have completed the payment →</span>
                              </Link>

                              <div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRazorpayData(null);
                                    setPaymentStatus("PENDING");
                                    setStatusFeedbackMessage(null);
                                  }}
                                  className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 underline cursor-pointer"
                                >
                                  Cancel / Choose another payment method
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Immediate digital file downloads and license receipt issued upon payment confirmation.</span>
                </div>
              </Card>

              {/* Cancelled Checkout Notice */}
              {isCancelled && !errorMessage && (
                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs sm:text-sm font-semibold flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Your checkout session was cancelled. No charges were made. You may complete your order below whenever you are ready.</span>
                </div>
              )}

              {/* Error Message Box */}
              {errorMessage && (
                <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs sm:text-sm font-semibold flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Submit Button (only when QR is not yet active) */}
              {!razorpayData && (
                <div className="space-y-3">
                  <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="w-full rounded-full py-6 font-bold text-base shadow-xl shadow-indigo-500/25 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>
                          {paymentMethod === "stripe"
                            ? "Redirecting to Secure Stripe Checkout..."
                            : "Generating UPI QR Code..."}
                        </span>
                      </>
                    ) : paymentMethod === "stripe" ? (
                      <>
                        <Zap className="w-5 h-5" />
                        <span>Pay ${product.price} & Download Instantly</span>
                      </>
                    ) : (
                      <>
                        <QrCode className="w-5 h-5" />
                        <span>Generate UPI QR Code (₹{Math.round(Number(product.price) * 85)})</span>
                      </>
                    )}
                  </Button>

                  <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
                    By clicking &quot;Pay & Download Instantly&quot;, you agree to the{" "}
                    <Link href="/terms" className="underline hover:text-zinc-900 dark:hover:text-white">
                      License Terms
                    </Link>{" "}
                    and{" "}
                    <Link href="/refund-policy" className="underline hover:text-zinc-900 dark:hover:text-white">
                      Refund Policy
                    </Link>
                    .
                  </p>
                </div>
              )}
            </form>
          </div>

          {/* Right Column: Order Summary Card */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="p-6 sm:p-8 space-y-6 rounded-[24px] border-zinc-200 dark:border-white/10 bg-white dark:bg-gradient-to-b dark:from-zinc-900/90 dark:to-zinc-950/90 shadow-md">
              <h2 className="font-heading text-lg font-bold text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-white/5 pb-3">
                Order Summary
              </h2>

              {/* Product Preview */}
              <div className="flex gap-4 items-center">
                <div className="relative w-20 h-16 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 shrink-0 border border-zinc-200 dark:border-white/10">
                  <Image
                    src={product.thumbnail}
                    alt={product.title}
                    fill
                    className="object-cover"
                    sizes="80px"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {product.productType}
                  </span>
                  <h3 className="font-heading font-black text-sm sm:text-base text-zinc-900 dark:text-white truncate">
                    {product.title}
                  </h3>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {product.category}
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-heading font-black text-base text-zinc-900 dark:text-white">
                    ${product.price}
                  </span>
                  {product.originalPrice && (
                    <span className="text-xs text-zinc-400 line-through block">
                      ${product.originalPrice}
                    </span>
                  )}
                </div>
              </div>

              {/* Price Calculation */}
              <div className="space-y-2.5 border-t border-b border-zinc-100 dark:border-white/5 py-4 text-xs sm:text-sm">
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Subtotal</span>
                  <span className="font-semibold text-zinc-900 dark:text-white">${product.price}</span>
                </div>
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Digital Delivery</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                    Free / Instant
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Taxes (Included)</span>
                  <span className="font-semibold text-zinc-900 dark:text-white">$0.00</span>
                </div>
                <div className="flex justify-between text-base font-black text-zinc-900 dark:text-white pt-2 border-t border-zinc-100 dark:border-white/5">
                  <span>Total Due</span>
                  <span className="font-heading text-xl text-indigo-600 dark:text-indigo-400">
                    ${product.price}
                  </span>
                </div>
              </div>

              {/* What You Receive */}
              <div className="space-y-3 pt-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  What is included in this package:
                </h3>
                <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Complete, unminified source code & repository files</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Figma components & high-resolution visual assets</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Commercial use license for unlimited client projects</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Lifetime free updates & bug fixes</span>
                  </li>
                </ul>
              </div>

              {/* 100% Satisfaction Guarantee */}
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/80 dark:border-white/5 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-zinc-900 dark:text-white block">
                    Instant Download Guarantee
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block leading-relaxed">
                    Once payment completes, your digital package is unlocked immediately on your order confirmation page.
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </Container>
    </div>
  );
}
