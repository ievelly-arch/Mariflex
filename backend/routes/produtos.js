
const express = require('express')
const router = express.Router()
const { PrismaClient } = require('@prisma/client')
const autenticacao = require('../middleware/autenticacao')
const multer = require('multer')
const path = require('path')
const crypto = require('crypto')

const prisma = new PrismaClient()

const armazenamento = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../public/uploads'))
  },

  filename: (req, file, cb) => {
    const extensao = path.extname(file.originalname).toLowerCase()
    cb(null, `${crypto.randomUUID()}${extensao}`)
  }
})

const upload = multer({
  storage: armazenamento,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const tiposPermitidos = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ]

    if (!tiposPermitidos.includes(file.mimetype)) {
      return cb(new Error('Envie uma imagem JPG, PNG ou WEBP.'))
    }

    cb(null, true)
  }
})

// Verifica se o usuário autenticado é um funcionário ativo.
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
    console.error('Erro ao verificar funcionário:', error)

    return res.status(500).json({
      mensagem: 'Erro ao verificar funcionário.'
    })
  }
}

// Validação dos dados básicos do produto.
function validarProduto(dados) {
  const {
    nome,
    descricao,
    categoria,
    preco,
    estoque,
    imagem,
    variacoes
  } = dados

  if (
    typeof nome !== 'string' ||
    !nome.trim() ||
    nome.trim().length > 100
  ) {
    return 'Informe um nome válido de até 100 caracteres.'
  }

  if (
    typeof descricao !== 'string' ||
    !descricao.trim() ||
    descricao.trim().length > 200
  ) {
    return 'Informe uma descrição de até 200 caracteres.'
  }

  if (
    typeof categoria !== 'string' ||
    !categoria.trim() ||
    categoria.trim().length > 50
  ) {
    return 'Informe uma categoria válida de até 50 caracteres.'
  }

  const precoNumero = Number(preco)

  if (!Number.isFinite(precoNumero) || precoNumero <= 0) {
    return 'O preço deve ser maior que zero.'
  }

  if (
    estoque !== undefined &&
    (!Number.isInteger(Number(estoque)) || Number(estoque) < 0)
  ) {
    return 'O estoque deve ser um número inteiro igual ou maior que zero.'
  }

  if (imagem !== undefined && imagem !== null && imagem !== '') {
    if (
      typeof imagem !== 'string' ||
      imagem.length > 500
    ) {
      return 'A imagem deve ser uma URL de até 500 caracteres.'
    }

    try {
      const url = new URL(imagem)

      if (!['http:', 'https:'].includes(url.protocol)) {
        return 'A imagem deve utilizar uma URL HTTP ou HTTPS.'
      }
    } catch {
      return 'Informe uma URL de imagem válida.'
    }
  }

  if (variacoes !== undefined) {
    if (!Array.isArray(variacoes)) {
      return 'As variações devem ser enviadas em formato de lista.'
    }

    for (const variacao of variacoes) {
      if (
        !variacao ||
        typeof variacao.tipo !== 'string' ||
        !variacao.tipo.trim() ||
        variacao.tipo.length > 30 ||
        typeof variacao.valor !== 'string' ||
        !variacao.valor.trim() ||
        variacao.valor.length > 100
      ) {
        return 'Existe uma variação com dados inválidos.'
      }
    }
  }

  return null
}

