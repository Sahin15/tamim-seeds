export function parsePage(req, { defaultLimit = 50, maxLimit = 200 } = {}) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(
    Math.max(1, Number.parseInt(req.query.limit, 10) || defaultLimit),
    maxLimit,
  )
  return { page, limit, skip: (page - 1) * limit }
}

export function pageMeta(total, page, limit) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / Math.max(1, limit))),
  }
}
