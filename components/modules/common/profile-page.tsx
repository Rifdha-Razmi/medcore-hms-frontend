"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { KeyValue, KeyValueGrid } from "@/components/shared/key-value";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SectionCard } from "@/components/shared/section-card";
import { ROLE_LABELS } from "@/constants/roles";
import { useAuth } from "@/hooks/use-auth";
import { formatDateTime, fullName } from "@/lib/format";
import { SignatureCard } from "../doctor/signature-card";

export function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;
  const Verified = ({ ok }: { ok: boolean }) =>
    ok ? (
      <span className="text-success inline-flex items-center gap-1">
        <CheckCircle2 className="size-3.5" /> Verified
      </span>
    ) : (
      <span className="text-muted-foreground inline-flex items-center gap-1">
        <XCircle className="size-3.5" /> Not verified
      </span>
    );
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="Profile & security" />
      <SectionCard title="Account">
        <PersonCell name={fullName(user)} sub={user.email} size="md" />
        <KeyValueGrid className="mt-4">
          <KeyValue label="Role" value={ROLE_LABELS[user.role]} />
          <KeyValue label="Hospital" value={user.hospital?.name ?? "Platform"} />
          <KeyValue
            label="Last sign-in"
            value={user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "—"}
          />
          <KeyValue
            label="Email"
            value={
              <span className="flex flex-col">
                {user.email}
                <Verified ok={user.isEmailVerified} />
              </span>
            }
          />
          <KeyValue
            label="Phone"
            value={
              <span className="flex flex-col">
                {user.phone}
                <Verified ok={user.isPhoneVerified} />
              </span>
            }
          />
        </KeyValueGrid>
      </SectionCard>
      {user.doctorId && <SignatureCard doctorId={user.doctorId} />}
    </div>
  );
}