// GET /produtos
// Consulta pública, com filtros e paginação.
router.get('/', async (req, res) => {
  try {
    const {
      busca,
      categoria,
      precoMin,
      precoMax,
      disponivel
    } = req.query

    const paginaRecebida = Number(req.query.pagina) || 1
    const limiteRecebido = Number(req.query.limite) || 12

    if (
      !Number.isInteger(paginaRecebida) ||
      paginaRecebida < 1 ||
      !Number.isInteger(limiteRecebido) ||
      limiteRecebido < 1
    ) {
      return res.status(400).json({
        mensagem: 'Página ou limite inválido.'
      })
    }

    const pagina = paginaRecebida
    const limite = Math.min(50, limiteRecebido)
    const pular = (pagina - 1) * limite

    const where = {}

    if (busca) {
      where.OR = [
        {
          nome: {
            contains: String(busca)
          }
        },
        {
          descricao: {
            contains: String(busca)
          }
        }
      ]
    }

    if (categoria) {
      where.categoria = {
        equals: String(categoria)
      }
    }

    if (precoMin !== undefined || precoMax !== undefined) {
      where.preco = {}

      if (precoMin !== undefined) {
        const minimo = Number(precoMin)

        if (!Number.isFinite(minimo) || minimo < 0) {
          return res.status(400).json({
            mensagem: 'Preço mínimo inválido.'
          })
        }

        where.preco.gte = minimo
      }

      if (precoMax !== undefined) {
        const maximo = Number(precoMax)

        if (!Number.isFinite(maximo) || maximo < 0) {
          return res.status(400).json({
            mensagem: 'Preço máximo inválido.'
          })
        }

        where.preco.lte = maximo
      }

      if (
        where.preco.gte !== undefined &&
        where.preco.lte !== undefined &&
        where.preco.gte > where.preco.lte
      ) {
        return res.status(400).json({
          mensagem: 'O preço mínimo não pode ser maior que o máximo.'
        })
      }
    }

    if (disponivel === 'true') {
      where.estoque = { gt: 0 }
    } else if (disponivel === 'false') {
      where.estoque = 0
    } else if (disponivel !== undefined) {
      return res.status(400).json({
        mensagem: 'O filtro disponivel deve ser true ou false.'
      })
    }

    const [produtos, total] = await prisma.$transaction([
      prisma.produto.findMany({
        where,
        orderBy: {
          idprodutos: 'asc'
        },
        skip: pular,
        take: limite,
        include: {
          variacaoproduto: {
            select: {
              idvariacao: true,
              tipo: true,
              valor: true
            }
          }
        }
      }),

      prisma.produto.count({ where })
    ])

    return res.status(200).json({
      produtos,
      pagina,
      limite,
      total,
      totalPaginas: Math.ceil(total / limite)
    })
  } catch (error) {
    console.error('Erro ao buscar produtos:', error)

    return res.status(500).json({
      mensagem: 'Erro ao carregar os produtos.'
    })
  }
})

// GET /produtos/:id
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id)

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        mensagem: 'ID de produto inválido.'
      })
    }

    const produto = await prisma.produto.findUnique({
      where: {
        idprodutos: id
      },
      include: {
        variacaoproduto: true
      }
    })

    if (!produto) {
      return res.status(404).json({
        mensagem: 'Produto não encontrado.'
      })
    }

    return res.status(200).json(produto)
  } catch (error) {
    console.error('Erro ao consultar produto:', error)

    return res.status(500).json({
      mensagem: 'Erro ao consultar produto.'
    })
  }
})

// POST /produtos
router.post('/', autenticacao, verificarFuncionario, async (req, res) => {
  try {
    const erro = validarProduto(req.body)

    if (erro) {
      return res.status(400).json({
        mensagem: erro
      })
    }

    const {
      nome,
      descricao,
      categoria,
      preco,
      estoque = 0,
      imagem = null,
      variacoes = []
    } = req.body

    const produto = await prisma.produto.create({
      data: {
        nome: nome.trim(),
        descricao: descricao.trim(),
        categoria: categoria.trim(),
        preco: Number(preco).toFixed(2),
        estoque: Number(estoque),
        imagem: imagem || null,
        empresa_idempresa: req.funcionario.empresa_idempresa,

        variacaoproduto: {
          create: variacoes.map((variacao) => ({
            tipo: variacao.tipo.trim(),
            valor: variacao.valor.trim()
          }))
        }
      },
      include: {
        variacaoproduto: true
      }
    })

    return res.status(201).json({
      mensagem: 'Produto cadastrado com sucesso.',
      produto
    })
  } catch (error) {
    console.error('Erro ao cadastrar produto:', error)

    return res.status(500).json({
      mensagem: 'Erro ao cadastrar produto.'
    })
  }
})

