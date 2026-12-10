
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  UserPlus,
  Users,
  RefreshCw,
  Search,
  Pencil,
  X
} from 'lucide-react'
import './AdministracaoFuncionarios.css'

const API_URL = 'http://localhost:3000/funcionarios'

const formularioInicial = {
  cpf: '',
  nome: '',
  cargo: '',
  telefone: '',
  email: '',
  salario: '',
  empresa_idempresa: '',
  senha: ''
}

function AdministracaoFuncionarios() {
  const [funcionarios, setFuncionarios] = useState([])
  const [formulario, setFormulario] = useState(formularioInicial)
  const [busca, setBusca] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')
  const [funcionarioEmEdicao, setFuncionarioEmEdicao] = useState(null)

  function obterUsuario() {
    try {
      return JSON.parse(
        localStorage.getItem('mariflexUsuario')
      )
    } catch {
      return null
    }
  }

  async function carregarFuncionarios() {
    const usuario = obterUsuario()

    if (!usuario?.token) {
      setErro('Sessão não encontrada. Faça login novamente.')
      return
    }

    setCarregando(true)
    setErro('')

    try {
      const resposta = await fetch(API_URL, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${usuario.token}`,
          'Content-Type': 'application/json'
        }
      })

      const dados = await resposta.json()

      if (!resposta.ok) {
        throw new Error(
          dados.mensagem || 'Não foi possível carregar os funcionários.'
        )
      }

      setFuncionarios(dados)
    } catch (error) {
      setErro(error.message)
    } finally {
      setCarregando(false)
    }
  }


async function desativarFuncionario(funcionario) {
  const confirmar = window.confirm(
    `Deseja realmente desativar o funcionário ${funcionario.nome}?`
  )

  if (!confirmar) return

  const usuario = obterUsuario()

  if (!usuario?.token) {
    setErro('Sua sessão expirou. Faça login novamente.')
    return
  }

  setErro('')
  setMensagem('')

  try {
    const resposta = await fetch(
      `${API_URL}/${encodeURIComponent(funcionario.CPF_funcionario)}/desativar`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${usuario.token}`,
          'Content-Type': 'application/json'
        }
      }
    )

    const dados = await resposta.json()

    if (!resposta.ok) {
      throw new Error(
        dados.mensagem || 'Não foi possível desativar o funcionário.'
      )
    }

    setMensagem(dados.mensagem)
    await carregarFuncionarios()

  } catch (error) {
    setErro(error.message)
  }
}


  useEffect(() => {
    carregarFuncionarios()
  }, [])

  function atualizarCampo(event) {
    const { name, value } = event.target

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value
    }))
  }

