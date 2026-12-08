const nodemailer = require('nodemailer')

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD
  }
})

async function enviarEmail(destinatario, assunto, mensagem) {
  try {
    const resultado = await transporter.sendMail({
      from: `"Mariflex" <${process.env.EMAIL_USER}>`,
      to: destinatario,
      subject: assunto,
      text: mensagem
    })

    return resultado

  } catch (error) {
    console.error('Erro ao enviar e-mail:', error)
    throw new Error('Não foi possível enviar o e-mail.')
  }
}

module.exports = enviarEmail