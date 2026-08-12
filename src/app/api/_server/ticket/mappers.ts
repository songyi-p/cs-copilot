import type {
  ActionHistory as ActionHistoryRecord,
  Agent as AgentRecord,
  Customer as CustomerRecord,
  Order as OrderRecord,
  Shipment as ShipmentRecord,
  Ticket as TicketRow,
} from "@prisma/client";
import type { ActionHistory, Agent, Customer, Order, Shipment, Ticket } from "@/types/entities";
import type { TicketDetailData } from "@/types/api";
import { maskEmail, maskPhone } from "@/utils/lib";
import { aiScoreSchema, policyRefSchema } from "@/utils/schemas";
import type { TicketRecord } from "./selects";

export const toTicket = (ticket: TicketRow): Ticket => ({
  ticketId: ticket.ticketId,
  customerId: ticket.customerId,
  orderId: ticket.orderId,
  title: ticket.title,
  inquiry: ticket.inquiry,
  category: ticket.category,
  status: ticket.status,
  createdAt: ticket.createdAt.toISOString(),
  assigneeId: ticket.assigneeId,
});

export const toCustomer = (customer: CustomerRecord): Customer => ({
  customerId: customer.customerId,
  name: customer.name,
  phone: maskPhone(customer.phone),
  email: maskEmail(customer.email),
  grade: customer.grade,
  recentOrderCount: customer.recentOrderCount,
  recentCsCount: customer.recentCsCount,
});

const toOrder = (order: OrderRecord): Order => ({
  orderId: order.orderId,
  customerId: order.customerId,
  productName: order.productName,
  orderStatus: order.orderStatus,
  orderedAt: order.orderedAt.toISOString().slice(0, 10),
  deliveryExpectedAt: order.deliveryExpectedAt?.toISOString().slice(0, 10) ?? null,
  deliveredAt: order.deliveredAt?.toISOString().slice(0, 10) ?? null,
  paymentAmount: order.paymentAmount,
});

const toShipment = (shipment: ShipmentRecord): Shipment => ({
  shipmentId: shipment.shipmentId,
  orderId: shipment.orderId,
  fulfillmentStatus: shipment.fulfillmentStatus,
  recipientName: shipment.recipientName,
  recipientPhone: maskPhone(shipment.recipientPhone),
  postalCode: shipment.postalCode,
  address1: shipment.address1,
  address2: shipment.address2,
  shippedAt: shipment.shippedAt?.toISOString() ?? null,
  carrier: shipment.carrier,
  trackingNumber: shipment.trackingNumber,
});

const toAgent = (agent: AgentRecord): Agent => ({
  agentId: agent.agentId,
  name: agent.name,
  role: agent.role,
});

const toHistory = (history: ActionHistoryRecord): ActionHistory => {
  const parsedReferences = policyRefSchema.array().safeParse(history.policyReferences);
  const parsedScore = aiScoreSchema.safeParse(history.aiConfidenceScore);

  return {
    historyId: history.historyId,
    ticketId: history.ticketId,
    suggestedAction: history.suggestedAction,
    finalAction: history.finalAction,
    aiDecision: history.aiDecision ?? undefined,
    agentId: history.agentId,
    createdAt: history.createdAt.toISOString(),
    finalResponse: history.finalResponse ?? undefined,
    actionLabel: history.actionLabel ?? undefined,
    eventType: history.eventType ?? undefined,
    note: history.note ?? undefined,
    fromAgentId: history.fromAgentId ?? undefined,
    toAgentId: history.toAgentId ?? undefined,
    aiConfidenceScore: parsedScore.success ? parsedScore.data : undefined,
    policyReferences: parsedReferences.success ? parsedReferences.data : undefined,
  };
};

export const toDetail = (record: TicketRecord): TicketDetailData => ({
  ticket: toTicket(record),
  customer: toCustomer(record.customer),
  order: record.order ? toOrder(record.order) : undefined,
  shipment: record.order?.shipment ? toShipment(record.order.shipment) : undefined,
  assignee: toAgent(record.assignee),
  histories: record.histories.map(toHistory),
  draft: record.draft?.content ?? "",
});