function iniciarEdicao(funcionario) {
  setFuncionarioEmEdicao(funcionario)

  setFormulario({
    cpf: funcionario.CPF_funcionario,
    nome: funcionario.nome || '',
    cargo: funcionario.cargo || '',
    telefone: funcionario.telefone_funcionario || '',
    email: funcionario.email || '',
    salario: String(funcionario.salario ?? ''),
    empresa_idempresa: '',
    senha: ''
  })

  setMensagem('')
  setErro('')

  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function cancelarEdicao() {
  setFuncionarioEmEdicao(null)
  setFormulario({ ...formularioInicial })
  setMensagem('')
  setErro('')
}

  async function cadastrarFuncionario(event) {
  event.preventDefault()

  const usuario = obterUsuario()

  if (!usuario?.token) {
    setErro('Sua sessão expirou. Faça login novamente.')
    return
  }

  setSalvando(true)
  setErro('')
  setMensagem('')

  try {
    const editando = Boolean(funcionarioEmEdicao)

    const dadosEnvio = editando
      ? {
          nome: formulario.nome,
          cargo: formulario.cargo,
          telefone: formulario.telefone,
          email: formulario.email,
          salario: Number(formulario.salario)
        }
      : {
          ...formulario,
          salario: Number(formulario.salario),
          empresa_idempresa: Number(formulario.empresa_idempresa)
        }

    const resposta = await fetch(
      editando
        ? `${API_URL}/${encodeURIComponent(funcionarioEmEdicao.CPF_funcionario)}`
        : API_URL,
      {
        method: editando ? 'PUT' : 'POST',
        headers: {
          Authorization: `Bearer ${usuario.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(dadosEnvio)
      }
    )

    const dados = await resposta.json()

    if (!resposta.ok) {
      throw new Error(
        dados.mensagem || 'Não foi possível salvar os dados.'
      )
    }

    setMensagem(
      dados.mensagem ||
      (editando
        ? 'Funcionário atualizado com sucesso!'
        : 'Funcionário cadastrado com sucesso!')
    )

    setFuncionarioEmEdicao(null)
    setFormulario({ ...formularioInicial })

    await carregarFuncionarios()

  } catch (error) {
    setErro(error.message)
  } finally {
    setSalvando(false)
  }
}

  const funcionariosFiltrados = funcionarios.filter((funcionario) => {
    const termo = busca.toLowerCase()

    return (
      funcionario.nome?.toLowerCase().includes(termo) ||
      funcionario.email?.toLowerCase().includes(termo) ||
      funcionario.CPF_funcionario?.toLowerCase().includes(termo) ||
      funcionario.cargo?.toLowerCase().includes(termo)
    )
  })

  return (
    <main className="administracao-container">

      <header className="administracao-header">
        <div>
          <Link to="/funcionario" className="administracao-voltar">
            <ArrowLeft size={18} />
            Voltar para área do funcionário
          </Link>

          <span className="administracao-etiqueta">
            PAINEL ADMINISTRATIVO
          </span>

          <h1>Gerenciar funcionários</h1>

          <p>
            Cadastre e consulte os funcionários da Mariflex.
          </p>
        </div>
      </header>

      {erro && (
        <div className="administracao-alerta erro">
          {erro}
        </div>
      )}

      {mensagem && (
        <div className="administracao-alerta sucesso">
          {mensagem}
        </div>
      )}

      <section className="administracao-formulario">

        <div className="administracao-titulo">
          <UserPlus size={22} />

          <div>
            <h2>
  {funcionarioEmEdicao
    ? 'Editar funcionário'
    : 'Cadastrar funcionário'}
</h2>

<p>
  {funcionarioEmEdicao
    ? 'Altere os dados desejados e salve as modificações.'
    : 'Preencha os dados para registrar um novo funcionário.'}
</p>
          </div>
        </div>

        <form onSubmit={cadastrarFuncionario}>

          <div className="administracao-campos">

            <label>
              CPF
              <input
                name="cpf"
                value={formulario.cpf}
                onChange={atualizarCampo}
                maxLength={15}
                placeholder="Digite o CPF"
                required
                disabled={Boolean(funcionarioEmEdicao)}
              />
            </label>

            <label>
              Nome completo
              <input
                name="nome"
                value={formulario.nome}
                onChange={atualizarCampo}
                maxLength={50}
                placeholder="Nome do funcionário"
                required
              />
            </label>

            <label>
              Cargo
              <input
                name="cargo"
                value={formulario.cargo}
                onChange={atualizarCampo}
                maxLength={50}
                placeholder="Ex.: Vendedor"
                required
              />
            </label>

            <label>
              Telefone
              <input
                name="telefone"
                value={formulario.telefone}
                onChange={atualizarCampo}
                maxLength={20}
                placeholder="(84) 99999-9999"
                required
              />
            </label>

            <label>
              E-mail
              <input
                type="email"
                name="email"
                value={formulario.email}
                onChange={atualizarCampo}
                maxLength={100}
                placeholder="funcionario@email.com"
                required
              />
            </label>

            <label>
              Salário (R$)
              <input
                type="number"
                name="salario"
                value={formulario.salario}
                onChange={atualizarCampo}
                min="0"
                step="0.01"
                placeholder="Ex.: 1800.00"
                required
              />
            </label>

            {!funcionarioEmEdicao && (
  <>
    <label>
      ID da empresa
      <input
        type="number"
        name="empresa_idempresa"
        value={formulario.empresa_idempresa}
        onChange={atualizarCampo}
        min="1"
        placeholder="ID da empresa no banco"
        required
      />
    </label>

    <label>
      Senha inicial
      <input
        type="password"
        name="senha"
        value={formulario.senha}
        onChange={atualizarCampo}
        minLength={8}
        maxLength={72}
        placeholder="Mínimo de 8 caracteres"
        required
      />
    </label>
  </>
)}

          </div>

          <div className="administracao-acoes-formulario">

  <button
    type="submit"
    className="administracao-botao"
    disabled={salvando}
  >
    {funcionarioEmEdicao ? <Pencil size={18} /> : <UserPlus size={18} />}

    {salvando
      ? 'Salvando...'
      : funcionarioEmEdicao
        ? 'Salvar alterações'
        : 'Cadastrar funcionário'}
  </button>

  {funcionarioEmEdicao && (
    <button
      type="button"
      className="administracao-cancelar"
      onClick={cancelarEdicao}
      disabled={salvando}
    >
      <X size={18} />
      Cancelar edição
    </button>
  )}

</div>

        </form>
      </section>

      <section className="administracao-listagem">

        <div className="administracao-listagem-topo">

          <div className="administracao-titulo">
            <Users size={22} />

            <div>
              <h2>Funcionários cadastrados</h2>
              <p>
                {funcionarios.length} funcionário(s) encontrado(s).
              </p>
            </div>
          </div>

          <button
            type="button"
            className="administracao-atualizar"
            onClick={carregarFuncionarios}
            disabled={carregando}
          >
            <RefreshCw size={17} />
            Atualizar
          </button>

        </div>

        <div className="administracao-busca">
          <Search size={19} />

          <input
            type="search"
            placeholder="Pesquisar por nome, CPF, e-mail ou cargo..."
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
          />
        </div>

        {carregando ? (
          <p className="administracao-vazio">
            Carregando funcionários...
          </p>
        ) : funcionariosFiltrados.length === 0 ? (
          <p className="administracao-vazio">
            Nenhum funcionário encontrado.
          </p>
        ) : (

          <div className="administracao-tabela-container">

            <table className="administracao-tabela">

              <thead>
                <tr>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>Cargo</th>
                  <th>E-mail</th>
                  <th>Telefone</th>
                  <th>Salário</th>
                  <th>Ações</th>
                </tr>
              </thead>

              <tbody>
                {funcionariosFiltrados.map((funcionario) => (
                  <tr key={funcionario.CPF_funcionario}>
                    <td>{funcionario.nome}</td>
                    <td>{funcionario.CPF_funcionario}</td>
                    <td>{funcionario.cargo}</td>
                    <td>{funcionario.email}</td>
                    <td>{funcionario.telefone_funcionario}</td>
                    <td>
                      {Number(funcionario.salario).toLocaleString(
                        'pt-BR',
                        {
                          style: 'currency',
                          currency: 'BRL'
                        }
                      )}
                    </td>
                   
<td>
  <div className="administracao-acoes-tabela">
    <button
      type="button"
      className="administracao-editar"
      onClick={() => iniciarEdicao(funcionario)}
    >
      <Pencil size={15} />
      Editar
    </button>

    {funcionario.ativo && (
      <button
        type="button"
        className="administracao-desativar"
        onClick={() => desativarFuncionario(funcionario)}
      >
        <X size={15} />
        Desativar
      </button>
    )}
  </div>
</td>

                  </tr>
                ))}
              </tbody>

            </table>

          </div>
        )}

      </section>

    </main>
  )
}

export default AdministracaoFuncionarios
