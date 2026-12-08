import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: "TalentAI WF08 | AI Resume Screening & Candidate Ranking",
  description:
    "Enterprise recruitment management SaaS powered by explainable deterministic scoring, Claude structured extraction, and WF08 n8n automation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-[#080B16] text-slate-100 selection:bg-violet-500/30">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
