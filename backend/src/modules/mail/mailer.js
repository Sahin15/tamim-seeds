import nodemailer from 'nodemailer'
import { env } from '../../config/env.js'

let transport

function getTransport() {
  if (!env.SMTP_HOST) return null
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  }
  return transport
}

export async function sendMail({ to, subject, text, html }) {
  const mailer = getTransport()
  if (!mailer) {
    console.log(`[mail:dev] to=${to}\nsubject=${subject}\n${text || ''}`)
    return { mocked: true }
  }
  await mailer.sendMail({
    from: env.SMTP_FROM,
    to,
    subject,
    text,
    html: html || undefined,
  })
  return { mocked: false }
}
