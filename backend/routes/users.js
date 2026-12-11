const express = require('express')
const router = express.Router()

const bcrypt = require('bcryptjs')
const { PrismaClient } = require('@prisma/client')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')

const autenticacao = require('../middleware/autenticacao')
const enviarEmail = require('../services/email')
const limiteRecuperacao = require('../middleware/limiteRecuperacao')

const prisma = new PrismaClient()

// ROTA DE TESTE
router.get('/teste', (req, res) => {
  res.json({
    mensagem: 'A rota users está funcionando!'
  })
})

// LOGIN DE CLIENTE OU FUNCIONÁRIO
router.post('/login', async (req, res) => {
  try {
    const { email, senha } = req.body

    if (
      typeof email !== 'string' ||
      typeof senha !== 'string' ||
      !email.trim() ||
      !senha
    ) {
      return res.status(400).json({
        mensagem: 'E-mail e senha são obrigatórios.'
      })
    }

    const emailNormalizado = email.trim().toLowerCase()

    const cliente = await prisma.cliente.findFirst({
      where: { email: emailNormalizado }
    })

    const funcionario = await prisma.funcionario.findFirst({
      where: { email: emailNormalizado }
    })

    if (cliente && funcionario) {
      return res.status(409).json({
        mensagem: 'E-mail associado a mais de uma conta. Entre em contato com o suporte.'
      })
    }

    const usuario = cliente || funcionario
    const tipo = cliente ? 'cliente' : 'funcionario'

    if (!usuario) {
      return res.status(401).json({
        mensagem: 'E-mail ou senha inválidos.'
      })
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha)

    if (!senhaValida) {
      return res.status(401).json({
        mensagem: 'E-mail ou senha inválidos.'
      })
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET não foi configurado.')

      return res.status(500).json({
        mensagem: 'Erro de configuração do servidor.'
      })
    }

    const cpfUsuario = tipo === 'cliente'
      ? usuario.CPF_cliente
      : usuario.CPF_funcionario

    const token = jwt.sign(
      {
        tipo,
        cpf: cpfUsuario,
        cargo: tipo === 'funcionario' ? usuario.cargo : null
      },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    )

    return res.status(200).json({
      mensagem: 'Login realizado com sucesso.',
      tipo,
      token,
      usuario: {
        nome: usuario.nome,
        email: usuario.email,
        cpf: cpfUsuario,
        cargo: tipo === 'funcionario' ? usuario.cargo : null
      }
    })

  } catch (error) {
    console.error('Erro ao fazer login:', error)

    return res.status(500).json({
      mensagem: 'Erro interno do servidor.'
    })
  }
})

// CADASTRO DE CLIENTE
router.post('/', async (req, res) => {
  try {
    const { cpf, nome, email, telefone, endereco, senha } = req.body

    const campos = {
      cpf,
      nome,
      email,
      telefone,
      endereco,
      senha
    }

    for (const [campo, valor] of Object.entries(campos)) {
      if (typeof valor !== 'string' || !valor.trim()) {
        return res.status(400).json({
          mensagem: `O campo ${campo} é obrigatório e deve ser válido.`
        })
      }
    }

    const cpfNormalizado = cpf.trim()
    const nomeNormalizado = nome.trim()
    const emailNormalizado = email.trim().toLowerCase()
    const telefoneNormalizado = telefone.trim()
    const enderecoNormalizado = endereco.trim()

    if (cpfNormalizado.length > 15) {
      return res.status(400).json({
        mensagem: 'O CPF deve ter no máximo 15 caracteres.'
      })
    }

    if (nomeNormalizado.length > 100) {
      return res.status(400).json({
        mensagem: 'O nome deve ter no máximo 100 caracteres.'
      })
    }

    if (
      emailNormalizado.length > 55 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)
    ) {
      return res.status(400).json({
        mensagem: 'Informe um e-mail válido com até 55 caracteres.'
      })
    }

    if (telefoneNormalizado.length > 20) {
      return res.status(400).json({
        mensagem: 'O telefone deve ter no máximo 20 caracteres.'
      })
    }

    if (enderecoNormalizado.length > 100) {
      return res.status(400).json({
        mensagem: 'O endereço deve ter no máximo 100 caracteres.'
      })
    }

    if (Buffer.byteLength(senha, 'utf8') > 72) {
      return res.status(400).json({
        mensagem: 'A senha ultrapassa o limite permitido.'
      })
    }

    const clienteExistente = await prisma.cliente.findFirst({
      where: { email: emailNormalizado }
    })

    const funcionarioExistente = await prisma.funcionario.findFirst({
      where: { email: emailNormalizado }
    })

    if (clienteExistente || funcionarioExistente) {
      return res.status(409).json({
        mensagem: 'Este e-mail já está cadastrado no sistema.'
      })
    }

    const senhaHash = await bcrypt.hash(senha, 10)

    const cliente = await prisma.cliente.create({
      data: {
        CPF_cliente: cpfNormalizado,
        nome: nomeNormalizado,
        email: emailNormalizado,
        telefone: telefoneNormalizado,
        endereco: enderecoNormalizado,
        senha: senhaHash
      }
    })

    return res.status(201).json({
      mensagem: 'Cliente cadastrado com sucesso.',
      cliente: {
        nome: cliente.nome,
        email: cliente.email
      }
    })

  } catch (error) {
    console.error('Erro ao cadastrar cliente:', error)

    if (error.code === 'P2002') {
      return res.status(409).json({
        mensagem: 'CPF ou e-mail já cadastrado.'
      })
    }

    if (error.code === 'P2000') {
      return res.status(400).json({
        mensagem: 'Um dos campos ultrapassou o limite permitido.'
      })
    }

    return res.status(500).json({
      mensagem: 'Erro ao cadastrar cliente.'
    })
  }
})

