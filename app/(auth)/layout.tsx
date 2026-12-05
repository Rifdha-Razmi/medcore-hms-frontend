import { AuthPanel, RhythmStrip } from "@/components/layout/auth-panel";
import { Logo } from "@/components/layout/logo";
import { AuthContent } from "@/components/layout/auth-content";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <AuthPanel />
      <main className="bg-background relative flex flex-col overflow-hidden">
        {/* Soft light from the monitor side. */}
        <div
          aria-hidden
          className="bg-primary/10 pointer-events-none absolute -top-48 -right-40 size-[560px] rounded-full blur-3xl"
        />
        {/* Small screens: brand and rhythm strip above the form. */}
        <div className="brand-dark bg-sidebar px-4 pt-6 pb-2 sm:px-8 lg:hidden">
          <Logo inverted />
          <div className="text-sidebar-primary -mx-4 mt-4 sm:-mx-8">
            <RhythmStrip compact className="h-12" />
          </div>
        </div>
        <div className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <AuthContent>{children}</AuthContent>
        </div>
      </main>
    </div>
  );
}
