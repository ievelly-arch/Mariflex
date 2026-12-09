
require('dotenv').config()

const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
const readline = require('readline/promises')

const prisma = new PrismaClient()
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
})

async function criarAdministrador() {
  try {
    const empresa = await prisma.empresa.findUnique({
      where: { idempresa: 1 }
    })

    if (!empresa) {
      throw new Error('Empresa de ID 1 não encontrada.')
    }

    const existente = await prisma.funcionario.findFirst({
      where: {
        cargo: {
          equals: 'administrador'
        }
      }
    })

    if (existente) {
      throw new Error('Já existe um administrador cadastrado.')
    }

    const cpf = (await rl.question('CPF: ')).trim()
    const nome = (await rl.question('Nome: ')).trim()
    const email = (await rl.question('E-mail: ')).trim().toLowerCase()
    const telefone = (await rl.question('Telefone: ')).trim()
    const salarioTexto = await rl.question('Salário: ')
    const senha = await rl.question('Senha (mínimo 8 caracteres): ')

    const salario = Number(salarioTexto)

    if (!cpf || !nome || !email || !telefone) {
      throw new Error('Todos os campos são obrigatórios.')
    }

    if (cpf.length > 15 || nome.length > 50 ||
        email.length > 100 || telefone.length > 20) {
      throw new Error('Um dos campos ultrapassou o limite permitido.')
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('E-mail inválido.')
    }

    if (senha.length < 8 ||
        Buffer.byteLength(senha, 'utf8') > 72) {
      throw new Error('Senha inválida.')
    }

    if (!Number.isFinite(salario) || salario < 0) {
      throw new Error('Salário inválido.')
    }

    const duplicado = await prisma.funcionario.findFirst({
      where: {
        OR: [
          { CPF_funcionario: cpf },
          { email }
        ]
      }
    })

    if (duplicado) {
      throw new Error('CPF ou e-mail já cadastrado.')
    }

    const hash = await bcrypt.hash(senha, 10)

    await prisma.funcionario.create({
      data: {
        CPF_funcionario: cpf,
        nome,
        cargo: 'administrador',
        telefone_funcionario: telefone,
        email,
        salario,
        empresa_idempresa: 1,
        senha: hash
      }
    })

    console.log('Administrador criado com sucesso!')

  } catch (error) {
    console.error('Erro:', error.message)
  } finally {
    rl.close()
    await prisma.$disconnect()
  }
}

criarAdministrador()
