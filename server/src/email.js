import nodemailer from 'nodemailer'

// The one place that knows how email is sent. Everything else calls send({ to, subject, text, html }),
// so changing provider means writing one new adapter here.

// Logs instead of sending: used when no email credentials are set, so local development
// never emails real people by accident
export function createConsoleSender(log = console.log) {
  return {
    async send({ to, subject, text }) {
      log(`[email not sent: no credentials] To: ${to} | ${subject}\n${text}`)
    },
  }
}

// Gmail SMTP with an app password (about 500 emails a day, plenty for this project)
export function createGmailSender({ user, appPassword, fromName }) {
  const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass: appPassword } })
  return {
    async send({ to, subject, text, html }) {
      await transporter.sendMail({ from: `"${fromName}" <${user}>`, to, subject, text, html })
    },
  }
}

// Gmail when credentials are set, otherwise the console
export function createEmailSender(emailConfig) {
  return emailConfig ? createGmailSender(emailConfig) : createConsoleSender()
}
