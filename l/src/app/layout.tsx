import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AppForge | AI Application Compiler",
  description: "Transform natural language descriptions into working web applications. A compiler-like system with multi-stage pipeline, validation, repair, and live runtime execution.",
  keywords: ["AI", "application generator", "compiler", "natural language", "code generation"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