// CONSULTAR PERFIL E HISTÓRICO DE PEDIDOS DO CLIENTE
router.get('/perfil/:cpf', autenticacao, async (req, res) => {
  try {
    if (req.usuario.tipo !== 'cliente') {
      return res.status(403).json({
        mensagem: 'Apenas clientes podem acessar este perfil.'
      })
    }

    if (req.usuario.cpf !== req.params.cpf) {
      return res.status(403).json({
        mensagem: 'Você não tem permissão para acessar este perfil.'
      })
    }

    const cliente = await prisma.cliente.findUnique({
      where: {
        CPF_cliente: req.params.cpf
      },
      select: {
        CPF_cliente: true,
        nome: true,
        email: true,
        telefone: true,
        endereco: true
      }
    })

    if (!cliente) {
      return res.status(404).json({
        mensagem: 'Cliente não encontrado.'
      })
    }

    const pedidos = await prisma.pedido.findMany({
      where: {
        cliente_CPF_cliente: cliente.CPF_cliente
      },
      orderBy: {
        data: 'desc'
      }
    })

    const pedidosComItens = await Promise.all(
      pedidos.map(async (pedido) => {
        const itens = await prisma.itempedido.findMany({
          where: {
            pedido_idpedido: pedido.idpedido
          }
        })

        const idsProdutos = [
          ...new Set(itens.map(item => item.produto_idprodutos))
        ]

        const produtos = await prisma.produto.findMany({
          where: {
            idprodutos: {
              in: idsProdutos
            }
          },
          select: {
            idprodutos: true,
            nome: true,
            descricao: true,
            imagem: true,
            categoria: true
          }
        })

        const produtosPorId = new Map(
          produtos.map(produto => [
            produto.idprodutos,
            produto
          ])
        )

        return {
          idpedido: pedido.idpedido,
          data: pedido.data,
          pagamento: pedido.pagamento,
          status: pedido.status,
          status_pagamento: pedido.status_pagamento,
          valor_total: Number(pedido.valor_total),
          itens: itens.map(item => ({
            quantidade: item.quantidade,
            preco: Number(item.preco),
            produto: produtosPorId.get(item.produto_idprodutos) || null
          }))
        }
      })
    )

    return res.status(200).json({
      cliente,
      pedidos: pedidosComItens
    })

  } catch (error) {
    console.error('Erro ao consultar perfil:', error)

    return res.status(500).json({
      mensagem: 'Não foi possível carregar o perfil do cliente.'
    })
  }
})

