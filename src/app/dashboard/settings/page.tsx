"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/stores/auth-store";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  User,
  Key,
  CreditCard,
  Eye,
  EyeOff,
  Coins,
  Settings,
  Download,
  Plug
} from "lucide-react";

export default function SettingsPage() {
  const { user, setUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState("profile");
  
  
  const [profileName, setProfileName] = useState(user?.name || "");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  interface CreditTxn {
    id: string;
    amount: number;
    type: "DEBIT" | "CREDIT" | "REFUND";
    reason: string;
    projectId?: string | null;
    balanceAfter: number;
    createdAt: string;
  }
  const [transactions, setTransactions] = useState<CreditTxn[]>([]);
  const [creditSummary, setCreditSummary] = useState<{
    totalSpent: number;
    totalRefunded: number;
    totalCredited: number;
    transactionCount: number;
  } | null>(null);
  const [loadingCredits, setLoadingCredits] = useState(false);
  
  
  const [elevenLabsKey, setElevenLabsKey] = useState("");
  const [openAIKey, setOpenAIKey] = useState("");
  const [renderNodeUrl, setRenderNodeUrl] = useState("https://render.studio.hetzner.internal");
  const [showElevenKey, setShowElevenKey] = useState(false);
  const [showOpenAIKey, setShowOpenAIKey] = useState(false);
  const [apiKeysMessage, setApiKeysMessage] = useState("");

  
  useEffect(() => {
    if (user?.name) {
      setProfileName(user.name);
    }
  }, [user]);

  
  useEffect(() => {
    const elKey = localStorage.getItem("studio_elevenlabs_key") || "";
    const oaiKey = localStorage.getItem("studio_openai_key") || "";
    const nodeUrl = localStorage.getItem("studio_render_node_url") || "https://render.studio.hetzner.internal";
    setElevenLabsKey(elKey);
    setOpenAIKey(oaiKey);
    setRenderNodeUrl(nodeUrl);
  }, []);

  useEffect(() => {
    if (activeTab !== "billing") return;
    let cancelled = false;
    setLoadingCredits(true);
    fetch("/api/credits?limit=25")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setTransactions(data.transactions || []);
          setCreditSummary(data.summary || null);
        }
      })
      .catch((err) => console.error("Failed to fetch credit ledger:", err))
      .finally(() => {
        if (!cancelled) setLoadingCredits(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage("");
    setProfileError("");
    if (!profileName.trim()) {
      setProfileError("Name cannot be empty");
      return;
    }

    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileError(data.error || "Failed to update profile");
        return;
      }
      if (data.user) {
        setUser(data.user);
      }
      setProfileMessage("Profile updated successfully");
      setTimeout(() => setProfileMessage(""), 3000);
    } catch {
      setProfileError("Network error while updating profile");
    }
  };

  const handleSaveApiKeys = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("studio_elevenlabs_key", elevenLabsKey);
    localStorage.setItem("studio_openai_key", openAIKey);
    localStorage.setItem("studio_render_node_url", renderNodeUrl);
    
    setApiKeysMessage("API Integrations saved successfully");
    setTimeout(() => setApiKeysMessage(""), 3000);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage("");
    setPasswordError("");
    if (!currentPassword || !newPassword) {
      setPasswordError("Please fill in your current and new password");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error || "Failed to update password");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password changed successfully");
      setTimeout(() => setPasswordMessage(""), 3000);
    } catch {
      setPasswordError("Network error while changing password");
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-white leading-none">Settings</h1>
          <p className="text-xs text-muted-foreground mt-1.5">Manage your profile, API keys, and workspace preferences</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        {}
        <div className="md:col-span-1 flex flex-row md:flex-col gap-1.5 overflow-x-auto md:overflow-x-visible pb-2 md:pb-0 border-b border-border/40 md:border-b-0">
          {[
            { id: "profile", label: "Profile", icon: User },
            { id: "keys", label: "API Integrations", icon: Plug },
            { id: "billing", label: "Billing & Credits", icon: CreditCard },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all border whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-secondary/60 border-border/60 text-white shadow-[0_1px_2px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.03)]"
                    : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/20"
                }`}
              >
                <Icon className={`w-4 h-4 transition-colors ${isActive ? "text-primary" : "text-muted-foreground/60"}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {}
        <div className="md:col-span-3 space-y-6">
          {activeTab === "profile" && (
            <Card className="bg-card/30 border border-border/40 rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
              <div className="p-6 space-y-6">
                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">Profile Details</h3>
                  <p className="text-xs text-muted-foreground/60 mt-1">Configure your personal account settings and workspace options.</p>
                </div>
                
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">Full Name</label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full bg-secondary/15 border border-border/40 hover:border-border/70 px-3 py-2 rounded-lg text-xs text-foreground focus:border-primary/50 outline-none transition-all duration-150"
                        placeholder="Your Name"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">Email Address</label>
                      <input
                        type="email"
                        value={user?.email || ""}
                        disabled
                        className="w-full bg-secondary/10 border border-border/20 px-3 py-2 rounded-lg text-xs text-muted-foreground/45 cursor-not-allowed outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <div>
                      {profileError ? (
                        <p className="text-xs text-rose-400 font-semibold">{profileError}</p>
                      ) : (
                        <p className="text-xs text-emerald-400 font-semibold">{profileMessage}</p>
                      )}
                    </div>
                    <Button type="submit" size="sm" className="h-8 text-xs font-semibold px-4">
                      Save Changes
                    </Button>
                  </div>
                </form>

                <div className="h-[1px] bg-border/30 my-6" />

                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">Change Password</h3>
                  <p className="text-xs text-muted-foreground/60 mt-1">Update your password to maintain account integrity.</p>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">Current Password</label>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full bg-secondary/15 border border-border/40 hover:border-border/70 px-3 py-2 rounded-lg text-xs text-foreground focus:border-primary/50 outline-none transition-all duration-150"
                        placeholder="••••••••"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">New Password</label>
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full bg-secondary/15 border border-border/40 hover:border-border/70 px-3 py-2 rounded-lg text-xs text-foreground focus:border-primary/50 outline-none transition-all duration-150"
                          placeholder="••••••••"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">Confirm New Password</label>
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full bg-secondary/15 border border-border/40 hover:border-border/70 px-3 py-2 rounded-lg text-xs text-foreground focus:border-primary/50 outline-none transition-all duration-150"
                          placeholder="••••••••"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <div>
                      {passwordError ? (
                        <p className="text-xs text-rose-400 font-semibold">{passwordError}</p>
                      ) : (
                        <p className="text-xs text-emerald-400 font-semibold">{passwordMessage}</p>
                      )}
                    </div>
                    <Button type="submit" size="sm" className="h-8 text-xs font-semibold px-4">
                      Update Password
                    </Button>
                  </div>
                </form>
              </div>
            </Card>
          )}

          {activeTab === "keys" && (
            <Card className="bg-card/30 border border-border/40 rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
              <div className="p-6 space-y-6">
                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">API Keys & Endpoints</h3>
                  <p className="text-xs text-muted-foreground/60 mt-1">Configure credentials for voice synthesis, AI LLMs, and render clusters.</p>
                </div>

                <form onSubmit={handleSaveApiKeys} className="space-y-5">
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">ElevenLabs API Key</label>
                        <a href="https://elevenlabs.io" target="_blank" rel="noreferrer" className="text-[10px] text-primary hover:underline font-bold transition-all">Get Key</a>
                      </div>
                      <div className="relative">
                        <input
                          type={showElevenKey ? "text" : "password"}
                          value={elevenLabsKey}
                          onChange={(e) => setElevenLabsKey(e.target.value)}
                          className="w-full bg-secondary/15 border border-border/40 hover:border-border/70 pl-3 pr-10 py-2 rounded-lg text-xs text-foreground focus:border-primary/50 outline-none transition-all duration-150"
                          placeholder="el-..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowElevenKey(!showElevenKey)}
                          className="absolute right-3 top-2 text-muted-foreground/50 hover:text-foreground cursor-pointer"
                        >
                          {showElevenKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">OpenAI API Key</label>
                        <a href="https://platform.openai.com" target="_blank" rel="noreferrer" className="text-[10px] text-primary hover:underline font-bold transition-all">Get Key</a>
                      </div>
                      <div className="relative">
                        <input
                          type={showOpenAIKey ? "text" : "password"}
                          value={openAIKey}
                          onChange={(e) => setOpenAIKey(e.target.value)}
                          className="w-full bg-secondary/15 border border-border/40 hover:border-border/70 pl-3 pr-10 py-2 rounded-lg text-xs text-foreground focus:border-primary/50 outline-none transition-all duration-150"
                          placeholder="sk-proj-..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowOpenAIKey(!showOpenAIKey)}
                          className="absolute right-3 top-2 text-muted-foreground/50 hover:text-foreground cursor-pointer"
                        >
                          {showOpenAIKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">Render Cluster Endpoint URL</label>
                      <input
                        type="text"
                        value={renderNodeUrl}
                        onChange={(e) => setRenderNodeUrl(e.target.value)}
                        className="w-full bg-secondary/15 border border-border/40 hover:border-border/70 px-3 py-2 rounded-lg text-xs text-foreground focus:border-primary/50 outline-none transition-all duration-150"
                        placeholder="https://..."
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <p className="text-xs text-emerald-400 font-semibold">{apiKeysMessage}</p>
                    <Button type="submit" size="sm" className="h-8 text-xs font-semibold px-4">
                      Save Connections
                    </Button>
                  </div>
                </form>
              </div>
            </Card>
          )}

          {activeTab === "billing" && (
            <>
              {}
              <div className="p-5 rounded-xl bg-amber-500/5 border border-amber-500/15 text-amber-400 relative overflow-hidden shadow-sm">
                <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl pointer-events-none" />
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] text-amber-500/80 font-bold uppercase tracking-widest font-mono">Current Balance</span>
                    <p className="text-3xl font-bold tracking-tight text-amber-300">{user?.credits} Credits</p>
                    <p className="text-xs text-muted-foreground/60 leading-none">Credits are used for AI voice synthesis and video renders.</p>
                  </div>
                  <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl">
                    <Coins className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {}
              <Card className="bg-card/30 border border-border/40 rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
                <div className="p-6 space-y-4">
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">Subscription Plan</h3>
                    <p className="text-xs text-muted-foreground/60 mt-1">Review your plan tier and credit allocations.</p>
                  </div>
                  
                  <div className="flex justify-between items-center pt-2">
                    <div>
                      <h4 className="text-xs font-bold text-white">Creator Plan</h4>
                      <p className="text-xs text-muted-foreground/60 mt-0.5">Renews automatically on June 25, 2026</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold">Active</span>
                  </div>

                  <div className="h-[1px] bg-border/30 my-4" />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-0.5">
                      <p className="text-[10px] text-muted-foreground/50 font-bold uppercase tracking-wider font-mono">Monthly Allocation</p>
                      <p className="text-xs font-semibold text-white">200 Credits</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[10px] text-muted-foreground/50 font-bold uppercase tracking-wider font-mono">Render Capacity</p>
                      <p className="text-xs font-semibold text-white">10 concurrent workers</p>
                    </div>
                  </div>
                </div>
              </Card>

              {}
              <Card className="bg-card/30 border border-border/40 rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">Credit Ledger</h3>
                      <p className="text-xs text-muted-foreground/60 mt-1">Audit recent credit charges, refunds, and top-ups.</p>
                    </div>
                    {creditSummary && (
                      <div className="flex items-center gap-3 text-[11px] font-mono">
                        <span className="text-rose-400">-{creditSummary.totalSpent} spent</span>
                        <span className="text-emerald-400">+{creditSummary.totalRefunded + creditSummary.totalCredited} added</span>
                      </div>
                    )}
                  </div>

                  {loadingCredits ? (
                    <div className="py-8 text-center text-xs text-muted-foreground/60">
                      Loading credit transactions...
                    </div>
                  ) : transactions.length === 0 ? (
                    <div className="text-center py-8 px-4 rounded-xl border border-dashed border-border/40 bg-secondary/5 text-xs text-muted-foreground/50">
                      No credit transactions recorded yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-border/30 rounded-xl border border-border/30 overflow-hidden">
                      {transactions.map((txn) => (
                        <div
                          key={txn.id}
                          className="flex items-center justify-between px-4 py-3 bg-secondary/10 hover:bg-secondary/20 transition-colors text-xs"
                        >
                          <div>
                            <p className="font-semibold text-white">{txn.reason}</p>
                            <p className="text-[10px] text-muted-foreground/60 font-mono mt-0.5">
                              {new Date(txn.createdAt).toLocaleString()}
                              {txn.projectId ? ` • Project ${txn.projectId.slice(0, 8)}` : ""}
                            </p>
                          </div>
                          <div className="text-right font-mono">
                            <p
                              className={`font-bold ${
                                txn.amount < 0 ? "text-rose-400" : "text-emerald-400"
                              }`}
                            >
                              {txn.amount > 0 ? `+${txn.amount}` : txn.amount}
                            </p>
                            <p className="text-[10px] text-muted-foreground/60">
                              Bal: {txn.balanceAfter}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
