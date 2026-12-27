import { AgentSkeleton } from "@/components/loading/PageSkeleton";

/** Shown at once when an agent is opened, while the server prepares the page. */
export default function Loading() {
  return <AgentSkeleton />;
}
