"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Webhook,
  Send,
  Copy,
  Check,
  Terminal,
  Shield,
} from "lucide-react";

interface EndpointSpec {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  description: string;
  sampleBody?: string;
}

const API_ENDPOINTS: EndpointSpec[] = [
  {
    method: "GET",
    path: "/api/health",
    description: "Verify server runtime status and PostgreSQL database latency.",
  },
  {
    method: "GET",
    path: "/api/projects",
    description: "List all video projects belonging to the authenticated user.",
  },
  {
    method: "POST",
    path: "/api/projects/batch",
    description: "Create up to 10 draft video projects in a single transaction.",
    sampleBody: JSON.stringify(
      {
        items: [
          {
            title: "API Demo Video",
            script: "Automate your video creation pipeline with Vidstudio.",
            format: "TRADITIONAL",
            aspectRatio: "16:9",
          },
        ],
      },
      null,
      2
    ),
  },
  {
    method: "GET",
    path: "/api/templates",
    description: "Fetch curated video blueprint templates with category/format filters.",
  },
  {
    method: "GET",
    path: "/api/themes",
    description: "List active studio visual themes and color/font configurations.",
  },
  {
    method: "GET",
    path: "/api/library/music",
    description: "Search seeded royalty-free background music tracks.",
  },
  {
    method: "GET",
    path: "/api/analytics",
    description: "Retrieve project counts, render success rate, and credit spend.",
  },
  {
    method: "GET",
    path: "/api/credits",
    description: "Inspect credit balance and full transaction ledger.",
  },
  {
    method: "PATCH",
    path: "/api/user/profile",
    description: "Update display name or rotate account password.",
    sampleBody: JSON.stringify({ name: "Updated Creator Name" }, null, 2),
  },
];

export default function WebhooksAndApiPage() {
  const [selected, setSelected] = useState<EndpointSpec>(API_ENDPOINTS[0]);
  const [requestBody, setRequestBody] = useState(selected.sampleBody || "");
  const [responseStatus, setResponseStatus] = useState<number | null>(null);
  const [responseBody, setResponseBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSelect = (ep: EndpointSpec) => {
    setSelected(ep);
    setRequestBody(ep.sampleBody || "");
    setResponseStatus(null);
    setResponseBody("");
  };

  const handleExecute = async () => {
    setLoading(true);
    setResponseStatus(null);
    try {
      const init: RequestInit = {
        method: selected.method,
        headers: { "Content-Type": "application/json" },
      };
      if (selected.method !== "GET" && requestBody.trim()) {
        init.body = requestBody;
      }
      const res = await fetch(selected.path, init);
      setResponseStatus(res.status);
      const text = await res.text();
      try {
        setResponseBody(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResponseBody(text);
      }
    } catch (err) {
      setResponseBody(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCurl = () => {
    const bodyPart =
      selected.method !== "GET" && requestBody.trim()
        ? ` -H "Content-Type: application/json" -d '${requestBody.replace(/\n/g, " ")}'`
        : "";
    const cmd = `curl -X ${selected.method} http://localhost:3000${selected.path}${bodyPart}`;
    navigator.clipboard?.writeText(cmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <Webhook className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              API Explorer & Webhooks
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Inspect and test live Vidstudio REST endpoints directly from your authenticated session
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-mono">
          <Shield className="w-3.5 h-3.5" />
          <span>Session Cookie Auth Active</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-2.5">
          {API_ENDPOINTS.map((ep) => {
            const active = ep.path === selected.path && ep.method === selected.method;
            return (
              <button
                key={`${ep.method}-${ep.path}`}
                type="button"
                onClick={() => handleSelect(ep)}
                className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? "bg-primary/10 border-primary/40"
                    : "bg-card/30 border-border/40 hover:border-border/80"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-secondary/60 text-[10px] font-mono font-bold text-primary">
                    {ep.method}
                  </span>
                  <span className="text-xs font-mono text-white truncate">{ep.path}</span>
                </div>
                <p className="text-[11px] text-muted-foreground/75 mt-1.5">
                  {ep.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-primary" />
                <span className="text-xs font-mono font-bold text-white">
                  {selected.method} {selected.path}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyCurl}
                  className="gap-1.5 text-xs cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "cURL"}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={loading}
                  onClick={handleExecute}
                  className="gap-1.5 text-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{loading ? "Sending..." : "Send Request"}</span>
                </Button>
              </div>
            </div>

            {selected.method !== "GET" && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  JSON Request Body
                </label>
                <textarea
                  rows={6}
                  value={requestBody}
                  onChange={(e) => setRequestBody(e.target.value)}
                  className="w-full bg-secondary/15 border border-border/40 rounded-lg p-3 text-xs font-mono text-white outline-none focus:border-primary/50"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Response
                </label>
                {responseStatus !== null && (
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      responseStatus >= 200 && responseStatus < 300
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    HTTP {responseStatus}
                  </span>
                )}
              </div>
              <pre className="min-h-[220px] max-h-[380px] overflow-auto rounded-xl bg-black/40 border border-border/40 p-3.5 text-[11px] font-mono text-emerald-300">
                {responseBody || "// Click 'Send Request' to inspect live JSON response"}
              </pre>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
