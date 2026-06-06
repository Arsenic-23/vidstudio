"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Avatar Mode (Module 11)
 * Flow: Upload Avatar → Generate Narration → Build Timeline → Overlay B-roll → Render
 */

export default function AvatarModePage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [script, setScript] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      const url = URL.createObjectURL(file);
      setAvatarPreview(url);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) { setError("Title is required"); return; }
    if (!script.trim()) { setError("Script is required"); return; }
    if (!avatarFile) { setError("Avatar video is required"); return; }

    setError("");
    setIsSubmitting(true);

    try {
      // First, upload avatar
      const formData = new FormData();
      formData.append("file", avatarFile);
      formData.append("type", "avatar");

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      let avatarUrl = "";
      if (uploadRes.ok) {
        const uploadData = await uploadRes.json();
        avatarUrl = uploadData.url;
      }

      // Create avatar project
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          format: "AVATAR",
          script,
          voiceId: selectedVoice || undefined,
          metadata: { avatarUrl },
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to create project");
        return;
      }

      router.push(`/project/${data.project.id}/plan`);
    } catch {
      setError("Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Avatar Mode</h1>
          <p className="text-gray-500 mt-2">Create videos with your AI avatar and B-roll overlay</p>
        </div>

        <div className="space-y-6">
          {error && (
            <div className="p-3 text-sm text-red-600 bg-red-50 rounded-lg border border-red-200">
              {error}
            </div>
          )}

          {/* Avatar Upload */}
          <Card>
            <CardHeader>
              <CardTitle>Upload Avatar Video</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-6">
                <div className="flex-1">
                  <label className="block">
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors cursor-pointer">
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={handleAvatarUpload}
                      />
                      <svg className="w-12 h-12 mx-auto text-gray-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      <p className="text-sm text-gray-600">
                        {avatarFile ? avatarFile.name : "Click to upload avatar video"}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">MP4, WebM • Max 500MB</p>
                    </div>
                  </label>
                </div>
                {avatarPreview && (
                  <div className="w-48">
                    <video
                      src={avatarPreview}
                      className="w-full aspect-video rounded-lg bg-black"
                      controls
                      muted
                    />
                    <p className="text-xs text-gray-500 mt-2 text-center">Avatar preview</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Title */}
          <Card>
            <CardHeader>
              <CardTitle>Title</CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                placeholder="Enter your video title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </CardContent>
          </Card>

          {/* Script */}
          <Card>
            <CardHeader>
              <CardTitle>Script</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Write or paste your script. The avatar will narrate this and B-roll will be overlaid..."
                value={script}
                onChange={(e) => setScript(e.target.value)}
                className="min-h-[200px]"
              />
            </CardContent>
          </Card>

          {/* Voice Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Voice (optional - uses avatar audio if not selected)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { name: "Use Avatar Audio", id: "" },
                  { name: "Daniel", id: "daniel" },
                  { name: "Marcus", id: "marcus" },
                  { name: "Abi EN", id: "abi-en" },
                ].map((voice) => (
                  <button
                    key={voice.id}
                    type="button"
                    onClick={() => setSelectedVoice(voice.id)}
                    className={`p-3 rounded-lg border-2 text-center transition-colors ${
                      selectedVoice === voice.id
                        ? "border-blue-600 bg-blue-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <p className="text-sm font-medium">{voice.name}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Info about Avatar flow */}
          <Card className="bg-purple-50 border-purple-200">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 text-purple-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-sm font-medium text-purple-900">Avatar Mode Workflow</p>
                  <ol className="text-xs text-purple-700 mt-1 space-y-1">
                    <li>1. Avatar remains visible as the base layer</li>
                    <li>2. AI plans scenes and selects B-roll footage</li>
                    <li>3. B-roll overlays above the avatar during relevant moments</li>
                    <li>4. Narration can use avatar&apos;s own audio or a generated voice</li>
                  </ol>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex gap-3">
            <Button onClick={handleSubmit} disabled={isSubmitting} className="flex-1">
              {isSubmitting ? "Creating..." : "Continue to Scene Planning"}
            </Button>
            <Button variant="outline" onClick={() => router.push("/dashboard")}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
