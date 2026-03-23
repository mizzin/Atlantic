import dotenv from "dotenv"
dotenv.config() // backend/.env 자동 인식

import mysql from "mysql2/promise"

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
})

export async function dbQuery(sql, params = []) {
  const [rows] = await pool.query(sql, params)
  return rows
}

console.log("[DB CONFIG CHECK]", {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password_exists: !!process.env.DB_PASSWORD,
  name: process.env.DB_NAME,
})
