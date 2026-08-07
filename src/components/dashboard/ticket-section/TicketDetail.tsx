import { Badge } from "@/components/common/Badge";
import type { ActionHistory, Customer, Order, Shipment, Ticket } from "@/types/entities";
import {
  aiDecisionLabel,
  categoryLabel,
  fulfillmentStatusLabel,
  orderStatusLabel,
  statusLabel,
  statusTone,
} from "@/utils/constants";
import { formatDate, formatDateTime } from "@/utils/formatters";
import { cn } from "@/utils/lib";

const cardClass = "rounded-lg border border-line bg-white";
const detailRowClass = "flex justify-between py-1.5 max-mobile:py-1.75";
const termClass = "text-xs text-term max-mobile:text-[13px]";
const descriptionClass = "m-0 max-w-3/5 text-right text-xs font-semibold max-mobile:text-[13px]";

export function TicketDetail({
  ticket,
  customer,
  order,
  shipment,
  histories,
  assigneeName,
}: {
  ticket: Ticket;
  customer: Customer;
  order?: Order;
  shipment?: Shipment;
  histories: ActionHistory[];
  assigneeName: string;
}) {
  return (
    <section className="min-h-0 w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-193.5 px-7.5 pt-5 pb-8.5 max-mobile:max-w-215 max-mobile:px-4 max-mobile:py-5.5">
        <article
          className={cn(
            cardClass,
            "mb-5 flex items-center justify-between px-4.5 py-3.25 max-mobile:mb-5.5 max-mobile:px-5 max-mobile:py-3.5",
          )}
        >
          <div className="flex items-center gap-2.75 max-mobile:gap-3">
            <span className="grid size-8 place-items-center rounded-full bg-status-open-bg text-[13px] font-extrabold text-status-open max-mobile:size-9 max-mobile:text-sm">
              {assigneeName.slice(0, 1)}
            </span>
            <div>
              <p className="mb-0.5 text-[9px] font-bold text-label max-mobile:text-[10px]">
                현재 담당자
              </p>
              <strong className="text-xs max-mobile:text-[13px]">{assigneeName}</strong>
            </div>
          </div>
          <Badge tone="success" className="px-2 py-1">
            담당 중
          </Badge>
        </article>
        <div className="mb-3 flex items-start justify-between max-mobile:mb-3.5">
          <div className="min-w-0">
            <p className="mb-1 font-mono text-[10px] font-medium tracking-[1.3px] text-eyebrow">
              TICKET {ticket.ticketId}
            </p>
            <h2 className="m-0 text-xl font-bold tracking-[-0.5px] max-mobile:text-[18px] max-mobile:leading-[1.4]">
              {ticket.title}
            </h2>
          </div>
          <Badge className="shrink-0" tone={statusTone[ticket.status] ?? "neutral"}>
            {statusLabel[ticket.status]}
          </Badge>
        </div>
        <article
          className={cn(
            cardClass,
            "mb-4 px-4.5 py-4 max-mobile:mb-4.5 max-mobile:px-5 max-mobile:py-4.5",
          )}
        >
          <p className="mb-2 text-[10px] font-extrabold text-label max-mobile:mb-2.25 max-mobile:text-[11px]">
            고객 문의 · {categoryLabel[ticket.category]}
          </p>
          <p className="mb-2.5 whitespace-pre-wrap text-[13px] font-medium leading-[1.7] max-mobile:mb-2.75 max-mobile:text-[13px] max-mobile:leading-[1.65]">
            {ticket.inquiry}
          </p>
          <p className="m-0 text-[10px] text-timestamp">{formatDateTime(ticket.createdAt)}</p>
        </article>
        <div className="mb-3 grid grid-cols-2 gap-3 max-mobile:mb-3.5 max-mobile:grid-cols-1 max-mobile:gap-3.5">
          <article className={cn(cardClass, "p-4 max-mobile:p-4.5")}>
            <div className="mb-3.75 text-xs font-extrabold max-mobile:mb-4.25 max-mobile:text-[13px]">
              <span className="mr-1.75 text-info-accent">◉</span> 고객 정보
            </div>
            <dl>
              <div className={detailRowClass}>
                <dt className={termClass}>고객명</dt>
                <dd className={descriptionClass}>{customer.name}</dd>
              </div>
              <div className={detailRowClass}>
                <dt className={termClass}>등급</dt>
                <dd className={descriptionClass}>
                  <Badge tone="warning" size="sm" className="font-normal">
                    {customer.grade}
                  </Badge>
                </dd>
              </div>
              <div className={detailRowClass}>
                <dt className={termClass}>연락처</dt>
                <dd className={descriptionClass}>{customer.phone}</dd>
              </div>
              <div className={detailRowClass}>
                <dt className={termClass}>이메일</dt>
                <dd className={cn(descriptionClass, "break-all")}>{customer.email}</dd>
              </div>
              <div className={detailRowClass}>
                <dt className={termClass}>최근 주문 / 최근 문의</dt>
                <dd className={descriptionClass}>
                  {customer.recentOrderCount}건 / {customer.recentCsCount}건
                </dd>
              </div>
            </dl>
          </article>
          <article className={cn(cardClass, "p-4 max-mobile:p-4.5")}>
            <div className="mb-3.75 text-xs font-extrabold max-mobile:mb-4.25 max-mobile:text-[13px]">
              <span className="mr-1.75 text-info-accent">▣</span> 주문 정보
            </div>
            {order ? (
              <dl>
                <div className={detailRowClass}>
                  <dt className={termClass}>주문 상품</dt>
                  <dd className={descriptionClass}>{order.productName}</dd>
                </div>
                <div className={detailRowClass}>
                  <dt className={termClass}>결제 금액</dt>
                  <dd className={descriptionClass}>{order.paymentAmount.toLocaleString()}원</dd>
                </div>
                <div className={detailRowClass}>
                  <dt className={termClass}>주문일</dt>
                  <dd className={descriptionClass}>{formatDate(order.orderedAt)}</dd>
                </div>
                <div className={detailRowClass}>
                  <dt className={termClass}>주문 상태</dt>
                  <dd className={descriptionClass}>
                    {orderStatusLabel[order.orderStatus] ?? order.orderStatus}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="m-0 text-xs text-faint">연결된 주문 정보가 없습니다.</p>
            )}
          </article>
        </div>
        <article className={cn(cardClass, "p-4 max-mobile:p-4.5")}>
          <div className="mb-3.75 text-xs font-extrabold max-mobile:mb-4.25 max-mobile:text-[13px]">
            <span className="mr-1.75 text-info-accent">⌁</span> 배송 정보
          </div>
          {order && shipment ? (
            <div className="grid grid-cols-2 gap-x-8 max-mobile:grid-cols-1 max-mobile:gap-0">
              <dl>
                <div className={detailRowClass}>
                  <dt className={termClass}>출고 상태</dt>
                  <dd className={descriptionClass}>
                    {fulfillmentStatusLabel[shipment.fulfillmentStatus]}
                  </dd>
                </div>
                <div className={detailRowClass}>
                  <dt className={termClass}>출고일</dt>
                  <dd className={descriptionClass}>{formatDate(shipment.shippedAt)}</dd>
                </div>
                <div className={detailRowClass}>
                  <dt className={termClass}>택배사</dt>
                  <dd className={descriptionClass}>{shipment.carrier ?? "-"}</dd>
                </div>
              <div className={detailRowClass}>
                <dt className={termClass}>운송장</dt>
                <dd className={descriptionClass}>{shipment.trackingNumber ?? "-"}</dd>
              </div>
            </dl>
              <dl>
                <div className={detailRowClass}>
                  <dt className={termClass}>수령인</dt>
                  <dd className={descriptionClass}>{shipment.recipientName}</dd>
                </div>
                <div className={detailRowClass}>
                  <dt className={termClass}>수령인 연락처</dt>
                  <dd className={descriptionClass}>{shipment.recipientPhone}</dd>
                </div>
                <div className={detailRowClass}>
                  <dt className={termClass}>예상 도착일</dt>
                  <dd className={descriptionClass}>{formatDate(order.deliveryExpectedAt)}</dd>
                </div>
                <div className={detailRowClass}>
                  <dt className={termClass}>배송 완료일</dt>
                <dd className={descriptionClass}>{formatDate(order.deliveredAt)}</dd>
              </div>
            </dl>
            <dl className="col-span-2 max-mobile:col-span-1">
              <div className={detailRowClass}>
                <dt className={termClass}>배송지</dt>
                <dd className={cn(descriptionClass, "max-w-[85%]")}>
                  ({shipment.postalCode}) {shipment.address1}
                  {shipment.address2 ? ` ${shipment.address2}` : ""}
                </dd>
              </div>
            </dl>
          </div>
          ) : order ? (
            <p className="m-0 text-xs text-faint">등록된 배송 정보가 없습니다.</p>
          ) : (
            <p className="m-0 text-xs text-faint">배송 정보가 없습니다.</p>
          )}
        </article>
        <article className={cn(cardClass, "mt-3 p-4 max-mobile:mt-3.5 max-mobile:p-4.5")}>
          <div className="mb-3.75 flex items-center justify-between text-xs font-extrabold max-mobile:mb-4.25 max-mobile:text-[13px]">
            <span>
              <span className="mr-1.75 text-info-accent">✓</span> 처리 이력
            </span>
            <span className="text-[10px] font-semibold text-faint">{histories.length}건</span>
          </div>
          {histories.length ? (
            <div className="space-y-3">
              {histories.map((history) => (
                <div
                  className="rounded-md border border-[#edf0f4] bg-[#fbfcff] p-3.5"
                  key={history.historyId}
                >
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <strong className="text-xs">
                      {history.actionLabel ?? history.finalAction}
                    </strong>
                    {history.aiDecision && (
                      <Badge tone="resolved" size="sm" className="shrink-0">
                        {aiDecisionLabel[history.aiDecision]}
                      </Badge>
                    )}
                  </div>
                  {history.finalResponse && (
                    <p className="mb-2 whitespace-pre-wrap text-[11px] leading-[1.6] text-muted">
                      {history.finalResponse}
                    </p>
                  )}
                  {history.note && (
                    <p className="mb-2 text-[11px] leading-[1.6] text-muted">
                      이관 메모: {history.note}
                    </p>
                  )}
                  <p className="m-0 text-[10px] text-timestamp">
                    {history.agentId} · {formatDateTime(history.createdAt)}
                    {history.aiConfidenceScore
                      ? ` · AI 신뢰도 ${history.aiConfidenceScore}/5점`
                      : ""}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 text-xs text-faint">아직 등록된 처리 이력이 없습니다.</p>
          )}
        </article>
      </div>
    </section>
  );
}
