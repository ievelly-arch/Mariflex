const { PrismaClient } = require('@prisma/client')
const autenticacao = require('./autenticacao')

const banco = new PrismaClient()

async function administrador(req, res, next) {
  autenticacao(req, res, async () => {
    try {
      if (!req.usuario || req.usuario.tipo !== 'funcionario') {
        return res.status(403).json({
          mensagem: 'Acesso permitido apenas a funcionários administradores.'
        })
      }

      const funcionario = await banco.funcionario.findUnique({
        where: {
          CPF_funcionario: req.usuario.cpf
        },
        select: {
          CPF_funcionario: true,
          nome: true,
          cargo: true
        }
      })

      if (
        !funcionario ||
        typeof funcionario.cargo !== 'string' ||
        funcionario.cargo.trim().toLowerCase() !== 'administrador'
      ) {
        return res.status(403).json({
          mensagem: 'Acesso restrito ao administrador do sistema.'
        })
      }

      req.administrador = funcionario

      return next()

    } catch (error) {
      console.error('Erro ao verificar administrador:', error)

      return res.status(500).json({
        mensagem: 'Erro ao verificar permissões administrativas.'
      })
    }
  })
}

module.exports = administrador