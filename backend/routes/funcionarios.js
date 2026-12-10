
const express = require('express')
const router = express.Router()

const bcrypt = require('bcryptjs')
const { PrismaClient } = require('@prisma/client')
const administrador = require('../middleware/administrador')

const prisma = new PrismaClient()

// LISTAR FUNCIONÁRIOS
router.get('/', administrador, async (req, res) => {
  try {
    const todosFuncionarios = await prisma.funcionario.findMany({
      select: {
        CPF_funcionario: true,
        nome: true,
        cargo: true,
        telefone_funcionario: true,
        email: true,
        salario: true,
        empresa_idempresa: true,
        ativo: true
      },
      orderBy: {
        nome: 'asc'
      }
    })

    const funcionarios = todosFuncionarios.filter(
      funcionario =>
        funcionario.cargo.trim().toLowerCase() !== 'administrador'
    )

    return res.status(200).json(funcionarios)

  } catch (error) {
    console.error('Erro ao listar funcionários:', error)

    return res.status(500).json({
      mensagem: 'Não foi possível listar os funcionários.'
    })
  }
})

// CADASTRAR FUNCIONÁRIO
router.post('/', administrador, async (req, res) => {
  try {
    const {
      cpf,
      nome,
      cargo,
      telefone,
      email,
      salario,
      empresa_idempresa,
      senha
    } = req.body

    const campos = {
      cpf,
      nome,
      cargo,
      telefone,
      email,
      senha
    }

    for (const [campo, valor] of Object.entries(campos)) {
      if (typeof valor !== 'string' || !valor.trim()) {
        return res.status(400).json({
          mensagem: `O campo ${campo} é obrigatório.`
        })
      }
    }

    if (
      cpf.trim().length > 15 ||
      nome.trim().length > 50 ||
      cargo.trim().length > 50 ||
      telefone.trim().length > 20 ||
      email.trim().length > 100
    ) {
      return res.status(400).json({
        mensagem: 'Um ou mais campos ultrapassaram o limite permitido.'
      })
    }

    const emailNormalizado = email.trim().toLowerCase()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)) {
      return res.status(400).json({
        mensagem: 'Informe um e-mail válido.'
      })
    }

    if (Buffer.byteLength(senha, 'utf8') > 72) {
      return res.status(400).json({
        mensagem: 'A senha ultrapassa o limite permitido.'
      })
    }

    if (senha.length < 8) {
      return res.status(400).json({
        mensagem: 'A senha deve ter pelo menos 8 caracteres.'
      })
    }

    if (cargo.trim().toLowerCase() === 'administrador') {
      return res.status(403).json({
        mensagem: 'Não é permitido cadastrar outro administrador.'
      })
    }

    const salarioNumerico = Number(salario)
    const empresaId = Number(empresa_idempresa)

    if (
      salario === undefined ||
      !Number.isFinite(salarioNumerico) ||
      salarioNumerico < 0 ||
      !Number.isInteger(empresaId) ||
      empresaId <= 0
    ) {
      return res.status(400).json({
        mensagem: 'Informe um salário e uma empresa válidos.'
      })
    }

    const empresa = await prisma.empresa.findUnique({
      where: {
        idempresa: empresaId
      }
    })

    if (!empresa) {
      return res.status(400).json({
        mensagem: 'Empresa não encontrada.'
      })
    }

    const clienteExistente = await prisma.cliente.findFirst({
      where: {
        email: emailNormalizado
      }
    })

    const funcionarioExistente = await prisma.funcionario.findFirst({
      where: {
        OR: [
          { email: emailNormalizado },
          { CPF_funcionario: cpf.trim() }
        ]
      }
    })

    if (clienteExistente || funcionarioExistente) {
      return res.status(409).json({
        mensagem: 'CPF ou e-mail já cadastrado.'
      })
    }

    const senhaHash = await bcrypt.hash(senha, 10)

    const funcionario = await prisma.funcionario.create({
      data: {
        CPF_funcionario: cpf.trim(),
        nome: nome.trim(),
        cargo: cargo.trim(),
        telefone_funcionario: telefone.trim(),
        email: emailNormalizado,
        salario: salarioNumerico,
        empresa_idempresa: empresaId,
        senha: senhaHash
      },
      select: {
        CPF_funcionario: true,
        nome: true,
        cargo: true,
        telefone_funcionario: true,
        email: true,
        salario: true
      }
    })

    return res.status(201).json({
      mensagem: 'Funcionário cadastrado com sucesso.',
      funcionario
    })

  } catch (error) {
    console.error('Erro ao cadastrar funcionário:', error)

    if (error.code === 'P2002') {
      return res.status(409).json({
        mensagem: 'CPF ou e-mail já cadastrado.'
      })
    }

    return res.status(500).json({
      mensagem: 'Erro ao cadastrar funcionário.'
    })
  }
})

