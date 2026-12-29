import * as contacts from '../models/Contact.js'

const { CONTACT_STATUSES, FORM_TYPES } = contacts

const oneOf = (list, value) => (list.includes(value) ? value : undefined)
const notFound = (res) => res.status(404).json({ message: 'Enquiry not found' })

export function checkContactId(req, res, next) {
  if (!/^\d{1,10}$/.test(req.params.id)) return res.status(400).json({ message: 'Invalid id' })
  next()
}

// POST /api/contacts  (public)
export async function createContact(req, res) {
  const body = req.body || {}
  const id = await contacts.createContact({
    ...body,
    formType: oneOf(FORM_TYPES, body.formType) || 'enquiry',
    // Accept "+91 98765 43210", "098765..." etc. — keep the last 10 digits
    phone: String(body.phone || '').replace(/\D/g, '').slice(-10),
  })
  res.status(201).json({ message: 'Thank you! Our team will contact you shortly.', id })
}

// GET /api/contacts?page=1&limit=20&status=new&search=rahul  (admin)
export async function listContacts(req, res) {
  const page = Math.min(1e6, Math.max(1, parseInt(req.query.page, 10) || 1))
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20))
  const { items, total } = await contacts.listContacts({
    page,
    limit,
    status: oneOf(CONTACT_STATUSES, req.query.status),
    formType: oneOf(FORM_TYPES, req.query.formType),
    search: String(req.query.search || '').trim().slice(0, 100),
  })
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) })
}

// GET /api/contacts/stats?formType=enquiry  (admin)
// `byType` holds the per-form totals and "new" counts used by the sidebar badges
export async function contactStats(req, res) {
  res.json(await contacts.contactStats(oneOf(FORM_TYPES, req.query.formType)))
}

// PATCH /api/contacts/:id  (admin) — update status / notes
export async function updateContact(req, res) {
  const { status, notes } = req.body || {}
  const contact = await contacts.updateContact(req.params.id, { status, notes })
  if (!contact) return notFound(res)
  res.json(contact)
}

// DELETE /api/contacts/:id  (admin)
export async function deleteContact(req, res) {
  if (!(await contacts.deleteContact(req.params.id))) return notFound(res)
  res.json({ message: 'Enquiry deleted' })
}
