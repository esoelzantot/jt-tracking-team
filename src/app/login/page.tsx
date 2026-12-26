"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Gate } from "@/components/Gate";
import { hasRole } from "@/lib/access";
import { useStore } from "@/lib/store";

export default function LoginPage() {
  const router = useRouter();
  const { role } = useStore();
  const signedIn = hasRole(role, "member");

  useEffect(() => {
    if (signedIn) router.replace(role === "admin" ? "/dashboard" : "/agents");
  }, [signedIn, role, router]);

  return <Gate need="member">{null}</Gate>;
}
