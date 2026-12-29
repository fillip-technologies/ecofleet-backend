import bcrypt from 'bcryptjs'
import { query } from '../config/db.js'

const toAdmin = (row) =>
  row && {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    passwordChangedAt: row.password_changed_at,
  }

const hash = (password) => bcrypt.hash(password, 12)

export const findAdminById = async (id) => toAdmin((await query('SELECT * FROM admins WHERE id = ?', [id]))[0])
export const findAdminByEmail = async (email) => toAdmin((await query('SELECT * FROM admins WHERE email = ?', [email]))[0])

export async function createAdmin({ name, email, password }) {
  await query('INSERT INTO admins (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)', [
    name, email, await hash(password), new Date(),
  ])
}

// Also logs out other sessions: tokens issued before password_changed_at are rejected.
// 1s back-dated so a token signed right after the change is still accepted.
export async function setPassword(id, password) {
  await query('UPDATE admins SET password_hash = ?, password_changed_at = ? WHERE id = ?', [
    await hash(password), new Date(Date.now() - 1000), id,
  ])
}

export const setName = (id, name) => query('UPDATE admins SET name = ? WHERE id = ?', [name, id])
export const recordLogin = (id) => query('UPDATE admins SET last_login_at = ? WHERE id = ?', [new Date(), id])

// JWT `iat` is in seconds
export const changedPasswordAfter = (admin, tokenIssuedAt) =>
  Boolean(admin.passwordChangedAt) && tokenIssuedAt * 1000 < admin.passwordChangedAt.getTime()