// EDITAR FUNCIONÁRIO
router.put('/:cpf', administrador, async (req, res) => {
  try {
    const cpf = req.params.cpf

    const funcionarioExistente = await prisma.funcionario.findUnique({
      where: {
        CPF_funcionario: cpf
      }
    })

    if (!funcionarioExistente) {
      return res.status(404).json({
        mensagem: 'Funcionário não encontrado.'
      })
    }

    if (funcionarioExistente.cargo.trim().toLowerCase() === 'administrador') {
      return res.status(403).json({
        mensagem: 'A conta administrativa não pode ser alterada por esta rota.'
      })
    }

    const {
      nome,
      cargo,
      telefone,
      email,
      salario,
      senha
    } = req.body

    if (
      cargo !== undefined &&
      (
        typeof cargo !== 'string' ||
        !cargo.trim() ||
        cargo.trim().toLowerCase() === 'administrador'
      )
    ) {
      return res.status(400).json({
        mensagem: 'Informe um cargo válido. Não é permitido atribuir o cargo de administrador.'
      })
    }

    const dadosAtualizacao = {}

    if (nome !== undefined) {
      if (typeof nome !== 'string' || !nome.trim() || nome.trim().length > 50) {
        return res.status(400).json({
          mensagem: 'Nome inválido.'
        })
      }
      dadosAtualizacao.nome = nome.trim()
    }

    if (cargo !== undefined) {
      if (cargo.trim().length > 50) {
        return res.status(400).json({
          mensagem: 'Cargo inválido.'
        })
      }
      dadosAtualizacao.cargo = cargo.trim()
    }

    if (telefone !== undefined) {
      if (typeof telefone !== 'string' || !telefone.trim() || telefone.trim().length > 20) {
        return res.status(400).json({
          mensagem: 'Telefone inválido.'
        })
      }
      dadosAtualizacao.telefone_funcionario = telefone.trim()
    }

    if (email !== undefined) {
      if (
        typeof email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        email.trim().length > 100
      ) {
        return res.status(400).json({
          mensagem: 'E-mail inválido.'
        })
      }

      const emailNormalizado = email.trim().toLowerCase()

      const emailEmUso = await prisma.cliente.findFirst({
        where: { email: emailNormalizado }
      })

      const outroFuncionario = await prisma.funcionario.findFirst({
        where: {
          email: emailNormalizado,
          NOT: {
            CPF_funcionario: cpf
          }
        }
      })

      if (emailEmUso || outroFuncionario) {
        return res.status(409).json({
          mensagem: 'Este e-mail já está em uso.'
        })
      }

      dadosAtualizacao.email = emailNormalizado
    }

    if (salario !== undefined) {
      const salarioNumerico = Number(salario)

      if (!Number.isFinite(salarioNumerico) || salarioNumerico < 0) {
        return res.status(400).json({
          mensagem: 'Salário inválido.'
        })
      }

      dadosAtualizacao.salario = salarioNumerico
    }

    if (senha !== undefined) {
      if (
        typeof senha !== 'string' ||
        senha.length < 8 ||
        Buffer.byteLength(senha, 'utf8') > 72
      ) {
        return res.status(400).json({
          mensagem: 'A senha deve possuir pelo menos 8 caracteres.'
        })
      }

      dadosAtualizacao.senha = await bcrypt.hash(senha, 10)
    }

    const funcionarioAtualizado = await prisma.funcionario.update({
      where: {
        CPF_funcionario: cpf
      },
      data: dadosAtualizacao,
      select: {
        CPF_funcionario: true,
        nome: true,
        cargo: true,
        telefone_funcionario: true,
        email: true,
        salario: true
      }
    })

    return res.status(200).json({
      mensagem: 'Funcionário atualizado com sucesso.',
      funcionario: funcionarioAtualizado
    })

  } catch (error) {
    console.error('Erro ao editar funcionário:', error)

    return res.status(500).json({
      mensagem: 'Não foi possível atualizar o funcionário.'
    })
  }
})


// DESATIVAR FUNCIONÁRIO
router.patch('/:cpf/desativar', administrador, async (req, res) => {
  try {
    const cpf = req.params.cpf

    const funcionario = await prisma.funcionario.findUnique({
      where: {
        CPF_funcionario: cpf
      }
    })

    if (!funcionario) {
      return res.status(404).json({
        mensagem: 'Funcionário não encontrado.'
      })
    }

    if (funcionario.cargo.trim().toLowerCase() === 'administrador') {
      return res.status(403).json({
        mensagem: 'A conta administrativa não pode ser desativada.'
      })
    }

    if (!funcionario.ativo) {
      return res.status(400).json({
        mensagem: 'Este funcionário já está desativado.'
      })
    }

    await prisma.funcionario.update({
      where: {
        CPF_funcionario: cpf
      },
      data: {
        ativo: false
      }
    })

    return res.status(200).json({
      mensagem: 'Funcionário desativado com sucesso.'
    })

  } catch (error) {
    console.error('Erro ao desativar funcionário:', error)

    return res.status(500).json({
      mensagem: 'Não foi possível desativar o funcionário.'
    })
  }
})


module.exports = router
