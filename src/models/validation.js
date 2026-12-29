export class ValidationError extends Error {
  constructor(errors) {
    super(Object.values(errors)[0])
    this.status = 400
    this.errors = errors
  }
}

// Collects the problems of one form. text() returns the trimmed value, so only plain text and numbers reach the database.
export function createValidator() {
  const errors = {}
  const fail = (field, message) => { errors[field] ??= message }

  return {
    fail,
    text(field, value, { max, required }) {
      if (value != null && !['string', 'number'].includes(typeof value)) {
        fail(field, `Invalid value for ${field}`)
        return ''
      }
      const result = String(value ?? '').trim()
      if (!result && required) fail(field, required)
      if (result.length > max) fail(field, `${field[0].toUpperCase()}${field.slice(1)} is too long (up to ${max} characters)`)
      return result
    },
    check() {
      if (Object.keys(errors).length) throw new ValidationError(errors)
    },
  }
}
