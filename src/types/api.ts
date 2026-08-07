import type {
  ActionHistory,
  Agent,
  Customer,
  Order,
  Shipment,
  Ticket,
} from "@/types/entities";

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
