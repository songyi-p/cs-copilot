import type { AiScore, PolicyRef } from "@/utils/schemas";

export type {
  AiAction,
  AiReq,
  AiScore,
  AiSuggestion,
  ApproveTicketInput,
  CustomerFacts,
  OrderContext,
  OrderFacts,
  PolicyContext,
  PolicyRef,
  SaveDraftInput,
  SavedSuggestion,
  TransferTicketInput,
} from "@/utils/schemas";

export type Ticket = {
  ticketId: string;
  customerId: string;
  orderId: string | null;
  title: string;
  inquiry: string;
  category: string;
  status: string;
  createdAt: string;
  assigneeId: string;
};

export type Agent = {
  agentId: string;
  name: string;
  role: "AGENT" | "ADMIN";
};

export type Customer = {
  customerId: string;
  name: string;
  phone: string;
  email: string;
  grade: string;
  recentOrderCount: number;
  recentCsCount: number;
};

export type Order = {
  orderId: string;
  customerId: string;
  productName: string;
  orderStatus: string;
  orderedAt: string;
  deliveryExpectedAt: string | null;
  deliveredAt: string | null;
  paymentAmount: number;
};

export type Shipment = {
  shipmentId: string;
  orderId: string;
  fulfillmentStatus:
    | "UNFULFILLED"
    | "PROCESSING"
    | "SHIPPED"
    | "DELIVERED"
    | "CANCELLED"
    | "RETURNED";
  recipientName: string;
  recipientPhone: string;
  postalCode: string;
  address1: string;
  address2: string | null;
  shippedAt: string | null;
  carrier: string | null;
  trackingNumber: string | null;
};

export type PolicySearchItem = {
  sectionId: string;
  policyId: string;
  policyTitle: string;
  category: string;
  section: string;
  content: string;
  keywords: string[];
  ticketCategories: string[];
  orderStatuses: string[];
};

export type PolicySearchResult = PolicySearchItem & {
  matchedKeywords: string[];
  matchedTerms: string[];
  score: number;
};

export type ActionHistory = {
  historyId: string;
  ticketId: string;
  suggestedAction: string;
  finalAction: string;
  aiDecision?: "ADOPTED" | "EDITED" | "REJECTED";
  agentId: string;
  createdAt: string;
  finalResponse?: string;
  actionLabel?: string;
  eventType?: "DRAFT_SAVED" | "ESCALATED" | "RESPONSE_APPROVED";
  note?: string;
  fromAgentId?: string;
  toAgentId?: string;
  aiConfidenceScore?: AiScore;
  policyReferences?: PolicyRef[];
};

export type TicketListData = {
  tickets: Ticket[];
  customers: Customer[];
};

export type TicketDetailData = {
  ticket: Ticket;
  customer: Customer;
  order?: Order;
  shipment?: Shipment;
  assignee: Agent;
  histories: ActionHistory[];
  draft: string;
};

export type MutationResult = {
  message: string;
};
