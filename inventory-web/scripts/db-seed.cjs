/**
 * Runs supabase/seed.sql against the local stack and prints setup hints on failure.
 */
const { spawnSync } = require("child_process");
const path = require("path");

const projectRoot = path.join(__dirname, "..");

const result = spawnSync(
  "npx",
  ["--yes", "supabase@latest", "db", "query", "--local", "-f", "supabase/seed.sql"],
  { cwd: projectRoot, stdio: "inherit", shell: true, env: process.env }
);

if (result.status !== 0) {
  console.error("\n--- db:seed failed (local Postgres not reachable) ---\n");
  console.error("Local seed targets 127.0.0.1:54322. That only exists after:\n");
  console.error("  1. Docker Desktop is installed, running, and healthy.");
  console.error("  2. From this folder (inventory-web):  npx supabase start");
  console.error("  3. Then:  npm run db:seed\n");
  console.error("If you use a hosted Supabase project only (no local Docker):\n");
  console.error("  npm run db:link   # once");
  console.error("  npm run db:seed:linked\n");
  process.exit(result.status ?? 1);
}
