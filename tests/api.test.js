// Run with "npm test" while the database is running and seeded.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/app.js'
import { prisma } from '../src/config/prisma.js'

let server, base, memberToken, adminToken
const email = `test-${Date.now()}@example.test`

const call = async (path, { token, body } = {}) => {
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  })
  return { status: res.status, data: await res.json() }
}

before(async () => {
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`
})
after(async () => {
  await prisma.user.deleteMany({ where: { email } }) // clean up the test account
  await prisma.$disconnect()
  server.close()
})

test('register rejects bad input', async () => {
  const r = await call('/auth/register', { body: { fullName: '', email: 'x', phone: '1', password: 'short' } })
  assert.equal(r.status, 400)
  assert.ok(r.data.fields.email && r.data.fields.password)
})

test('register creates a MEMBER even if role=ADMIN is sent', async () => {
  const r = await call('/auth/register', { body: { fullName: 'Test Person', email, phone: '0812345678', password: 'Passw0rd!', role: 'ADMIN' } })
  assert.equal(r.status, 201)
  assert.equal(r.data.user.role, 'MEMBER')
  assert.equal(r.data.user.passwordHash, undefined)
  memberToken = r.data.token
  const saved = await prisma.user.findUnique({ where: { email }, include: { member: true } })
  assert.match(saved.passwordHash, /^\$2/)
  assert.ok(saved.member)
})

test('duplicate email is refused', async () => {
  const r = await call('/auth/register', { body: { fullName: 'Test Person', email, phone: '0812345678', password: 'Passw0rd!' } })
  assert.equal(r.status, 409)
})

test('wrong password is refused', async () => {
  assert.equal((await call('/auth/login', { body: { email, password: 'nope' } })).status, 401)
})

test('admin can log in', async () => {
  const r = await call('/auth/login', { body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } })
  assert.equal(r.status, 200)
  adminToken = r.data.token
})

test('dashboard is for admins only', async () => {
  assert.equal((await call('/admin/dashboard')).status, 401)
  assert.equal((await call('/admin/dashboard', { token: 'garbage' })).status, 401)
  assert.equal((await call('/admin/dashboard', { token: memberToken })).status, 403)
})

test('dashboard numbers match the database', async () => {
  const { status, data } = await call('/admin/dashboard', { token: adminToken })
  assert.equal(status, 200)
  const [row] = await prisma.$queryRaw`SELECT COUNT(*)::int AS members,
    (SELECT COALESCE(SUM(amount),0)::float FROM payments WHERE status='PAID') AS revenue FROM members`
  assert.equal(data.stats.totalMembers, row.members)
  assert.equal(data.stats.totalRevenue, row.revenue)
  assert.equal(data.revenueByMonth.length, 6)
})

test('public endpoints work', async () => {
  for (const path of ['/public/plans', '/public/classes/today', '/public/trainers']) {
    assert.equal((await call(path)).status, 200)
  }
})
