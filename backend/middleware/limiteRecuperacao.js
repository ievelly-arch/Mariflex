const rateLimit = require('express-rate-limit')

const limiteRecuperacao = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,

  message: {
    mensagem: 'Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.'
  }
})

module.exports = limiteRecuperacao