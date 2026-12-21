import { PlatformShell } from "@/components/PlatformShell";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <PlatformShell
      customerUrl={process.env.CUSTOMER_APP_URL || "https://orion-spectra.com"}
    >
      {children}
    </PlatformShell>
  );
}
