import { AppError } from '../utils/api.js'

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)

  let status = err.statusCode || 500
  let code = err.code || 'INTERNAL_ERROR'
  let message = err.message || 'Something went wrong'
  let details = err.details

  if (err.name === 'ZodError') {
    status = 400
    code = 'VALIDATION_ERROR'
    message = 'Validation failed'
    details = err.issues?.map((i) => ({ path: i.path.join('.'), message: i.message }))
  }

  if (err.code === 11000) {
    status = 409
    code = 'CONFLICT'
    message = 'Duplicate value'
  }

  if (err.name === 'CastError') {
    status = 400
    code = 'VALIDATION_ERROR'
    message = 'Invalid id'
  }

  if (status >= 500) {
    console.error(err)
    if (process.env.NODE_ENV === 'production') message = 'Internal server error'
  }

  res.status(status).json({ error: { code, message, details } })
}

export function notFound(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'))
}
