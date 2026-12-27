"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Gate } from "@/components/Gate";
import { PageSkeleton } from "@/components/loading/PageSkeleton";
import { hasRole } from "@/lib/access";
import { useStore } from "@/lib/store";

export default function LoginPage() {
  const router = useRouter();
  const { role } = useStore();
  const signedIn = hasRole(role, "member");

  const next = role === "admin" ? "/dashboard" : "/agents";

  useEffect(() => {
    if (signedIn) router.replace(next);
  }, [signedIn, next, router]);

  if (signedIn) return <PageSkeleton path={next} />;
  return <Gate need="member">{null}</Gate>;
}
