-- Reconcile pre-existing drift between the Supabase database and the Prisma
-- schema. `User.status` was abandoned by the application (unused by the
-- datamodel); before removal it held only the legacy value 'ACTIVE' for 4
-- staff rows. `Expense.category` was missing its declared index.

-- CreateIndex
CREATE INDEX "Expense_category_idx" ON "Expense"("category");

-- AlterTable
ALTER TABLE "User" DROP COLUMN "status";

-- DropEnum
DROP TYPE "UserStatus";
