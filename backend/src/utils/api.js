export class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST', details) {
    super(message)
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}

export function ok(res, data, status = 200) {
  return res.status(status).json({ data })
}

export function okList(res, data, meta) {
  return res.status(200).json({ data, meta })
}
