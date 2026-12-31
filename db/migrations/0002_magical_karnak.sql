CREATE TYPE "public"."book_orientation" AS ENUM('cover', 'spine');--> statement-breakpoint
ALTER TABLE "product" ADD COLUMN "orientation" "book_orientation";