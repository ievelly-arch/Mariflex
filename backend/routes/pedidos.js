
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
      
// Apenas verifica se existe estoque disponível.
// O desconto será feito quando o administrador aprovar o pedido.
for (const [id, quantidade] of quantidadesPorProduto) {
  const produto = produtosPorId.get(id)

  if (!produto || produto.estoque < quantidade) {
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
          status: 'PENDENTE',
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
      mensagem: 'Pedido realizado com sucesso! Aguarde a confirmação.',
      pedido: {
        status: pedido.status,
        status_pagamento: pedido.status_pagamento,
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



// APROVAR PEDIDO (SOMENTE ADMINISTRADOR)
router.patch('/:id/aprovar', autenticacao, async (req, res) => {
  try {
    if (
      req.usuario.tipo !== 'funcionario' ||
      req.usuario.cargo?.toLowerCase() !== 'administrador'
    ) {
      return res.status(403).json({
        mensagem: 'Apenas administradores podem realizar esta ação.',
      })
    }

    const idPedido = Number(req.params.id)

    if (!Number.isSafeInteger(idPedido) || idPedido <= 0) {
      return res.status(400).json({
        mensagem: 'ID do pedido inválido.',
      })
    }

    const pedidoAtualizado = await prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: {
          idpedido: idPedido,
        },
        include: {
          itempedido: {
            select: {
              produto_idprodutos: true,
              quantidade: true,
            },
          },
        },
      })

      if (!pedido) {
        throw new Error('PEDIDO_NAO_ENCONTRADO')
      }

      if (pedido.status !== 'PENDENTE') {
        throw new Error('PEDIDO_NAO_PENDENTE')
      }

      if (pedido.status_pagamento !== 'APROVADO') {
  throw new Error('PAGAMENTO_NAO_APROVADO')
}

      if (pedido.itempedido.length === 0) {
        throw new Error('PEDIDO_SEM_ITENS')
      }

      // Soma as quantidades de produtos repetidos.
      const quantidadesPorProduto = new Map()

      for (const item of pedido.itempedido) {
        const idProduto = item.produto_idprodutos
        const quantidadeAtual =
          quantidadesPorProduto.get(idProduto) || 0

        quantidadesPorProduto.set(
          idProduto,
          quantidadeAtual + item.quantidade
        )
      }

      // Marca o pedido como aprovado apenas se ainda estiver pendente.
      const resultado = await tx.pedido.updateMany({
        where: {
          idpedido: idPedido,
          status: 'PENDENTE',
        },
        data: {
          status: 'APROVADO',
        },
      })

      if (resultado.count !== 1) {
        throw new Error('PEDIDO_NAO_PENDENTE')
      }

      // Desconta o estoque de cada produto.
      for (const [idProduto, quantidade] of quantidadesPorProduto) {
        const resultadoEstoque = await tx.produto.updateMany({
          where: {
            idprodutos: idProduto,
            estoque: {
              gte: quantidade,
            },
          },
          data: {
            estoque: {
              decrement: quantidade,
            },
          },
        })

        if (resultadoEstoque.count !== 1) {
          throw new Error('ESTOQUE_INSUFICIENTE')
        }
      }

      return tx.pedido.findUnique({
        where: {
          idpedido: idPedido,
        },
        select: {
          idpedido: true,
          status: true,
          valor_total: true,
          pagamento: true,
        },
      })
    })

    return res.status(200).json({
      mensagem: 'Pedido aprovado com sucesso!',
      pedido: {
        ...pedidoAtualizado,
        valor_total: Number(pedidoAtualizado.valor_total),
      },
    })

  } catch (error) {
    console.error('Erro ao aprovar pedido:', error)

    if (error.message === 'PEDIDO_NAO_ENCONTRADO') {
      return res.status(404).json({
        mensagem: 'Pedido não encontrado.',
      })
    }

    if (error.message === 'PEDIDO_NAO_PENDENTE') {
      return res.status(409).json({
        mensagem: 'Este pedido já foi processado e não pode ser aprovado novamente.',
      })
    }

    if (error.message === 'PEDIDO_SEM_ITENS') {
      return res.status(400).json({
        mensagem: 'Não é possível aprovar um pedido sem itens.',
      })
    }

if (error.message === 'PAGAMENTO_NAO_APROVADO') {
  return res.status(409).json({
    mensagem: 'Não é possível aprovar um pedido sem a confirmação do pagamento.',
  })
}

    if (error.message === 'ESTOQUE_INSUFICIENTE') {
      return res.status(409).json({
        mensagem: 'Estoque insuficiente para aprovar este pedido.',
      })
    }

    return res.status(500).json({
      mensagem: 'Não foi possível aprovar o pedido.',
    })
  }
})



