import { HttpError } from '../utils/HttpError.js'

/** Checks req.body against a Zod schema and replaces it with the cleaned data. */
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {})
  if (!result.success) {
    const fields = {}
    for (const issue of result.error.issues) fields[issue.path[0]] ??= issue.message
    throw new HttpError(400, 'Please check the highlighted fields.', fields)
  }
  req.body = result.data
  next()
}
