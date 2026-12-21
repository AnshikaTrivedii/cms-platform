import { Organizations } from "@/components/Organizations";
export default function Page() {
  return (
    <Organizations
      customerUrl={process.env.CUSTOMER_APP_URL || "https://orion-spectra.com"}
    />
  );
}
