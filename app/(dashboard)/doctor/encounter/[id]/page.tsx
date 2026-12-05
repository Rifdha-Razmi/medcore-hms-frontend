import type { Metadata } from "next";
import { EncounterWorkspace } from "@/components/modules/emr/encounter-workspace";

export const metadata: Metadata = { title: "Encounter" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EncounterWorkspace appointmentId={id} />;
}
