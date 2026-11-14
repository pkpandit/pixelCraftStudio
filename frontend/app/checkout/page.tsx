import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutView } from "./components/checkout-view";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Secure Digital Checkout | pixelCraftStudio",
  description:
    "Complete your digital product order and get instant access to production-ready Next.js templates, UI kits, and source code.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen py-24 flex items-center justify-center bg-white dark:bg-[#09090B]">
          <div className="text-center space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-indigo-500 mx-auto" />
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
              Loading secure checkout...
            </p>
          </div>
        </div>
      }
    >
      <CheckoutView />
    </Suspense>
  );
}
