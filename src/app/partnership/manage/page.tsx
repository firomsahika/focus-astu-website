import { Suspense } from "react";
import PartnerManageClient from "@/components/Partnership/PartnerManageClient";

export default function PartnerManagePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-brand-navy px-6 py-36 text-white">
          Loading partnership management...
        </div>
      }
    >
      <PartnerManageClient />
    </Suspense>
  );
}
