
const express = require('express')
const router = express.Router()
const { PrismaClient } = require('@prisma/client')
const autenticacao = require('../middleware/autenticacao')

const prisma = new PrismaClient()

// Verifica se o funcionário está ativo.
async function verificarFuncionario(req, res, next) {
  try {
    if (!req.usuario || req.usuario.tipo !== 'funcionario') {
      return res.status(403).json({
        mensagem: 'Acesso permitido somente a funcionários.'
      })
    }

    const funcionario = await prisma.funcionario.findUnique({
      where: {
        CPF_funcionario: req.usuario.cpf
      },
      select: {
        CPF_funcionario: true,
        empresa_idempresa: true,
        ativo: true
      }
    })

    if (!funcionario || !funcionario.ativo) {
      return res.status(403).json({
        mensagem: 'Funcionário não encontrado ou inativo.'
      })
    }

    req.funcionario = funcionario
    next()
  } catch (error) {
    console.error(error)
    return res.status(500).json({
      mensagem: 'Erro ao verificar funcionário.'
    })
  }
}

// GET /estoque
// Lista produtos e situação do estoque.
router.get('/', autenticacao, verificarFuncionario, async (req, res) => {
  try {
    const produtos = await prisma.produto.findMany({
      where: {
        empresa_idempresa: req.funcionario.empresa_idempresa
      },
      select: {
        idprodutos: true,
        nome: true,
        categoria: true,
        imagem: true,
        estoque: true
      },
      orderBy: {
        nome: 'asc'
      }
    })

    const resultado = produtos.map(produto => ({
      ...produto,
      situacao:
        produto.estoque === 0
          ? 'Esgotado'
          : produto.estoque <= 5
            ? 'Estoque baixo'
            : 'Disponível'
    }))

    return res.status(200).json(resultado)
  } catch (error) {
    console.error(error)
    return res.status(500).json({
      mensagem: 'Erro ao consultar estoque.'
    })
  }
})

// PATCH /estoque/:id
// Registra entrada ou saída de unidades.
router.patch('/:id', autenticacao, verificarFuncionario, async (req, res) => {
  try {
    const id = Number(req.params.id)
    const { operacao, quantidade } = req.body

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        mensagem: 'ID de produto inválido.'
      })
    }

    if (
      !['entrada', 'saida'].includes(operacao) ||
      !Number.isInteger(quantidade) ||
      quantidade <= 0
    ) {
      return res.status(400).json({
        mensagem: 'Informe uma operação e quantidade válidas.'
      })
    }

    const produto = await prisma.produto.findFirst({
      where: {
        idprodutos: id,
        empresa_idempresa: req.funcionario.empresa_idempresa
      }
    })

    if (!produto) {
      return res.status(404).json({
        mensagem: 'Produto não encontrado.'
      })
    }

    const novoEstoque = operacao === 'entrada'
      ? produto.estoque + quantidade
      : produto.estoque - quantidade

    if (novoEstoque < 0) {
      return res.status(400).json({
        mensagem: 'Estoque insuficiente para essa saída.'
      })
    }

    const resultado = await prisma.produto.updateMany({
      where: {
        idprodutos: id,
        empresa_idempresa: req.funcionario.empresa_idempresa,
        estoque: produto.estoque
      },
      data: {
        estoque: novoEstoque
      }
    })

    if (resultado.count !== 1) {
      return res.status(409).json({
        mensagem: 'O estoque foi alterado por outra operação. Atualize a página.'
      })
    }

    return res.status(200).json({
      mensagem: 'Estoque atualizado com sucesso.',
      estoqueAnterior: produto.estoque,
      estoqueAtual: novoEstoque
    })
  } catch (error) {
    console.error(error)
    return res.status(500).json({
      mensagem: 'Erro ao atualizar estoque.'
    })
  }
})

module.exports = router
