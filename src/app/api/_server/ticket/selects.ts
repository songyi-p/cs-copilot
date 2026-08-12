import { Prisma } from "@prisma/client";
import type { AiReq } from "@/utils/schemas";

export const ticketInclude = {
  customer: true,
  order: { include: { shipment: true } },
  assignee: true,
  draft: true,
  histories: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.TicketInclude;

export const aiTicketSelect = {
  assigneeId: true,
  title: true,
  inquiry: true,
  category: true,
  customer: { select: { name: true, phone: true, email: true } },
  order: {
    select: {
      orderId: true,
      productName: true,
      orderStatus: true,
      orderedAt: true,
      deliveryExpectedAt: true,
      deliveredAt: true,
      paymentAmount: true,
      shipment: {
        select: {
          fulfillmentStatus: true,
          shippedAt: true,
          carrier: true,
          trackingNumber: true,
          postalCode: true,
          address1: true,
        },
      },
    },
  },
} satisfies Prisma.TicketSelect;

export const ticketMutationSelect = {
  assigneeId: true,
  status: true,
  version: true,
} satisfies Prisma.TicketSelect;

export type TicketRecord = Prisma.TicketGetPayload<{ include: typeof ticketInclude }>;
export type TicketAccessRecord = { assigneeId: string };
export type TicketMutationRecord = Prisma.TicketGetPayload<{
  select: typeof ticketMutationSelect;
}>;
export type AiTicketContext = Pick<
  AiReq,
  "inquiryTitle" | "inquiryContent" | "ticketCategory" | "customerFacts" | "order"
>;
