/*
  Warnings:

  - You are about to drop the column `notifyDaysBefore` on the `ReminderItem` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ReminderItem" DROP COLUMN "notifyDaysBefore",
ALTER COLUMN "notifyChannel" SET DEFAULT 'BOTH';
