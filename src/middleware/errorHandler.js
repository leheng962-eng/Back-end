// Every error ends up here, so the API always answers with the same JSON shape.
export function errorHandler(err, req, res, next) {
  // Prisma code P2002 = a unique column already has this value.
  if (err.code === 'P2002') return res.status(409).json({ message: 'That record already exists.' })

  const status = err.status || 500
  if (status >= 500) console.error(err)
  res.status(status).json({
    message: status >= 500 ? 'Something went wrong on the server.' : err.message,
    fields: err.fields,
  })
}
