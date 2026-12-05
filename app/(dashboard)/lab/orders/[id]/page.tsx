import type { Metadata } from "next";
import { ResultEntry } from "@/components/modules/labtech/result-entry";

export const metadata: Metadata = { title: "Lab order" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResultEntry orderId={id} />;
}
