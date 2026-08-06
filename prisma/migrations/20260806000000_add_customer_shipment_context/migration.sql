-- CreateEnum
CREATE TYPE "FulfillmentStatus" AS ENUM (
    'UNFULFILLED',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'RETURNED'
);

-- AlterTable
ALTER TABLE "Customer"
ADD COLUMN "phone" TEXT NOT NULL DEFAULT '',
ADD COLUMN "email" TEXT NOT NULL DEFAULT '';

ALTER TABLE "Customer"
ALTER COLUMN "phone" DROP DEFAULT,
ALTER COLUMN "email" DROP DEFAULT;

-- CreateTable
CREATE TABLE "Shipment" (
    "shipmentId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "fulfillmentStatus" "FulfillmentStatus" NOT NULL,
    "recipientName" TEXT NOT NULL,
    "recipientPhone" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "address1" TEXT NOT NULL,
    "address2" TEXT,
    "shippedAt" TIMESTAMP(3),
    "carrier" TEXT,
    "trackingNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("shipmentId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_orderId_key" ON "Shipment"("orderId");

-- CreateIndex
CREATE INDEX "Shipment_fulfillmentStatus_idx" ON "Shipment"("fulfillmentStatus");

-- AddForeignKey
ALTER TABLE "Shipment"
ADD CONSTRAINT "Shipment_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "Order"("orderId")
ON DELETE CASCADE ON UPDATE CASCADE;
