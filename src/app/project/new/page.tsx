"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyProjectNewRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/videos/new");
  }, [router]);

  return (
    <div className="min-h-screen bg-[#070709] flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
