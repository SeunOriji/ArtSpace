import type { Metadata } from "next";
import { VerificationView } from "@/components/dashboard/verification/verification-view";
import { getCraftVideoWorks } from "@/app/actions/account";

export const metadata: Metadata = {
  title: "Get Verified",
  description: "Verify your identity and studio to sell works as verified originals.",
};

export default async function VerificationPage() {
  return <VerificationView craftWorks={await getCraftVideoWorks()} />;
}
