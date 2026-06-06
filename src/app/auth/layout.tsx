import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Studio - Authentication",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900">
      <div className="w-full max-w-md p-4">
        {children}
      </div>
    </div>
  );
}
