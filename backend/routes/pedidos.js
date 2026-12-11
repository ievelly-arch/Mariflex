
const express = require('express')
const router = express.Router()
const { PrismaClient } = require('@prisma/client')
const autenticacao = require('../middleware/autenticacao')

const prisma = new PrismaClient()

router.post('/', autenticacao, async (req, res) => {
  try {
    if (req.usuario.tipo !== 'cliente') {
      return res.status(403).json({
        mensagem: 'Somente clientes podem realizar pedidos.',
      })
    }

    const { pagamento, remetente, destinatario, itens } = req.body

    if (
      typeof remetente !== 'string' ||
      !remetente.trim() ||
      typeof destinatario !== 'string' ||
      !destinatario.trim() ||
      !pagamento
    ) {
      return res.status(400).json({
        mensagem: 'Preencha todos os dados para finalizar o pedido.',
      })
    }

    if (
      remetente.trim().length > 100 ||
      destinatario.trim().length > 100
    ) {
      return res.status(400).json({
        mensagem: 'Remetente e destinatário devem ter até 100 caracteres.',
      })
    }

    if (!['Pix', 'Cartão', 'Boleto'].includes(pagamento)) {
      return res.status(400).json({
        mensagem: 'Forma de pagamento inválida.',
      })
    }

    if (
  !Array.isArray(itens) ||
  itens.length === 0 ||
  itens.some((item) => {
    const variacoes = item.variacoes ?? {}

    return (
      !Number.isInteger(Number(item.produto_idprodutos)) ||
      Number(item.produto_idprodutos) <= 0 ||
      !Number.isInteger(Number(item.quantidade)) ||
      Number(item.quantidade) <= 0 ||
      typeof variacoes !== 'object' ||
      variacoes === null ||
      Array.isArray(variacoes) ||
      Object.entries(variacoes).some(
        ([tipo, valor]) =>
          !tipo.trim() ||
          typeof valor !== 'string' ||
          !valor.trim()
      )
    )
  })
) {
  return res.status(400).json({
    mensagem: 'O carrinho está vazio ou contém itens inválidos.',
  })
}

    const cliente = await prisma.cliente.findUnique({
      where: {
        CPF_cliente: req.usuario.cpf,
      },
      select: {
        CPF_cliente: true,
      },
    })

    if (!cliente) {
      return res.status(404).json({
        mensagem: 'Cliente não encontrado. Entre novamente na sua conta.',
      })
    }

    // Agrupa produtos repetidos no carrinho.
   // Agrupa quantidades por produto para controlar o estoque.
const quantidadesPorProduto = new Map()

// Mantém linhas separadas quando as variações forem diferentes.
const linhasPorVariacao = new Map()

for (const item of itens) {
  const id = Number(item.produto_idprodutos)
  const quantidade = Number(item.quantidade)
  const variacoes = item.variacoes || {}

  const totalAtual = quantidadesPorProduto.get(id) || 0
  const novoTotal = totalAtual + quantidade

  if (!Number.isSafeInteger(novoTotal)) {
    return res.status(400).json({
      mensagem: 'Quantidade de produtos inválida.',
    })
  }

  quantidadesPorProduto.set(id, novoTotal)

  const variacoesOrdenadas = Object.fromEntries(
    Object.entries(variacoes).sort(([a], [b]) =>
      a.localeCompare(b)
    )
  )

  const chave = `${id}-${JSON.stringify(variacoesOrdenadas)}`

  const linhaAtual = linhasPorVariacao.get(chave)

  if (linhaAtual) {
    linhaAtual.quantidade += quantidade

    if (!Number.isSafeInteger(linhaAtual.quantidade)) {
      return res.status(400).json({
        mensagem: 'Quantidade de produtos inválida.',
      })
    }
  } else {
    linhasPorVariacao.set(chave, {
      produto_idprodutos: id,
      quantidade,
      variacoes: variacoesOrdenadas,
    })
  }
}

const idsProdutos = [...quantidadesPorProduto.keys()]

    // Pedido, itens e estoque são atualizados atomicamente.
    const pedido = await prisma.$transaction(async (tx) => {

      const produtos = await tx.produto.findMany({
  where: {
    idprodutos: {
      in: idsProdutos,
    },
  },
  select: {
    idprodutos: true,
    preco: true,
    estoque: true,
    variacaoproduto: {
      select: {
        tipo: true,
        valor: true,
      },
    },
  },
})

      if (produtos.length !== idsProdutos.length) {
        throw new Error('PRODUTO_NAO_ENCONTRADO')
      }

      const produtosPorId = new Map(
        produtos.map((produto) => [
          produto.idprodutos,
          produto,
        ])
      )

      const itensValidados = [...linhasPorVariacao.values()].map((linha) => {
  const produto = produtosPorId.get(linha.produto_idprodutos)

  // Confere se as variações escolhidas existem no produto.
  for (const [tipo, valor] of Object.entries(linha.variacoes)) {
    const variacaoExiste = produto.variacaoproduto.some(
      (variacao) =>
        variacao.tipo === tipo &&
        variacao.valor === valor
    )

    if (!variacaoExiste) {
      throw new Error('VARIACAO_INVALIDA')
    }
  }

  return {
    ...linha,
    preco: Number(produto.preco),
  }
})

      // Confere e desconta o estoque de cada produto.
      for (const item of itensValidados) {
        const atualizacao = await tx.produto.updateMany({
          where: {
            idprodutos: item.produto_idprodutos,
            estoque: {
              gte: item.quantidade,
            },
          },
          data: {
            estoque: {
              decrement: item.quantidade,
            },
          },
        })

        if (atualizacao.count !== 1) {
          throw new Error('ESTOQUE_INSUFICIENTE')
        }
      }

      const total = itensValidados.reduce(
        (soma, item) => soma + item.preco * item.quantidade,
        0
      )

      const novoPedido = await tx.pedido.create({
        data: {
          pagamento,
          valor_total: total.toFixed(2),
          data: new Date(),
          cliente_CPF_cliente: cliente.CPF_cliente,
          remetente: remetente.trim(),
          destinatario: destinatario.trim(),
        },
      })

      await tx.itempedido.createMany({
  data: itensValidados.map((item) => ({
    quantidade: item.quantidade,
    preco: item.preco.toFixed(2),
    pedido_idpedido: novoPedido.idpedido,
    produto_idprodutos: item.produto_idprodutos,
    variacoes: item.variacoes,
  })),
})

      return novoPedido
    })

    return res.status(201).json({
      mensagem: 'Pedido registrado e estoque atualizado com sucesso.',
      pedido: {
        idpedido: pedido.idpedido,
        valor_total: Number(pedido.valor_total),
        pagamento: pedido.pagamento,
        data: pedido.data,
      },
    })

  } catch (error) {
    console.error('Erro ao registrar pedido:', error)

    if (error.message === 'ESTOQUE_INSUFICIENTE') {
      return res.status(409).json({
        mensagem: 'Estoque insuficiente para um ou mais produtos. Atualize seu carrinho.',
      })
    }

    if (error.message === 'VARIACAO_INVALIDA') {
  return res.status(400).json({
    mensagem: 'Uma ou mais variações escolhidas não são válidas para o produto.',
  })
}

    if (error.message === 'PRODUTO_NAO_ENCONTRADO') {
      return res.status(400).json({
        mensagem: 'Um ou mais produtos não foram encontrados.',
      })
    }

    return res.status(500).json({
      mensagem: 'Não foi possível registrar o pedido.',
    })
  }
})

module.exports = router
