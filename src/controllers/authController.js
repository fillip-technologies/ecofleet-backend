import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { findAdminByEmail, recordLogin, setPassword } from '../models/Admin.js'

const signToken = (admin) =>
  jwt.sign({ id: admin.id }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  })

// Compared against when the email is unknown, so a failed login takes the same
// time whether or not the account exists (prevents email enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 12)

const publicAdmin = (admin) => ({ id: admin.id, name: admin.name, email: admin.email })

// POST /api/auth/login
export async function login(req, res) {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' })

  const admin = await findAdminByEmail(email)
  const valid = await bcrypt.compare(password, admin?.passwordHash || DUMMY_HASH)
  if (!admin || !valid) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }

  await recordLogin(admin.id)

  res.json({ token: signToken(admin), admin: publicAdmin(admin) })
}

// GET /api/auth/me
export function me(req, res) {
  res.json({ admin: publicAdmin(req.admin) })
}

// PATCH /api/auth/password
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body || {}
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Current and new password are required' })
  }
  if (String(newPassword).length < 8) {
    return res.status(400).json({ message: 'New password must be at least 8 characters' })
  }

  const { admin } = req
  if (!(await bcrypt.compare(String(currentPassword), admin.passwordHash))) {
    // Not 401: the admin panel treats that as an expired session and logs out
    return res.status(400).json({ message: 'Current password is incorrect' })
  }
  await setPassword(admin.id, String(newPassword)) // also invalidates older tokens

  // Hand back a fresh token so the current session stays logged in
  res.json({ message: 'Password updated', token: signToken(admin) })
}
