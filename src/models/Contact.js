import { query } from '../config/db.js'
import { createValidator } from './validation.js'

export const CONTACT_STATUSES = ['new', 'contacted', 'converted', 'closed']
// 'enquiry' = vehicle form (home page and SLX business pages)
// 'contact' = Contact Us page message form
// 'demo'    = "Book a test ride" window
export const FORM_TYPES = ['enquiry', 'contact', 'demo']

const SEARCH_COLUMNS = ['name', 'phone', 'email', 'pincode', 'city', 'model', 'subject', 'message']
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

// The admin panel reads `_id` and camelCase names
const toContact = (row) => ({
  _id: row.id,
  formType: row.form_type,
  name: row.name,
  phone: row.phone,
  email: row.email,
  pincode: row.pincode,
  city: row.city,
  model: row.model,
  quantity: row.quantity ?? undefined,
  subject: row.subject,
  message: row.message,
  source: row.source,
  status: row.status,
  notes: row.notes,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

function validate(input) {
  const v = createValidator()
  const { formType } = input
  const contact = {
    formType,
    name: v.text('name', input.name, { max: 100, required: 'Name is required' }),
    phone: v.text('phone', input.phone, { max: 10, required: 'Phone number is required' }),
    email: v.text('email', input.email, { max: 200 }).toLowerCase(),
    pincode: v.text('pincode', input.pincode, { max: 120, required: formType === 'enquiry' && 'Pin code or area is required' }),
    city: v.text('city', input.city, { max: 100, required: formType === 'demo' && 'City is required' }),
    model: v.text('model', input.model, { max: 100, required: formType !== 'contact' && 'Model is required' }),
    subject: v.text('subject', input.subject, { max: 200 }),
    message: v.text('message', input.message, { max: 3000 }),
    // Which page the enquiry came from, e.g. "/", "/slx-150"
    source: v.text('source', input.source, { max: 200 }),
    quantity: null,
  }
  if (!/^[6-9]\d{9}$/.test(contact.phone)) v.fail('phone', 'Enter a valid 10-digit Indian mobile number')
  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) v.fail('email', 'Enter a valid email address')

  const quantity = v.text('quantity', input.quantity, { max: 20 })
  if (quantity) {
    contact.quantity = Number(quantity)
    if (!Number.isInteger(contact.quantity) || contact.quantity < 1 || contact.quantity > 100000) {
      v.fail('quantity', 'Quantity must be a whole number from 1 to 100000')
    }
  }
  v.check()
  return contact
}

export async function createContact(input) {
  const c = validate(input)
  const now = new Date()
  const { insertId } = await query(
    `INSERT INTO contacts
       (form_type, name, phone, email, pincode, city, model, quantity, subject, message, source, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`,
    [c.formType, c.name, c.phone, c.email, c.pincode, c.city, c.model, c.quantity, c.subject, c.message, c.source, now, now]
  )
  return insertId
}

export async function findContact(id) {
  const [row] = await query('SELECT * FROM contacts WHERE id = ?', [id])
  return row ? toContact(row) : null
}

// page and limit must already be whole numbers
export async function listContacts({ formType, status, search, page, limit }) {
  const where = []
  const params = []
  if (formType) {
    where.push('form_type = ?')
    params.push(formType)
  }
  if (status) {
    where.push('status = ?')
    params.push(status)
  }
  if (search) {
    const pattern = `%${search.replace(/[!%_]/g, '!$&')}%`
    where.push(`(${SEARCH_COLUMNS.map((column) => `${column} LIKE ? ESCAPE '!'`).join(' OR ')})`)
    params.push(...SEARCH_COLUMNS.map(() => pattern))
  }
  const filter = where.length ? `WHERE ${where.join(' AND ')}` : ''

  const [rows, [{ total }]] = await Promise.all([
    query(`SELECT * FROM contacts ${filter} ORDER BY created_at DESC, id DESC LIMIT ${Number(limit)} OFFSET ${Number((page - 1) * limit)}`, params),
    query(`SELECT COUNT(*) AS total FROM contacts ${filter}`, params),
  ])
  return { items: rows.map(toContact), total }
}

// Counts for all forms, or for one form type. `byType` always covers every form.
export async function contactStats(formType) {
  // "Today" starts at midnight in India, wherever the server is
  const startOfToday = new Date(Math.floor((Date.now() + INDIA_OFFSET_MS) / DAY_MS) * DAY_MS - INDIA_OFFSET_MS)
  const rows = await query(
    `SELECT form_type, status, COUNT(*) AS total, COUNT(CASE WHEN created_at >= ? THEN 1 END) AS today
     FROM contacts GROUP BY form_type, status`,
    [startOfToday]
  )

  const stats = { total: 0, today: 0, ...Object.fromEntries(CONTACT_STATUSES.map((s) => [s, 0])) }
  const byType = Object.fromEntries(FORM_TYPES.map((t) => [t, { total: 0, new: 0 }]))
  for (const row of rows) {
    byType[row.form_type].total += row.total
    if (row.status === 'new') byType[row.form_type].new += row.total
    if (formType && row.form_type !== formType) continue
    stats.total += row.total
    stats.today += row.today
    stats[row.status] += row.total
  }
  return { ...stats, byType }
}

export async function updateContact(id, { status, notes }) {
  const v = createValidator()
  const set = ['updated_at = ?']
  const params = [new Date()]
  if (status !== undefined) {
    if (!CONTACT_STATUSES.includes(status)) v.fail('status', 'Invalid status')
    set.push('status = ?')
    params.push(status)
  }
  if (notes !== undefined) {
    set.push('notes = ?')
    params.push(v.text('notes', notes, { max: 2000 }))
  }
  v.check()
  await query(`UPDATE contacts SET ${set.join(', ')} WHERE id = ?`, [...params, id])
  return findContact(id)
}

export async function deleteContact(id) {
  const { affectedRows } = await query('DELETE FROM contacts WHERE id = ?', [id])
  return affectedRows > 0
}
