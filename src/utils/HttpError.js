// Throw this anywhere in a route to send a clean error response.
export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message)
    this.status = status
    this.fields = fields // optional per-field validation messages
  }
}
