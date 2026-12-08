import type { Metadata } from "next";
import { VerificationView } from "@/components/dashboard/verification/verification-view";

export const metadata: Metadata = {
  title: "Get Verified",
  description: "Verify your identity and studio to sell works as verified originals.",
};

export default function VerificationPage() {
  return <VerificationView />;
}