router.patch('/:id/cancelar', autenticacao, async (req, res) => {
  try {
    if (req.usuario.tipo !== 'cliente') {
      return res.status(403).json({
        mensagem: 'Somente clientes podem cancelar pedidos.',
      })
    }

    const idPedido = Number(req.params.id)

    if (!Number.isSafeInteger(idPedido) || idPedido <= 0) {
      return res.status(400).json({
        mensagem: 'ID do pedido inválido.',
      })
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { idpedido: idPedido },
      })

      if (!pedido) {
        throw new Error('PEDIDO_NAO_ENCONTRADO')
      }

      if (pedido.cliente_CPF_cliente !== req.usuario.cpf) {
        throw new Error('PEDIDO_DE_OUTRO_CLIENTE')
      }

      if (pedido.status !== 'PENDENTE') {
        throw new Error('PEDIDO_NAO_PENDENTE')
      }

      const atualizado = await tx.pedido.updateMany({
        where: {
          idpedido: idPedido,
          cliente_CPF_cliente: req.usuario.cpf,
          status: 'PENDENTE',
        },
        data: {
          status: 'CANCELADO',
        },
      })

      if (atualizado.count !== 1) {
        throw new Error('PEDIDO_NAO_PENDENTE')
      }

      return {
        idpedido: idPedido,
        status: 'CANCELADO',
      }
    })

    return res.status(200).json({
      mensagem: 'Pedido cancelado com sucesso!',
      pedido: resultado,
    })

  } catch (erro) {
    if (erro.message === 'PEDIDO_NAO_ENCONTRADO') {
      return res.status(404).json({
        mensagem: 'Pedido não encontrado.',
      })
    }

    if (erro.message === 'PEDIDO_DE_OUTRO_CLIENTE') {
      return res.status(403).json({
        mensagem: 'Você não pode cancelar o pedido de outro cliente.',
      })
    }

    if (erro.message === 'PEDIDO_NAO_PENDENTE') {
      return res.status(409).json({
        mensagem: 'Somente pedidos pendentes podem ser cancelados.',
      })
    }

    console.error('Erro ao cancelar pedido:', erro)

    return res.status(500).json({
      mensagem: 'Erro interno ao cancelar pedido.',
    })
  }
})

// SIMULAR PAGAMENTO (SOMENTE O CLIENTE DONO DO PEDIDO)
router.patch('/:id/pagamento/simular', autenticacao, async (req, res) => {
  try {
    if (req.usuario.tipo !== 'cliente') {
      return res.status(403).json({
        mensagem: 'Somente clientes podem realizar pagamentos.',
      })
    }

    const idPedido = Number(req.params.id)

    if (!Number.isSafeInteger(idPedido) || idPedido <= 0) {
      return res.status(400).json({
        mensagem: 'ID do pedido inválido.',
      })
    }

    const pedido = await prisma.pedido.findUnique({
      where: { idpedido: idPedido },
    })

    if (!pedido) {
      return res.status(404).json({
        mensagem: 'Pedido não encontrado.',
      })
    }

    if (pedido.cliente_CPF_cliente !== req.usuario.cpf) {
      return res.status(403).json({
        mensagem: 'Você não pode pagar um pedido de outro cliente.',
      })
    }

    if (pedido.status !== 'PENDENTE') {
      return res.status(409).json({
        mensagem: 'Este pedido não está disponível para pagamento.',
      })
    }

    if (pedido.status_pagamento !== 'AGUARDANDO') {
      return res.status(409).json({
        mensagem: 'Este pagamento já foi processado.',
      })
    }

    const pagamentoAtualizado = await prisma.pedido.updateMany({
      where: {
        idpedido: idPedido,
        cliente_CPF_cliente: req.usuario.cpf,
        status: 'PENDENTE',
        status_pagamento: 'AGUARDANDO',
      },
      data: {
        status_pagamento: 'APROVADO',
      },
    })

    if (pagamentoAtualizado.count !== 1) {
      return res.status(409).json({
        mensagem: 'Não foi possível confirmar este pagamento.',
      })
    }

    return res.status(200).json({
      mensagem: 'Pagamento simulado e aprovado com sucesso!',
      pagamento: {
        idpedido: idPedido,
        status_pagamento: 'APROVADO',
      },
    })

  } catch (erro) {
    console.error('Erro ao simular pagamento:', erro)

    return res.status(500).json({
      mensagem: 'Não foi possível simular o pagamento.',
    })
  }
})

