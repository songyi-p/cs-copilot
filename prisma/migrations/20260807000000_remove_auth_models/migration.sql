-- DropForeignKey
ALTER TABLE "Agent"
DROP CONSTRAINT IF EXISTS "Agent_userId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "Agent_userId_key";

-- AlterTable
ALTER TABLE "Agent"
DROP COLUMN "userId";

-- DropTable
DROP TABLE IF EXISTS "Account";
DROP TABLE IF EXISTS "Session";
DROP TABLE IF EXISTS "VerificationToken";
DROP TABLE IF EXISTS "Authenticator";
DROP TABLE IF EXISTS "User";
