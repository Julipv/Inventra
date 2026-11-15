-- Usuario para iniciar sesión. Los existentes lo toman de su correo (parte antes de la @);
-- si se repite se agrega -2, -3...; si queda muy corto se completa con "user".
ALTER TABLE "User" ADD COLUMN "username" TEXT;

WITH base AS (
  SELECT id, "createdAt",
         lower(regexp_replace(split_part(email, '@', 1), '[^a-zA-Z0-9._-]', '', 'g')) AS b
  FROM "User"
), fixed AS (
  SELECT id, "createdAt", CASE WHEN length(b) < 3 THEN b || 'user' ELSE left(b, 26) END AS b FROM base
), numbered AS (
  SELECT id, b, row_number() OVER (PARTITION BY b ORDER BY "createdAt", id) AS n FROM fixed
)
UPDATE "User" u
SET username = CASE WHEN numbered.n = 1 THEN numbered.b ELSE numbered.b || '-' || numbered.n END
FROM numbered
WHERE u.id = numbered.id;

ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
