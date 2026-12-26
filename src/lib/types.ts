export type Gender = "male" | "female";
export type AgentStatus = "active" | "leave" | "off";

export interface Agent {
  id: string; // J&T agent ID (also the Firestore doc id)
  name: string;
  gender: Gender;
  status: AgentStatus;
  /** Who covers ALL of this agent's accounts while they're away (fallback when a client has no own support agent). */
  coverAgentId: string | null;
  phone?: string;
  email?: string;
  area?: string;
  /** Avatar style tweak: female agents can be drawn with or without hijab. */
  hijab?: boolean;
  /** True when the ID was missing in the sheet and a temporary one was generated. */
  tempId?: boolean;
  /** IDs this agent had before (e.g. a temporary one), so a sheet still using them maps to this agent on re-import. */
  formerIds?: string[];
  updatedAt?: number;
}

export interface Branch {
  id: string; // slug of the branch name
  name: string;
  area: string;
  avgShipmentsPerDay: number;
  totalCustomers: number;
  agentIds: string[];
  /** Agents the sheet listed at the last import. When it differs from `agentIds`, the branch was edited in the dashboard. */
  sheetAgentIds?: string[];
  updatedAt?: number;
}

export interface Client {
  id: string; // client code
  name: string;
  code: string;
  branchId: string | null;
  agentId: string | null;
  supportAgentId: string | null;
  notes?: string;
  updatedAt?: number;
}

export interface Dataset {
  clients: Client[];
  agents: Agent[];
  branches: Branch[];
}

export type Collection = keyof Dataset;

/** A person who can sign in and see everything except the dashboard. */
export interface Member {
  id: string; // Firebase Auth uid
  name: string;
  email: string;
  active: boolean;
  createdAt: number;
}
