import { pool } from "../config/db.js"

async function seed() {
  try {
    console.log("Seeding tenants for lvh.me...")

    // 1. Tenants (ID 1~4 고정)
    await pool.query(`
      INSERT IGNORE INTO tenants (id, code, name, is_active) VALUES
      (1, 'A', 'Tenant A', 1),
      (2, 'B', 'Tenant B', 1),
      (3, 'C', 'Tenant C', 1),
      (4, 'D', 'Tenant D', 1)
    `)

    // 2. Tenant Domains
    await pool.query(`
      INSERT IGNORE INTO tenant_domains (tenant_id, domain, is_active) VALUES
      (1, 'a.lvh.me', 1),
      (2, 'b.lvh.me', 1),
      (3, 'c.lvh.me', 1),
      (4, 'd.lvh.me', 1)
    `)

    console.log("Done! Tenants A/B/C/D created.")
    process.exit(0)
  } catch (e) {
    console.error("Seed failed:", e)
    process.exit(1)
  }
}

seed()