// PUT /produtos/:id
router.put('/:id', autenticacao, verificarFuncionario, async (req, res) => {
  try {
    const id = Number(req.params.id)

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        mensagem: 'ID de produto inválido.'
      })
    }

    const erro = validarProduto(req.body)

    if (erro) {
      return res.status(400).json({
        mensagem: erro
      })
    }

    const existente = await prisma.produto.findFirst({
      where: {
        idprodutos: id,
        empresa_idempresa: req.funcionario.empresa_idempresa
      }
    })

    if (!existente) {
      return res.status(404).json({
        mensagem: 'Produto não encontrado nesta empresa.'
      })
    }

    const {
      nome,
      descricao,
      categoria,
      preco,
      estoque,
      imagem,
      variacoes
    } = req.body

    const dados = {}

    if (nome !== undefined) dados.nome = nome.trim()
    if (descricao !== undefined) dados.descricao = descricao.trim()
    if (categoria !== undefined) dados.categoria = categoria.trim()
    if (preco !== undefined) dados.preco = Number(preco).toFixed(2)
    if (estoque !== undefined) dados.estoque = Number(estoque)
    if (imagem !== undefined) dados.imagem = imagem || null

    const produto = await prisma.$transaction(async (tx) => {
      if (variacoes !== undefined) {
        await tx.variacaoproduto.deleteMany({
          where: {
            produto_idprodutos: id
          }
        })

        dados.variacaoproduto = {
          create: variacoes.map((variacao) => ({
            tipo: variacao.tipo.trim(),
            valor: variacao.valor.trim()
          }))
        }
      }
      return tx.produto.update({
        where: {
          idprodutos: id
        },
        data: dados,
        include: {
          variacaoproduto: true
        }
      })
    }, {
      maxWait: 10000,
      timeout: 15000
    })

    return res.status(200).json({
      mensagem: 'Produto atualizado com sucesso.',
      produto
    })
  } catch (error) {
    console.error('Erro ao atualizar produto:', error)

    return res.status(500).json({
      mensagem: 'Erro ao atualizar produto.'
    })
  }
})

// DELETE /produtos/:id
router.delete('/:id', autenticacao, verificarFuncionario, async (req, res) => {
  try {
    const id = Number(req.params.id)

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        mensagem: 'ID de produto inválido.'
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
        mensagem: 'Produto não encontrado nesta empresa.'
      })
    }

    await prisma.produto.delete({
      where: {
        idprodutos: id
      }
    })

    return res.status(200).json({
      mensagem: 'Produto excluído com sucesso.'
    })
  } catch (error) {
    console.error('Erro ao excluir produto:', error)

    if (error.code === 'P2003' || error.code === 'P2014') {
      return res.status(409).json({
        mensagem: 'Este produto possui pedidos vinculados e não pode ser excluído.'
      })
    }

    return res.status(500).json({
      mensagem: 'Erro ao excluir produto.'
    })
  }
})

// POST /produtos/upload
router.post(
  '/upload',
  autenticacao,
  verificarFuncionario,
  (req, res) => {
    upload.single('imagem')(req, res, (error) => {
      if (error) {
        return res.status(400).json({
          mensagem: error.message || 'Erro ao enviar imagem.'
        })
      }

      if (!req.file) {
        return res.status(400).json({
          mensagem: 'Selecione uma imagem.'
        })
      }

      return res.status(201).json({
        mensagem: 'Imagem enviada com sucesso.',
        imagem: `/uploads/${req.file.filename}`
      })
    })
  }
)

module.exports = router
