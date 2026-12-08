const jwt = require('jsonwebtoken')

function autenticacao(req, res, next) {
  const cabecalho = req.headers.authorization

  if (!cabecalho || !cabecalho.startsWith('Bearer ')) {
    return res.status(401).json({
      mensagem: 'Autenticação necessária.'
    })
  }

  const partes = cabecalho.split(' ')

  if (partes.length !== 2 || !partes[1]) {
    return res.status(401).json({
      mensagem: 'Formato de token inválido.'
    })
  }

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET não foi configurado.')

    return res.status(500).json({
      mensagem: 'Erro de configuração do servidor.'
    })
  }

  try {
    req.usuario = jwt.verify(
      partes[1],
      process.env.JWT_SECRET
    )
  } catch (error) {
    return res.status(401).json({
      mensagem: 'Token inválido ou expirado. Faça login novamente.'
    })
  }

  next()
}

module.exports = autenticacao