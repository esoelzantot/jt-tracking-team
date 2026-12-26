import type { ReactNode } from "react";
import { Gate } from "@/components/Gate";

export default function Layout({ children }: { children: ReactNode }) {
  return <Gate need="member">{children}</Gate>;
}
