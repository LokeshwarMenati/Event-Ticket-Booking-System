-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "seat_numbers" TEXT[] DEFAULT ARRAY[]::TEXT[];
