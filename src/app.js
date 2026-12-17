import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.js'
import { router } from './routes/index.js'
import { errorHandler } from './middleware/errorHandler.js'

export const app = express()

app.use(helmet())
app.use(cors({ origin: env.clientOrigin }))
app.use(express.json({ limit: '100kb' }))
app.use('/api', router)
app.use((req, res) => res.status(404).json({ message: 'Not found.' }))
app.use(errorHandler)
