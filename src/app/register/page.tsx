"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth-store";
import { motion } from "framer-motion";
import { Lock, Mail, User, ArrowRight } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, confirmPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }

      setUser(data.user);
      router.push("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#050505] overflow-hidden p-4 sm:p-8">
      {/* Dynamic Background */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/background_creation.jpeg"
          alt="Background"
          fill
          className="object-cover opacity-20 mix-blend-luminosity scale-105 filter grayscale-[50%]"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#050505] via-[#050505]/80 to-[#050505]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-5xl relative z-10 flex flex-col lg:flex-row-reverse rounded-[24px] sm:rounded-[32px] overflow-hidden border border-white/[0.06] bg-black/40 backdrop-blur-3xl shadow-2xl min-h-[650px]"
      >
        {/* Right Side (visually Left Side in reverse layout for variety): Branding & Visuals */}
        <div className="hidden lg:flex flex-col justify-between w-[55%] p-14 relative overflow-hidden bg-gradient-to-bl from-white/[0.02] to-transparent border-l border-white/[0.04]">
          <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-zinc-500/10 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute top-0 left-0 w-96 h-96 bg-violet-500/10 rounded-full blur-[120px] pointer-events-none" />
          
          <div className="relative z-10 ml-auto text-right">
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center shadow-lg border border-white/10 mb-10 ml-auto"
            >
              <span className="text-xl font-black text-white font-mono leading-none">S</span>
            </motion.div>
            
            <motion.h1 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4, duration: 0.8 }}
              className="text-5xl font-semibold text-white tracking-tight leading-[1.15] mb-5"
            >
              Join the <br />
              <span className="text-zinc-400">
                Creator Elite.
              </span>
            </motion.h1>
            
            <motion.p 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5, duration: 0.8 }}
              className="text-zinc-500 text-lg max-w-md ml-auto font-light leading-relaxed"
            >
              Create your Studio account and unlock the full potential of AI-driven video production.
            </motion.p>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.8 }}
            className="relative z-10 flex flex-row-reverse items-center gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/[0.05] w-fit ml-auto"
          >
            <div className="flex flex-row-reverse -space-x-2 space-x-reverse">
              <div className="w-8 h-8 rounded-full border border-black bg-zinc-800" />
              <div className="w-8 h-8 rounded-full border border-black bg-zinc-700" />
              <div className="w-8 h-8 rounded-full border border-black bg-zinc-600" />
            </div>
            <div className="text-xs text-zinc-500 leading-tight text-right">
              <span className="text-zinc-300 font-medium block">Unleash Creativity</span>
              Start your journey today
            </div>
          </motion.div>
        </div>

        {/* Left Side (Form Area) */}
        <div className="w-full lg:w-[45%] p-8 sm:p-12 flex flex-col justify-center relative bg-[#0a0a0a]/80">
          <div className="w-full max-w-sm mx-auto relative z-10">
            <div className="mb-8 lg:mb-10 text-center lg:text-left">
              <div className="lg:hidden w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 mx-auto mb-6">
                <span className="text-xl font-black text-white font-mono leading-none">S</span>
              </div>
              <h2 className="text-2xl font-semibold text-zinc-100 tracking-tight mb-2">Create Account</h2>
              <p className="text-zinc-500 text-sm">Join Studio to start creating</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-3 text-xs text-red-400 bg-red-500/10 rounded-lg border border-red-500/20 flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                  {error}
                </motion.div>
              )}

              <div className="space-y-1.5 group">
                <label className="block text-[11px] font-medium text-zinc-500 uppercase tracking-wider ml-1 transition-colors">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 w-4 h-4 text-zinc-600 transition-colors" />
                  <input
                    type="text"
                    placeholder="Your Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="flex h-10 w-full rounded-lg border border-white/10 bg-white/[0.02] pl-10 pr-4 py-2 text-sm text-zinc-200 placeholder:text-zinc-700 focus:outline-none focus:ring-1 focus:ring-white/20 focus:border-white/20 focus:bg-white/[0.04] transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5 group">
                <label className="block text-[11px] font-medium text-zinc-500 uppercase tracking-wider ml-1 transition-colors">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-4 h-4 text-zinc-600 transition-colors" />
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="flex h-10 w-full rounded-lg border border-white/10 bg-white/[0.02] pl-10 pr-4 py-2 text-sm text-zinc-200 placeholder:text-zinc-700 focus:outline-none focus:ring-1 focus:ring-white/20 focus:border-white/20 focus:bg-white/[0.04] transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5 group">
                <label className="block text-[11px] font-medium text-zinc-500 uppercase tracking-wider ml-1 transition-colors">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-zinc-600 transition-colors" />
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="flex h-10 w-full rounded-lg border border-white/10 bg-white/[0.02] pl-10 pr-4 py-2 text-sm text-zinc-200 placeholder:text-zinc-700 focus:outline-none focus:ring-1 focus:ring-white/20 focus:border-white/20 focus:bg-white/[0.04] transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5 group">
                <label className="block text-[11px] font-medium text-zinc-500 uppercase tracking-wider ml-1 transition-colors">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-zinc-600 transition-colors" />
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="flex h-10 w-full rounded-lg border border-white/10 bg-white/[0.02] pl-10 pr-4 py-2 text-sm text-zinc-200 placeholder:text-zinc-700 focus:outline-none focus:ring-1 focus:ring-white/20 focus:border-white/20 focus:bg-white/[0.04] transition-all"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full mt-2 h-10 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg transition-all text-sm flex items-center justify-center gap-2" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    Creating account...
                  </>
                ) : (
                  <>
                    Create Account
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-white/[0.05]" />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase tracking-wider font-medium">
                <span className="bg-[#0a0a0a] px-3 text-zinc-600">Or register with</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className="flex items-center justify-center gap-2 h-10 rounded-lg border border-white/[0.05] bg-white/[0.01] text-zinc-400 hover:bg-white/[0.05] hover:text-white transition-all text-xs font-medium cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="21.17" y1="8" x2="12" y2="8"/><line x1="3.95" y1="6.06" x2="8.54" y2="14"/><line x1="10.88" y1="21.94" x2="15.46" y2="14"/></svg>
                Google
              </button>
              <button
                type="button"
                className="flex items-center justify-center gap-2 h-10 rounded-lg border border-white/[0.05] bg-white/[0.01] text-zinc-400 hover:bg-white/[0.05] hover:text-white transition-all text-xs font-medium cursor-pointer"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.646.64.699 1.026 1.592 1.026 2.683 0 3.842-2.337 4.687-4.565 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.577.688.479C19.138 20.162 22 16.418 22 12c0-5.523-4.477-10-10-10z"/></svg>
                GitHub
              </button>
            </div>

            <div className="mt-8 text-center">
              <p className="text-zinc-500 text-xs">
                Already have an account?{" "}
                <Link href="/login" className="text-zinc-300 hover:text-white transition-colors underline decoration-white/20 underline-offset-4">
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
