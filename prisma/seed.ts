import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AiDecision,
  CustomerGrade,
  FulfillmentStatus,
  HistoryEventType,
  OrderStatus,
  PrismaClient,
  TicketCategory,
  TicketStatus,
} from "@prisma/client";
import actionHistoryData from "@/data/action-history.json";
import customerData from "@/data/customers.json";
import orderData from "@/data/orders.json";
import policyReferenceData from "@/data/policy-references.json";
import shipmentData from "@/data/shipments.json";
import ticketData from "@/data/tickets.json";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL 또는 DIRECT_URL이 필요합니다.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

class SeedDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeedDataError";
  }
}

const demoUser = {
  id: "user-demo-yoon",
  name: "윤서연",
  email: "demo-yoon@cs-copilot.local",
};

const agents = [
  {
    agentId: "agent-yoon",
    name: "윤서연",
    role: "AGENT" as const,
    userId: demoUser.id,
  },
  {
    agentId: "agent-lee",
    name: "이수진",
    role: "AGENT" as const,
    userId: null,
  },
  {
    agentId: "agent-kim",
    name: "김도현",
    role: "AGENT" as const,
    userId: null,
  },
  {
    agentId: "agent-park",
    name: "박준호",
    role: "ADMIN" as const,
    userId: null,
  },
];

const ticketAssignees = [
  "agent-yoon",
  "agent-lee",
  "agent-kim",
  "agent-park",
] as const;

const fixedTicketAssignees: Record<string, (typeof ticketAssignees)[number]> = {
  "TKT-1004": "agent-lee",
  "TKT-1006": "agent-park",
  "TKT-1007": "agent-kim",
};

const parseRequiredDate = (value: unknown, field: string) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new SeedDataError(`${field} 날짜가 비어 있습니다.`);
  }

  const date = new Date(value.includes("T") ? value : `${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new SeedDataError(`${field} 날짜가 올바르지 않습니다: ${value}`);
  }
  return date;
};

const parseOptionalDate = (value: unknown, field: string) =>
  value === null || value === undefined ? null : parseRequiredDate(value, field);

const parseEnum = <T extends Record<string, string>>(
  values: T,
  value: unknown,
  field: string,
): T[keyof T] => {
  if (typeof value !== "string" || !(value in values)) {
    throw new SeedDataError(`${field} 값이 올바르지 않습니다: ${String(value)}`);
  }
  return values[value as keyof T];
};

async function seed() {
  await prisma.user.upsert({
    where: { id: demoUser.id },
    update: demoUser,
    create: demoUser,
  });

  for (const agent of agents) {
    await prisma.agent.upsert({
      where: { agentId: agent.agentId },
      update: agent,
      create: agent,
    });
  }

  for (const customer of customerData) {
    const values = {
      ...customer,
      grade: parseEnum(CustomerGrade, customer.grade, "Customer.grade"),
    };
    await prisma.customer.upsert({
      where: { customerId: customer.customerId },
      update: values,
      create: values,
    });
  }

  for (const order of orderData) {
    const values = {
      ...order,
      orderStatus: parseEnum(OrderStatus, order.orderStatus, "Order.orderStatus"),
      orderedAt: parseRequiredDate(order.orderedAt, "Order.orderedAt"),
      deliveryExpectedAt: parseOptionalDate(
        order.deliveryExpectedAt,
        "Order.deliveryExpectedAt",
      ),
      deliveredAt: parseOptionalDate(order.deliveredAt, "Order.deliveredAt"),
    };
    await prisma.order.upsert({
      where: { orderId: order.orderId },
      update: values,
      create: values,
    });
  }

  for (const shipment of shipmentData) {
    const values = {
      ...shipment,
      fulfillmentStatus: parseEnum(
        FulfillmentStatus,
        shipment.fulfillmentStatus,
        "Shipment.fulfillmentStatus",
      ),
      shippedAt: parseOptionalDate(shipment.shippedAt, "Shipment.shippedAt"),
    };
    await prisma.shipment.upsert({
      where: { shipmentId: shipment.shipmentId },
      update: values,
      create: values,
    });
  }

  for (const [index, ticket] of ticketData.entries()) {
    const values = {
      ...ticket,
      assigneeId:
        fixedTicketAssignees[ticket.ticketId] ??
        ticketAssignees[index % ticketAssignees.length],
      category: parseEnum(TicketCategory, ticket.category, "Ticket.category"),
      status: parseEnum(TicketStatus, ticket.status, "Ticket.status"),
      createdAt: parseRequiredDate(ticket.createdAt, "Ticket.createdAt"),
    };
    await prisma.ticket.upsert({
      where: { ticketId: ticket.ticketId },
      update: values,
      create: values,
    });
  }

  for (const history of actionHistoryData) {
    const aiDecision = history.aiDecision
      ? parseEnum(AiDecision, history.aiDecision, "ActionHistory.aiDecision")
      : null;
    const eventType = history.eventType
      ? parseEnum(HistoryEventType, history.eventType, "ActionHistory.eventType")
      : null;
    await prisma.actionHistory.upsert({
      where: { historyId: history.historyId },
      update: {
        ...history,
        aiDecision,
        eventType,
        createdAt: parseRequiredDate(history.createdAt, "ActionHistory.createdAt"),
      },
      create: {
        ...history,
        aiDecision,
        eventType,
        createdAt: parseRequiredDate(history.createdAt, "ActionHistory.createdAt"),
      },
    });
  }

  for (const reference of policyReferenceData) {
    await prisma.ticketPolicyReference.upsert({
      where: { referenceId: reference.referenceId },
      update: reference,
      create: reference,
    });
  }
}

seed()
  .then(() => {
    console.info(
      `Seeded ${customerData.length} customers, ${orderData.length} orders, ${shipmentData.length} shipments, ${ticketData.length} tickets, ${actionHistoryData.length} histories.`,
    );
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "알 수 없는 시드 오류가 발생했습니다.";
    console.error(`[db:seed] ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch (error) {
      console.error("[db:seed] Prisma 연결을 종료하지 못했습니다.", error);
      process.exitCode = 1;
    }
  });