router.get('/', autenticacao, async (req, res) => {
  try {
    if (
      req.usuario.tipo !== 'funcionario' ||
      req.usuario.cargo?.toLowerCase() !== 'administrador'
    ) {
      return res.status(403).json({
        mensagem: 'Apenas administradores podem consultar os pedidos.',
      })
    }

    const pedidos = await prisma.pedido.findMany({
      orderBy: {
        data: 'desc',
      },
      select: {
        idpedido: true,
        data: true,
        pagamento: true,
        status: true,
        valor_total: true,

        cliente: {
          select: {
            CPF_cliente: true,
            email: true,
          },
        },

        _count: {
          select: {
            itempedido: true,
          },
        },
      },
    })

    return res.status(200).json(pedidos)
  } catch (erro) {
    console.error('Erro ao listar pedidos:', erro)

    return res.status(500).json({
      mensagem: 'Erro ao consultar os pedidos.',
    })
  }
})


router.get('/estatisticas', autenticacao, async (req, res) => {
  try {
    if (
      req.usuario.tipo !== 'funcionario' ||
      req.usuario.cargo?.toLowerCase() !== 'administrador'
    ) {
      return res.status(403).json({
        mensagem: 'Apenas administradores podem consultar as estatísticas.',
      })
    }

    const [
      totalPedidos,
      pendentes,
      aprovados,
      cancelados,
      valorAprovado,
    ] = await Promise.all([
      prisma.pedido.count(),

      prisma.pedido.count({
        where: { status: 'PENDENTE' },
      }),

      prisma.pedido.count({
        where: { status: 'APROVADO' },
      }),

      prisma.pedido.count({
        where: { status: 'CANCELADO' },
      }),

      prisma.pedido.aggregate({
        where: { status: 'APROVADO' },
        _sum: { valor_total: true },
      }),
    ])

    return res.json({
      totalPedidos,
      pendentes,
      aprovados,
      cancelados,
      valorTotalAprovado: Number(
        valorAprovado._sum.valor_total || 0
      ),
    })
  } catch (erro) {
    console.error('Erro ao consultar estatísticas:', erro)

    return res.status(500).json({
      mensagem: 'Erro ao consultar estatísticas.',
    })
  }
})




router.get('/:id', autenticacao, async (req, res) => {
  try {
    if (
      req.usuario.tipo !== 'funcionario' ||
      req.usuario.cargo?.toLowerCase() !== 'administrador'
    ) {
      return res.status(403).json({
        mensagem: 'Apenas administradores podem consultar os pedidos.',
      })
    }

    const id = Number(req.params.id)

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensagem: 'ID do pedido inválido.',
      })
    }

    const pedido = await prisma.pedido.findUnique({
      where: {
        idpedido: id,
      },
      include: {
        cliente: {
          select: {
            CPF_cliente: true,
            nome: true,
            email: true,
            telefone: true,
            endereco: true,
          },
        },

        itempedido: {
          include: {
            produto: {
              select: {
                idprodutos: true,
                nome: true,
                descricao: true,
                imagem: true,
              },
            },
          },
        },
      },
    })

    if (!pedido) {
      return res.status(404).json({
        mensagem: 'Pedido não encontrado.',
      })
    }

    return res.status(200).json(pedido)
  } catch (erro) {
    console.error('Erro ao consultar pedido:', erro)

    return res.status(500).json({
      mensagem: 'Erro ao consultar os detalhes do pedido.',
    })
  }
})



module.exports = router
