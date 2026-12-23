"use client";
import type { Session } from "@ctv/contracts";
import { ErrorState, Logo } from "@ctv/ui";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { errorMessage, useSession } from "@/services/queries";

const SessionContext = createContext<Session | null>(null);
export function useCurrentSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error("useCurrentSession must be used inside SessionGate");
  return s;
}

type Area = "app" | "onboarding" | "admin";
/** Where this person should be instead, or null when they belong here. */
export function redirectFor(session: Session | null, area: Area, pathname: string): string | null {
  if (!session) return `/login?next=${encodeURIComponent(pathname)}`;
  const isAdmin = session.memberships.some(
    (m) => m.accountId === session.activeAccountId && m.role === "platform_admin",
  );
  if (area === "admin") return isAdmin ? null : "/dashboard";
  if (isAdmin) return "/admin";
  if (area === "app") return session.onboardingComplete ? null : "/onboarding";
  return session.onboardingComplete ? "/dashboard" : null;
}

/** Sends people to the right place. This is navigation, not security: the backend authorizes every request. */
export function SessionGate({ area, children }: { area: Area; children: ReactNode }) {
  const { data, isPending, isError, error, refetch } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const target = isPending || isError ? null : redirectFor(data ?? null, area, pathname);
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (isError)
    return (
      <ErrorState
        className="min-h-dvh justify-center"
        message={errorMessage(error)}
        onRetry={() => void refetch()}
      />
    );
  if (isPending || target || !data)
    return (
      <div role="status" aria-label="Loading ContractorTV" className="grid min-h-dvh place-items-center">
        <Logo className="animate-pulse" />
      </div>
    );
  return <SessionContext.Provider value={data}>{children}</SessionContext.Provider>;
}