// SOLICITAR RECUPERAÇÃO DE SENHA
router.post('/recuperar-senha', limiteRecuperacao, async (req, res) => {
  try {
    const { email, tipo } = req.body

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      !['cliente', 'funcionario'].includes(tipo)
    ) {
      return res.status(400).json({
        mensagem: 'Informe um e-mail e um tipo de conta válido.'
      })
    }

    const emailNormalizado = email.trim().toLowerCase()

    const usuario = tipo === 'cliente'
      ? await prisma.cliente.findFirst({
          where: { email: emailNormalizado }
        })
      : await prisma.funcionario.findFirst({
          where: { email: emailNormalizado }
        })

    const resposta = {
      mensagem: 'Se os dados estiverem cadastrados, você receberá um código por e-mail.'
    }

    if (!usuario) {
      return res.status(200).json(resposta)
    }

    const codigo = crypto.randomInt(100000, 1000000).toString()

    const tokenHash = crypto
      .createHash('sha256')
      .update(codigo)
      .digest('hex')

    const expiracao = new Date(Date.now() + 15 * 60 * 1000)

    await prisma.tokenrecuperacao.deleteMany({
      where: {
        email: emailNormalizado,
        tipo,
        utilizado: false
      }
    })

    await prisma.tokenrecuperacao.create({
      data: {
        email: emailNormalizado,
        tipo,
        token_hash: tokenHash,
        expiracao
      }
    })

    await enviarEmail(
      emailNormalizado,
      'Recuperação de senha - Mariflex',
      `Seu código de recuperação é: ${codigo}\n\nEle é válido por 15 minutos e só pode ser utilizado uma vez.\n\nSe você não solicitou essa recuperação, ignore este e-mail.`
    )

    return res.status(200).json(resposta)

  } catch (error) {
    console.error('Erro ao solicitar recuperação:', error)

    return res.status(500).json({
      mensagem: 'Não foi possível solicitar a recuperação de senha.'
    })
  }
})

// REDEFINIR SENHA
router.post('/redefinir-senha', async (req, res) => {
  try {
    const { email, tipo, codigo, novaSenha } = req.body

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      !['cliente', 'funcionario'].includes(tipo) ||
      typeof codigo !== 'string' ||
      !/^\d{6}$/.test(codigo) ||
      typeof novaSenha !== 'string' ||
      novaSenha.length < 8
    ) {
      return res.status(400).json({
        mensagem: 'Informe os dados corretamente. A nova senha deve ter pelo menos 8 caracteres.'
      })
    }

    if (Buffer.byteLength(novaSenha, 'utf8') > 72) {
      return res.status(400).json({
        mensagem: 'A nova senha ultrapassa o limite permitido.'
      })
    }

    const emailNormalizado = email.trim().toLowerCase()

    const registro = await prisma.tokenrecuperacao.findFirst({
      where: {
        email: emailNormalizado,
        tipo,
        utilizado: false
      },
      orderBy: {
        criado_em: 'desc'
      }
    })

    if (!registro) {
      return res.status(400).json({
        mensagem: 'Código inválido ou expirado.'
      })
    }

    if (
      registro.expiracao <= new Date() ||
      registro.tentativas >= 5
    ) {
      return res.status(400).json({
        mensagem: 'Código expirado ou limite de tentativas atingido.'
      })
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(codigo)
      .digest('hex')

    if (registro.token_hash !== tokenHash) {
      await prisma.tokenrecuperacao.update({
        where: {
          id: registro.id
        },
        data: {
          tentativas: {
            increment: 1
          }
        }
      })

      return res.status(400).json({
        mensagem: 'Código inválido.'
      })
    }

    const senhaHash = await bcrypt.hash(novaSenha, 10)

    await prisma.$transaction(async (tx) => {
      if (tipo === 'cliente') {
        const resultado = await tx.cliente.updateMany({
          where: {
            email: emailNormalizado
          },
          data: {
            senha: senhaHash
          }
        })

        if (resultado.count !== 1) {
          throw new Error('Conta não encontrada.')
        }
      } else {
        const resultado = await tx.funcionario.updateMany({
          where: {
            email: emailNormalizado
          },
          data: {
            senha: senhaHash
          }
        })

        if (resultado.count !== 1) {
          throw new Error('Conta não encontrada.')
        }
      }

      await tx.tokenrecuperacao.update({
        where: {
          id: registro.id
        },
        data: {
          utilizado: true
        }
      })
    })

    return res.status(200).json({
      mensagem: 'Senha redefinida com sucesso.'
    })

  } catch (error) {
    console.error('Erro ao redefinir senha:', error)

    return res.status(500).json({
      mensagem: 'Não foi possível redefinir a senha.'
    })
  }
})

module.exports = router