import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'

let pool

const settings = () => ({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  charset: 'utf8mb4_unicode_ci',
  timezone: 'Z', // dates are stored in UTC
})

// Hosting panels create the database for you. On your own computer it is created here on the first start.
async function ensureDatabase(name) {
  const connection = await mysql.createConnection(settings())
  try {
    await connection.query('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', [name])
  } finally {
    await connection.end()
  }
}

async function createTables() {
  const sql = await readFile(new URL('../../database/schema.sql', import.meta.url), 'utf8')
  const statements = sql.replace(/^\s*--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean)
  for (const statement of statements) await pool.query(statement)
}

export async function connectDB() {
  const { DB_NAME, DB_USER } = process.env
  if (!DB_NAME || !DB_USER) throw new Error('DB_NAME and DB_USER are not set. Copy .env.example to .env and fill it in.')

  pool = mysql.createPool({ ...settings(), database: DB_NAME, connectionLimit: 10 })
  try {
    await pool.query('SELECT 1')
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      throw new Error(`MySQL is not running on ${settings().host}:${settings().port}. With XAMPP: open its Control Panel, start MySQL, and set DB_PORT in .env to the port shown there.`, { cause: err })
    }
    if (err.code !== 'ER_BAD_DB_ERROR') throw err
    await ensureDatabase(DB_NAME)
  }
  await createTables()
  console.log(`MySQL connected: ${settings().host}/${DB_NAME}`)
}

export const closeDB = () => pool?.end()

// Values always go in `params`, never into the SQL text
export async function query(sql, params = []) {
  const [result] = await pool.execute(sql, params)
  return result
}

// Runs fn with one connection; everything it changes is saved together or not at all
export async function transaction(fn) {
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const result = await fn(async (sql, params = []) => (await connection.execute(sql, params))[0])
    await connection.commit()
    return result
  } catch (err) {
    await connection.rollback().catch(() => {})
    throw err
  } finally {
    connection.release()
  }
}
