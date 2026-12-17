import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { prisma } from '../config/prisma.js'
import { HttpError } from '../utils/HttpError.js'

/** Requires a valid "Authorization: Bearer <token>" header. */
export async function requireAuth(req, res, next) {
  const [type, token] = (req.headers.authorization || '').split(' ')
  if (type !== 'Bearer' || !token) throw new HttpError(401, 'Please log in first.')

  let payload
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] })
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.')
  }

  // Read the user again so that disabled accounts and role changes apply at once.
  const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } })
  if (!user || !user.isActive) throw new HttpError(401, 'This account is no longer active.')
  req.user = user
  next()
}

/** Use after requireAuth, e.g. requireRole('ADMIN'). */
export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'You do not have access to this.')
  next()
}
