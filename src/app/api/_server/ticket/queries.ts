import { Prisma } from "@prisma/client";
import type { TicketDetailData, TicketListData } from "@/types/api";
import type { CurrentAgent } from "../auth/current-agent";
import { prisma } from "../prisma";
import { assertTicketAccess } from "./access";
import { toCustomer, toDetail, toTicket } from "./mappers";
import { aiTicketSelect, ticketInclude, type AiTicketContext } from "./selects";

export const normalizeTicketSearch = (value: string) =>
  value.trim().replace(/\s+/g, " ").slice(0, 100);

export async function listTickets(
  agent: CurrentAgent,
  searchQuery = "",
): Promise<TicketListData> {
  const normalizedQuery = normalizeTicketSearch(searchQuery);
  const terms = normalizedQuery.split(" ").filter(Boolean);
  const accessWhere = agent.role === "ADMIN" ? {} : { assigneeId: agent.agentId };
  const searchWhere: Prisma.TicketWhereInput[] = terms.map((term) => ({
    OR: [
      { ticketId: { contains: term, mode: "insensitive" } },
      { orderId: { contains: term, mode: "insensitive" } },
      { title: { contains: term, mode: "insensitive" } },
      { inquiry: { contains: term, mode: "insensitive" } },
      { customer: { name: { contains: term, mode: "insensitive" } } },
    ],
  }));
  const where: Prisma.TicketWhereInput = {
    ...accessWhere,
    ...(searchWhere.length > 0 ? { AND: searchWhere } : {}),
  };
  const records = await prisma.ticket.findMany({
    where,
    include: { customer: true },
    orderBy: { createdAt: "desc" },
  });
  const customers = new Map(
    records.map((record) => [record.customer.customerId, toCustomer(record.customer)]),
  );

  return {
    tickets: records.map(toTicket),
    customers: [...customers.values()],
  };
}

export async function getTicketDetail(
  ticketId: string,
  agent: CurrentAgent,
): Promise<TicketDetailData> {
  const record = await prisma.ticket.findUnique({
    where: { ticketId },
    include: ticketInclude,
  });

  assertTicketAccess(record, agent, "read");
  return toDetail(record);
}

export async function getAiTicketContext(
  ticketId: string,
  agent: CurrentAgent,
): Promise<AiTicketContext> {
  const record = await prisma.ticket.findUnique({
    where: { ticketId },
    select: aiTicketSelect,
  });

  assertTicketAccess(record, agent, "read");

  return {
    inquiryTitle: record.title,
    inquiryContent: record.inquiry,
    ticketCategory: record.category,
    customerFacts: {
      nameAvailable: Boolean(record.customer.name.trim()),
      phoneAvailable: Boolean(record.customer.phone.trim()),
      emailAvailable: Boolean(record.customer.email.trim()),
      shippingAddressAvailable: Boolean(
        record.order?.shipment?.postalCode.trim() && record.order.shipment.address1.trim(),
      ),
    },
    order: record.order
      ? {
          orderId: record.order.orderId,
          productName: record.order.productName,
          orderStatus: record.order.orderStatus,
          orderedAt: record.order.orderedAt.toISOString().slice(0, 10),
          deliveryExpectedAt: record.order.deliveryExpectedAt?.toISOString().slice(0, 10) ?? null,
          deliveredAt: record.order.deliveredAt?.toISOString().slice(0, 10) ?? null,
          paymentAmount: record.order.paymentAmount,
          fulfillment: record.order.shipment
            ? {
                fulfillmentStatus: record.order.shipment.fulfillmentStatus,
                shippedAt: record.order.shipment.shippedAt?.toISOString().slice(0, 10) ?? null,
                carrier: record.order.shipment.carrier,
                trackingAvailable: Boolean(record.order.shipment.trackingNumber),
                shippingAddressAvailable: Boolean(
                  record.order.shipment.postalCode.trim() &&
                    record.order.shipment.address1.trim(),
                ),
              }
            : null,
        }
      : null,
  };
}
