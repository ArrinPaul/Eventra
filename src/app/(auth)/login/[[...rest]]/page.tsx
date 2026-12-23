'use client';

import { SignIn } from "@clerk/nextjs";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { motion } from "framer-motion";

const AUTH_APPEARANCE = {
  elements: {
    rootBox: "w-full flex justify-center",
    card: "w-full bg-muted/30 border border-border/70 rounded-xl p-6 ring-1 ring-white/5",
    headerTitle: "text-2xl font-display font-semibold text-foreground",
    headerSubtitle: "text-muted-foreground text-sm font-medium leading-relaxed",
    socialButtonsBlockButton:
      "h-12 rounded-2xl border border-border/70 bg-background/80 hover:bg-muted transition-colors text-foreground font-semibold text-xs shadow-sm",
    socialButtonsBlockButtonText: "font-semibold text-foreground",
    dividerRow: "py-6",
    dividerLine: "bg-border/70",
    dividerText:
      "text-xs font-semibold text-muted-foreground/60 px-4 bg-transparent",
    formFieldLabel:
      "text-xs font-semibold text-muted-foreground mb-2 ml-1",
    formFieldInput:
      "h-12 rounded-2xl border border-border/60 bg-background/80 focus:bg-background focus:ring-4 focus:ring-primary/10 focus:border-primary/60 transition-colors text-foreground px-5 text-sm font-medium",
    formButtonPrimary:
      "h-12 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-semibold text-xs shadow-notion-soft",
    footerActionText: "text-muted-foreground font-semibold text-xs",
    footerActionLink:
      "text-primary font-semibold hover:text-primary/80 transition-colors text-xs ml-2",
    identityPreviewText: "text-foreground font-semibold",
    identityPreviewEditButton: "text-primary",
    formResendCodeLink: "text-primary font-semibold text-xs",
    otpCodeFieldInput:
      "rounded-2xl border border-border/60 bg-background/80 text-foreground focus:border-primary/60 focus:ring-4 focus:ring-primary/10",
  },
};

export default function LoginPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground grid place-items-center p-6">
      {/* BACKGROUND ELEMENTS */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-primary/20" />
        <div className="absolute -bottom-48 right-[-5%] h-[520px] w-[520px] rounded-full bg-muted" />
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(rgba(148,163,184,0.35) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 w-full max-w-[480px] flex flex-col items-center gap-8"
      >
        <Link href="/" className="flex flex-col items-center gap-4 group transition-transform">
          <Logo iconClassName="w-12 h-12" />
          <span className="font-display font-semibold text-h1">Eventra</span>
        </Link>

        <div className="w-full flex justify-center">
           <SignIn 
             path="/login" 
             appearance={AUTH_APPEARANCE} 
           />
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-3 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors group"
        >
          <ArrowLeft className="h-4 w-4 transition-transform" />
          Return to home
        </Link>

        <div className="flex gap-8 text-xs font-semibold text-muted-foreground/60">
          <span className="flex items-center gap-2">
            <div className="w-1 h-1 rounded-full bg-data-positive" />
            Core_Node_v0.1
          </span>
          <span>AES-256 encrypted</span>
        </div>
      </motion.div>
    </div>
  );
}
