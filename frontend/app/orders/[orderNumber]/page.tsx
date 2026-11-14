"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  CheckCircle2,
  Download,
  Copy,
  Check,
  Clock,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  FileCode2,
  PackageCheck,
  HelpCircle,
  Home,
  Lock,
  Mail,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import { fetchOrderTrack, verifyOrderAccess, TrackedOrder } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";

export default function OrderTrackingPage() {
  const params = useParams();
  const searchParams = useSearchParams();

  const orderNumber = (params?.orderNumber as string) || "";
  const tokenParam = searchParams.get("token") || "";
  const isJustPurchased = searchParams.get("success") === "true";

  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [token, setToken] = useState<string>(tokenParam);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Email verification state for unauthorized requests
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);

  const loadOrder = useCallback(
    async (showRefreshSpinner = false, currentToken = token) => {
      if (!orderNumber) return;
      if (showRefreshSpinner) setIsRefreshing(true);

      try {
        const res = await fetchOrderTrack(orderNumber, { token: currentToken });
        if (res.success && res.data) {
          setOrder(res.data);
          setRequiresAuth(false);
          setAuthErrorMessage(null);
          if (res.data.orderAccessToken && res.data.orderAccessToken !== currentToken) {
            setToken(res.data.orderAccessToken);
          }
        } else if (res.requiresAuth) {
          setOrder(null);
          setRequiresAuth(true);
          setAuthErrorMessage(res.message || "Email verification required to access this order.");
        } else {
          setOrder(null);
          setRequiresAuth(false);
        }
      } catch (err) {
        console.error("Failed to load order tracking details:", err);
        setRequiresAuth(true);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [orderNumber, token]
  );

  useEffect(() => {
    let isMounted = true;
    async function initOrder() {
      if (!orderNumber) return;
      try {
        const res = await fetchOrderTrack(orderNumber, { token: tokenParam });
        if (!isMounted) return;
        if (res.success && res.data) {
          setOrder(res.data);
          setRequiresAuth(false);
          setAuthErrorMessage(null);
          if (res.data.orderAccessToken && res.data.orderAccessToken !== tokenParam) {
            setToken(res.data.orderAccessToken);
          }
        } else if (res.requiresAuth) {
          setOrder(null);
          setRequiresAuth(true);
          setAuthErrorMessage(res.message || "Email verification required to access this order.");
        } else {
          setOrder(null);
          setRequiresAuth(false);
        }
      } catch (err) {
        if (isMounted) {
          console.error("Failed to load initial order:", err);
          setRequiresAuth(true);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    initOrder();
    return () => {
      isMounted = false;
    };
  }, [orderNumber, tokenParam]);

  // When an order is awaiting Stripe webhook confirmation (PENDING), poll every 3 seconds
  const orderStatus = order?.status;
  useEffect(() => {
    if (!order || orderStatus !== "PENDING") return;

    const interval = setInterval(() => {
      loadOrder(false, token);
    }, 3000);

    return () => clearInterval(interval);
  }, [order, orderStatus, loadOrder, token]);

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationEmail.trim()) return;

    setVerifyingEmail(true);
    setAuthErrorMessage(null);

    try {
      const res = await verifyOrderAccess(orderNumber, verificationEmail.trim());
      if (res.success && res.data) {
        setOrder(res.data);
        setRequiresAuth(false);
        if (res.data.orderAccessToken) {
          setToken(res.data.orderAccessToken);
          // Persist token in browser address bar without reload
          const newUrl = `/orders/${orderNumber}?token=${encodeURIComponent(
            res.data.orderAccessToken
          )}`;
          window.history.replaceState(null, "", newUrl);
        }
      } else {
        setAuthErrorMessage(
          res.message || "Email address does not match this order. Please check and try again."
        );
      }
    } catch {
      setAuthErrorMessage("Verification failed. Please check your network connection.");
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleCopyOrderNumber = () => {
    if (!orderNumber) return;
    navigator.clipboard.writeText(orderNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen py-24 flex items-center justify-center bg-white dark:bg-[#09090B]">
        <div className="text-center space-y-4">
          <RefreshCw className="w-10 h-10 animate-spin text-indigo-500 mx-auto" />
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Verifying your order authorization...
          </p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // REQUIRE EMAIL VERIFICATION (Protected State)
  // ---------------------------------------------------------------------------
  if (requiresAuth) {
    return (
      <div className="min-h-screen py-16 sm:py-24 flex items-center justify-center bg-[#F8FAFC] dark:bg-[#09090B] px-4">
        <Card className="w-full max-w-lg p-6 sm:p-10 space-y-6 rounded-[28px] border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/90 shadow-2xl">
          <div className="text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto shadow-sm">
              <Lock className="w-7 h-7" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-white/10">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Protected Order Access</span>
            </div>

            <h1 className="font-heading text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">
              Verify Order Ownership
            </h1>

            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-sm mx-auto">
              Order details and digital downloads are protected. Please enter the email address used when placing order{" "}
              <strong className="font-mono text-zinc-900 dark:text-white">{orderNumber}</strong>.
            </p>
          </div>

          <form onSubmit={handleVerifyEmail} className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                Buyer Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={verificationEmail}
                  onChange={(e) => setVerificationEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-11 pr-4 py-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/60 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            {authErrorMessage && (
              <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authErrorMessage}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={verifyingEmail || !verificationEmail.trim()}
              size="lg"
              className="w-full rounded-full py-5 font-bold shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2"
            >
              {verifyingEmail ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Email...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify & Unlock Downloads</span>
                </>
              )}
            </Button>
          </form>

          <div className="border-t border-zinc-100 dark:border-white/5 pt-4 text-center">
            <Link
              href={`/contact?subject=${encodeURIComponent(`Need Help Accessing Order ${orderNumber}`)}`}
              className="text-xs text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 font-medium transition-colors"
            >
              Cannot find your purchase email? Contact Support →
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // ORDER NOT FOUND (404)
  // ---------------------------------------------------------------------------
  if (!order) {
    return (
      <div className="min-h-screen py-24 flex items-center justify-center bg-white dark:bg-[#09090B]">
        <Card className="max-w-md p-8 text-center space-y-5 rounded-[24px] border-zinc-200 dark:border-white/10 shadow-lg">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
            Order Not Found
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            We could not find an order matching <code className="font-mono font-bold text-indigo-500">{orderNumber}</code>. Please double check your order number or email support.
          </p>
          <div className="pt-2 flex flex-col gap-2.5">
            <Button href="/products" className="rounded-full w-full">
              Explore Products
            </Button>
            <Button href="/contact" variant="outline" className="rounded-full w-full">
              Contact Support
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const isPaid = order.status === "PAID";

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-900 dark:text-white py-12 sm:py-20">
      <Container>
        {/* Celebration Header */}
        <div className="max-w-3xl mx-auto text-center space-y-4 mb-12">
          {order.status === "PAID" && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 shadow-xs">
              <CheckCircle2 className="w-4 h-4" />
              <span>Payment Confirmed & Verified</span>
            </div>
          )}
          {order.status === "PENDING" && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25 shadow-xs">
              <Clock className="w-4 h-4 animate-pulse" />
              <span>Payment Pending Webhook Confirmation</span>
            </div>
          )}
          {order.status === "FAILED" && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25 shadow-xs">
              <ShieldAlert className="w-4 h-4" />
              <span>Payment Failed</span>
            </div>
          )}
          {order.status === "REFUNDED" && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25 shadow-xs">
              <ShieldAlert className="w-4 h-4" />
              <span>Order Refunded · Access Revoked</span>
            </div>
          )}
          {order.status === "CANCELLED" && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border border-zinc-500/25 shadow-xs">
              <AlertTriangle className="w-4 h-4" />
              <span>Order Cancelled</span>
            </div>
          )}

          <h1 className="font-heading text-3xl sm:text-5xl font-black tracking-tight text-zinc-900 dark:text-white">
            {order.status === "PAID"
              ? isJustPurchased
                ? "Thank you for your purchase!"
                : "Your Digital Download Access"
              : order.status === "FAILED"
              ? "Payment Unsuccessful"
              : order.status === "REFUNDED"
              ? "Order Refunded"
              : order.status === "CANCELLED"
              ? "Order Cancelled"
              : "Order Received — Awaiting Payment"}
          </h1>

          <p className="text-base text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto">
            {order.status === "PAID"
              ? `Your digital products are ready for download below. A receipt has also been dispatched to ${order.customer?.email}.`
              : order.status === "FAILED"
              ? "Your payment could not be completed by the card issuer or payment gateway. No funds were captured. You can retry checkout anytime."
              : order.status === "REFUNDED"
              ? "This order was refunded. Digital download access has been revoked. If you need access again, you can repurchase below."
              : order.status === "CANCELLED"
              ? "This order was cancelled. No charges were processed. You may restart checkout whenever you are ready."
              : order.paymentProvider === "razorpay"
              ? "We have registered your UPI order. As soon as your payment is confirmed by Razorpay/UPI, your download links will appear here automatically."
              : "We have registered your order. As soon as your payment is confirmed, your download links will appear here automatically."}
          </p>

          {(order.status === "FAILED" || order.status === "CANCELLED" || order.status === "REFUNDED") && (
            <div className="pt-2">
              <Button
                href={`/checkout?product=${order.items[0]?.product?.slug || ""}`}
                className="rounded-full px-6 py-2.5 font-bold"
              >
                {order.status === "FAILED"
                  ? "Retry Payment"
                  : order.status === "REFUNDED"
                  ? "Repurchase Product"
                  : "Restart Checkout"}
              </Button>
            </div>
          )}

          {/* Order Meta Pill */}
          <div className="pt-2 inline-flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-900/80 border border-zinc-200 dark:border-white/10 rounded-full px-5 py-2 shadow-xs">
            <span>Order:</span>
            <span className="font-mono font-bold text-zinc-900 dark:text-white">
              {order.orderNumber}
            </span>
            <button
              type="button"
              onClick={handleCopyOrderNumber}
              className="text-indigo-600 dark:text-indigo-400 hover:opacity-80 transition-opacity flex items-center gap-1 cursor-pointer"
              title="Copy Order Number"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-[11px] text-emerald-500 font-bold">Copied!</span>
                </>
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            <span>•</span>
            <span>{new Date(order.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Section 1: Digital Downloads Card (The Core Delivery) */}
          <Card className="p-6 sm:p-10 space-y-6 rounded-[28px] border-emerald-500/20 bg-white dark:bg-gradient-to-b dark:from-zinc-900/90 dark:to-zinc-950/90 shadow-xl dark:shadow-[0_20px_50px_-10px_rgba(0,0,0,0.8),inset_0_1px_0_0_rgba(16,185,129,0.15)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 dark:border-white/5 pb-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <PackageCheck className="w-6 h-6 text-emerald-500" />
                  <h2 className="font-heading text-xl sm:text-2xl font-black text-zinc-900 dark:text-white">
                    Digital Product Deliverables
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  Instant download links protected with secure 15-minute time-limited tokens.
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => loadOrder(true)}
                disabled={isRefreshing}
                className="rounded-full text-xs font-bold"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isRefreshing ? "animate-spin" : ""}`} />
                <span>{isPaid ? "Refresh Download Link" : "Refresh Payment Status"}</span>
              </Button>
            </div>

            {/* Items List with Download Buttons */}
            <div className="space-y-4">
              {order.items.map((item) => {
                const prod = item.product;
                const downloadLink = prod?.downloadUrl;
                const resolvedDownloadUrl = downloadLink
                  ? downloadLink.startsWith("http")
                    ? downloadLink
                    : `${(process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(
                        /\/api$/,
                        ""
                      )}${downloadLink}`
                  : null;

                return (
                  <div
                    key={item.id}
                    className="p-5 sm:p-6 rounded-[20px] border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/50 flex flex-col md:flex-row md:items-center justify-between gap-6 transition-all hover:border-indigo-500/40"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {prod?.thumbnailUrl && (
                        <div className="relative w-20 h-16 rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0 border border-zinc-200 dark:border-white/10">
                          <Image
                            src={prod.thumbnailUrl}
                            alt={prod.title || "Product"}
                            fill
                            className="object-cover"
                            sizes="80px"
                          />
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                          Production Ready Package
                        </span>
                        <h3 className="font-heading font-black text-base sm:text-lg text-zinc-900 dark:text-white truncate">
                          {prod?.title || "Digital Template"}
                        </h3>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          License: Commercial & Personal Unlimited Use
                        </p>
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="shrink-0 flex items-center gap-3">
                      {isPaid ? (
                        resolvedDownloadUrl ? (
                          <div className="flex flex-col items-end gap-1.5">
                            <a
                              href={resolvedDownloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download
                              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-lg shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                              <span>Download Package (.ZIP)</span>
                            </a>
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium flex items-center gap-1">
                              <Clock className="w-3 h-3 text-emerald-500" />
                              <span>Signed 15-min secure link</span>
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/25">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Access Granted · Link Sent via Email</span>
                          </div>
                        )
                      ) : order.status === "REFUNDED" ? (
                        <div className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25">
                          <ShieldAlert className="w-4 h-4" />
                          <span>Access Revoked (Refunded)</span>
                        </div>
                      ) : order.status === "FAILED" ? (
                        <div className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25">
                          <ShieldAlert className="w-4 h-4" />
                          <span>Payment Failed</span>
                        </div>
                      ) : order.status === "CANCELLED" ? (
                        <div className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-xs font-bold text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 border border-zinc-500/25">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Order Cancelled</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25">
                          <Clock className="w-4 h-4 animate-pulse" />
                          <span>Unlocks Upon Payment</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Start Installation Steps */}
            {isPaid && (
              <div className="rounded-[20px] p-5 sm:p-6 border border-zinc-200/80 dark:border-white/5 bg-white dark:bg-zinc-900/60 space-y-4">
                <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-zinc-900 dark:text-white flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-indigo-500" />
                  <span>3-Step Quick Start Setup</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-100 dark:border-white/5 space-y-1.5">
                    <span className="font-mono font-bold text-indigo-500">Step 1</span>
                    <p className="font-semibold text-zinc-900 dark:text-white">Unpack Archives</p>
                    <p className="text-zinc-500 dark:text-zinc-400">
                      Extract the downloaded ZIP package into your development directory.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-100 dark:border-white/5 space-y-1.5">
                    <span className="font-mono font-bold text-indigo-500">Step 2</span>
                    <p className="font-semibold text-zinc-900 dark:text-white">Install Packages</p>
                    <p className="text-zinc-500 dark:text-zinc-400">
                      Run <code className="px-1 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 font-mono text-[11px]">npm install</code> to install dependencies.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-100 dark:border-white/5 space-y-1.5">
                    <span className="font-mono font-bold text-indigo-500">Step 3</span>
                    <p className="font-semibold text-zinc-900 dark:text-white">Launch Studio</p>
                    <p className="text-zinc-500 dark:text-zinc-400">
                      Execute <code className="px-1 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 font-mono text-[11px]">npm run dev</code> and open <code className="font-mono text-[11px]">localhost:3000</code>.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* Section 2: Order Summary Receipt Card */}
          <Card className="p-6 sm:p-8 space-y-6 rounded-[24px] border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 shadow-sm">
            <h3 className="font-heading text-lg font-bold text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-white/5 pb-3">
              Order Details & Receipt
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs sm:text-sm">
              <div className="space-y-2">
                <span className="text-zinc-500 dark:text-zinc-400 uppercase text-[11px] font-bold tracking-wider block">
                  Customer Information
                </span>
                <p className="font-bold text-zinc-900 dark:text-white">{order.customer?.name}</p>
                <p className="text-zinc-600 dark:text-zinc-400">{order.customer?.email}</p>
              </div>

              <div className="space-y-2">
                <span className="text-zinc-500 dark:text-zinc-400 uppercase text-[11px] font-bold tracking-wider block">
                  Payment Method
                </span>
                <p className="font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>{order.paymentProvider?.toUpperCase() || "STRIPE"} CHECKOUT</span>
                </p>
                {order.paymentReference && (
                  <p className="font-mono text-xs text-zinc-500 truncate max-w-xs">
                    Ref: {order.paymentReference}
                  </p>
                )}
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border-t border-zinc-100 dark:border-white/5 pt-4">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="text-zinc-400 uppercase text-[11px] font-semibold">
                    <th className="pb-3">Item</th>
                    <th className="pb-3 text-center">Qty</th>
                    <th className="pb-3 text-right">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
                  {order.items.map((item) => (
                    <tr key={item.id} className="py-2.5">
                      <td className="py-3 font-semibold text-zinc-900 dark:text-white">
                        {item.product?.title || "Digital Asset"}
                      </td>
                      <td className="py-3 text-center text-zinc-600 dark:text-zinc-400">
                        {item.quantity}
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-zinc-900 dark:text-white">
                        ${Number(item.totalPrice).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-zinc-200 dark:border-white/10 font-bold text-zinc-900 dark:text-white">
                    <td colSpan={2} className="pt-4 text-base">
                      Total Paid ({order.currency})
                    </td>
                    <td className="pt-4 text-right font-heading text-lg font-black text-indigo-600 dark:text-indigo-400">
                      ${Number(order.totalAmount).toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>

          {/* Section 3: Navigation & Assistance Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>Return to Homepage</span>
            </Link>

            <div className="flex items-center gap-3">
              <Button href="/products" variant="outline" size="sm" className="rounded-full text-xs font-bold">
                Browse More Templates
              </Button>
              <Button
                href={`/contact?subject=${encodeURIComponent(`Support for Order ${order.orderNumber}`)}`}
                size="sm"
                className="rounded-full text-xs font-bold"
              >
                <HelpCircle className="w-3.5 h-3.5 mr-1.5" />
                <span>Need Support?</span>
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
