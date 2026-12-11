
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Pencil, Trash2, Search, Package } from 'lucide-react'
import './Produtos.css'

const API = 'http://localhost:3000'

const formularioInicial = {
  nome: '',
  descricao: '',
  categoria: '',
  preco: '',
  estoque: 0,
  imagem: ''
}

function Produtos() {
  const navigate = useNavigate()

  const [produtos, setProdutos] = useState([])
  const [formulario, setFormulario] = useState(formularioInicial)
  const [produtoEditando, setProdutoEditando] = useState(null)

  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('')
  const [precoMin, setPrecoMin] = useState('')
  const [precoMax, setPrecoMax] = useState('')
  const [disponivel, setDisponivel] = useState('')

  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')

  const [arquivoImagem, setArquivoImagem] = useState(null)

  const [variacoes, setVariacoes] = useState([])
  const [novaVariacao, setNovaVariacao] = useState({
    tipo: '',
    valor: ''
  })

  function obterUsuario() {
    try {
      return JSON.parse(
        localStorage.getItem('mariflexUsuario')
      )
    } catch {
      return null
    }
  }

  function obterCabecalho() {
    const usuario = obterUsuario()

    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${usuario?.token || ''}`
    }
  }

  async function carregarProdutos() {
    setCarregando(true)
    setErro('')

    try {
      const parametros = new URLSearchParams()

      if (busca.trim()) parametros.set('busca', busca.trim())
      if (categoria) parametros.set('categoria', categoria)
      if (precoMin !== '') parametros.set('precoMin', precoMin)
      if (precoMax !== '') parametros.set('precoMax', precoMax)
      if (disponivel !== '') parametros.set('disponivel', disponivel)

      const resposta = await fetch(
        `${API}/produtos?${parametros.toString()}`
      )

      const dados = await resposta.json()

      if (!resposta.ok) {
        throw new Error(
          dados.mensagem || 'Não foi possível carregar os produtos.'
        )
      }

      setProdutos(dados)
    } catch (error) {
      setErro(error.message)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregarProdutos()
  }, [busca, categoria, precoMin, precoMax, disponivel])

  function alterarCampo(evento) {
    const { name, value } = evento.target

    setFormulario(atual => ({
      ...atual,
      [name]: value
    }))
  }

  function limparFormulario() {
    setFormulario({ ...formularioInicial })
    setProdutoEditando(null)
    setArquivoImagem(null)
    setVariacoes([])
    setNovaVariacao({ tipo: '', valor: '' })
    setErro('')
  }

  function editarProduto(produto) {
    setProdutoEditando(produto.idprodutos)

    setFormulario({
      nome: produto.nome || '',
      descricao: produto.descricao || '',
      categoria: produto.categoria || '',
      preco: produto.preco ?? '',
      estoque: produto.estoque ?? 0,
      imagem: produto.imagem || ''
    })

    setVariacoes(
      (produto.variacaoproduto || []).map(v => ({
        tipo: v.tipo,
        valor: v.valor
      }))
    )

    setNovaVariacao({ tipo: '', valor: '' })
    setArquivoImagem(null)
    setMensagem('')
    setErro('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  function adicionarVariacao() {
    const tipo = novaVariacao.tipo.trim()
    const valor = novaVariacao.valor.trim()

    if (!tipo || !valor) {
      setErro('Preencha o tipo e o valor da variação.')
      return
    }

    if (tipo.length > 30 || valor.length > 100) {
      setErro('O tipo deve ter até 30 caracteres e o valor até 100.')
      return
    }

    setVariacoes(atuais => [
      ...atuais,
      { tipo, valor }
    ])

    setNovaVariacao({
      tipo: '',
      valor: ''
    })

    setErro('')
  }

  function removerVariacao(indice) {
    setVariacoes(atuais =>
      atuais.filter((_, i) => i !== indice)
    )
  }

  async function salvarProduto(evento) {
    evento.preventDefault()

    if (salvando) return

    setSalvando(true)
    setMensagem('')
    setErro('')

    try {
      const usuario = obterUsuario()

      if (!usuario?.token || usuario.tipo !== 'funcionario') {
        throw new Error('Faça login novamente como funcionário.')
      }

      if (
        !Number.isFinite(Number(formulario.preco)) ||
        Number(formulario.preco) <= 0
      ) {
        throw new Error('Informe um preço válido.')
      }

      if (
        !Number.isInteger(Number(formulario.estoque)) ||
        Number(formulario.estoque) < 0
      ) {
        throw new Error('Informe uma quantidade de estoque válida.')
      }

      let imagemFinal = formulario.imagem.trim() || null

      // Envio da imagem para o backend.
      if (arquivoImagem) {
        const dadosImagem = new FormData()

        dadosImagem.append('imagem', arquivoImagem)

        const respostaImagem = await fetch(
          `${API}/produtos/upload`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${usuario.token}`
            },
            body: dadosImagem
          }
        )

        const resultadoImagem = await respostaImagem.json()

        if (!respostaImagem.ok) {
          throw new Error(
            resultadoImagem.mensagem || 'Erro ao enviar imagem.'
          )
        }

        imagemFinal = `${API}${resultadoImagem.imagem}`
      }

      // Dados atualizados do produto.
      const dados = {
        nome: formulario.nome.trim(),
        descricao: formulario.descricao.trim(),
        categoria: formulario.categoria.trim(),
        preco: Number(formulario.preco),
        estoque: Number(formulario.estoque),
        imagem: imagemFinal,

        // IMPORTANTE: envia as variações atuais do formulário.
        variacoes: variacoes.map(variacao => ({
          tipo: variacao.tipo.trim(),
          valor: variacao.valor.trim()
        }))
      }

      const url = produtoEditando
        ? `${API}/produtos/${produtoEditando}`
        : `${API}/produtos`

      const resposta = await fetch(url, {
        method: produtoEditando ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${usuario.token}`
        },
        body: JSON.stringify(dados)
      })

      const resultado = await resposta.json()

      if (!resposta.ok) {
        throw new Error(
          resultado.mensagem || 'Não foi possível salvar o produto.'
        )
      }

      setMensagem(
        resultado.mensagem || 'Produto salvo com sucesso!'
      )

      limparFormulario()

      await carregarProdutos()

    } catch (error) {
      setErro(error.message)
    } finally {
      setSalvando(false)
    }
  }

  async function excluirProduto(id) {
    const confirmar = window.confirm(
      'Tem certeza de que deseja excluir este produto?'
    )

    if (!confirmar) return

    setErro('')
    setMensagem('')

    try {
      const resposta = await fetch(
        `${API}/produtos/${id}`,
        {
          method: 'DELETE',
          headers: obterCabecalho()
        }
      )

      const resultado = await resposta.json()

      if (!resposta.ok) {
        throw new Error(
          resultado.mensagem || 'Não foi possível excluir o produto.'
        )
      }

      setMensagem(resultado.mensagem)
      await carregarProdutos()

    } catch (error) {
      setErro(error.message)
    }
  }

  return (
    <main className="produtos-admin">

      <header className="produtos-admin-topo">
        <button
          type="button"
          className="botao-voltar-produtos"
          onClick={() => navigate('/funcionario')}
        >
          <ArrowLeft size={18} />
          Voltar
        </button>

        <div>
          <span>ÁREA ADMINISTRATIVA</span>
          <h1>Gerenciamento de Produtos</h1>
          <p>
            Cadastre, consulte, edite e gerencie os produtos da Mariflex.
          </p>
        </div>
      </header>

      {mensagem && (
        <div className="mensagem-produtos sucesso">
          {mensagem}
        </div>
      )}

      {erro && (
        <div className="mensagem-produtos erro">
          {erro}
        </div>
      )}

      <section className="formulario-produtos">

        <div className="titulo-formulario">
          <Package size={22} />
          <h2>
            {produtoEditando ? 'Editar produto' : 'Cadastrar produto'}
          </h2>
        </div>

        <form onSubmit={salvarProduto}>

          <div className="campos-produtos">

            <label>
              Nome do produto
              <input
                name="nome"
                value={formulario.nome}
                onChange={alterarCampo}
                maxLength="100"
                required
                placeholder="Ex.: Sofá de 3 lugares"
              />
            </label>

            <label>
              Categoria
              <input
                name="categoria"
                value={formulario.categoria}
                onChange={alterarCampo}
                maxLength="50"
                required
                placeholder="Ex.: Sofás"
              />
            </label>

            <label>
              Preço (R$)
              <input
                type="number"
                name="preco"
                value={formulario.preco}
                onChange={alterarCampo}
                min="0.01"
                step="0.01"
                required
              />
            </label>

            <label>
              Quantidade em estoque
              <input
                type="number"
                name="estoque"
                value={formulario.estoque}
                onChange={alterarCampo}
                min="0"
                step="1"
                required
              />
            </label>

            <label className="campo-imagem">
              Imagem do produto

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={evento => {
                  setArquivoImagem(
                    evento.target.files[0] || null
                  )
                }}
              />

              <input
                type="url"
                name="imagem"
                value={formulario.imagem}
                onChange={alterarCampo}
                maxLength="500"
                placeholder="Ou informe uma URL de imagem"
              />

              {arquivoImagem && (
                <span>
                  Arquivo selecionado: {arquivoImagem.name}
                </span>
              )}
            </label>

            <label className="campo-descricao">
              Descrição
              <textarea
                name="descricao"
                value={formulario.descricao}
                onChange={alterarCampo}
                maxLength="200"
                required
                placeholder="Descreva as características do produto."
              />
            </label>

          </div>

          <section className="variacoes-produto">

            <h3>Variações do produto</h3>

            <div className="campos-variacao">

              <input
                value={novaVariacao.tipo}
                onChange={evento =>
                  setNovaVariacao(atual => ({
                    ...atual,
                    tipo: evento.target.value
                  }))
                }
                placeholder="Tipo (ex.: Cor)"
                maxLength={30}
              />

              <input
                value={novaVariacao.valor}
                onChange={evento =>
                  setNovaVariacao(atual => ({
                    ...atual,
                    valor: evento.target.value
                  }))
                }
                placeholder="Valor (ex.: Bege)"
                maxLength={100}
              />

              <button
                type="button"
                onClick={adicionarVariacao}
              >
                Adicionar
              </button>

            </div>

            <div className="lista-variacoes">

              {variacoes.map((variacao, indice) => (
                <div
                  className="item-variacao"
                  key={`${variacao.tipo}-${indice}`}
                >
                  <span>
                    <strong>{variacao.tipo}:</strong> {variacao.valor}
                  </span>

                  <button
                    type="button"
                    onClick={() => removerVariacao(indice)}
                  >
                    Remover
                  </button>
                </div>
              ))}

              {variacoes.length === 0 && (
                <p>Nenhuma variação cadastrada.</p>
              )}

            </div>

          </section>

          <div className="botoes-formulario-produtos">

            <button
              type="submit"
              disabled={salvando}
              className="botao-salvar-produto"
            >
              <Plus size={18} />

              {salvando
                ? 'Salvando...'
                : produtoEditando
                  ? 'Salvar alterações'
                  : 'Cadastrar produto'}
            </button>

            {produtoEditando && (
              <button
                type="button"
                className="botao-cancelar-produto"
                onClick={limparFormulario}
                disabled={salvando}
              >
                Cancelar edição
              </button>
            )}

          </div>

        </form>

      </section>

      <section className="lista-produtos-admin">

        <div className="lista-produtos-topo">
          <div>
            <h2>Produtos cadastrados</h2>
            <p>
              {produtos.length} produto(s) encontrado(s)
            </p>
          </div>
        </div>

        <div className="busca-produtos-admin">
          <Search size={18} />

          <input
            value={busca}
            onChange={evento => setBusca(evento.target.value)}
            placeholder="Buscar produto..."
          />
        </div>

        <div className="filtros-produtos-admin">

          <select
            value={categoria}
            onChange={evento => setCategoria(evento.target.value)}
          >
            <option value="">Todas as categorias</option>

            {Array.from(
              new Set(produtos.map(p => p.categoria))
            ).map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <input
            type="number"
            placeholder="Preço mínimo"
            min="0"
            value={precoMin}
            onChange={evento => setPrecoMin(evento.target.value)}
          />

          <input
            type="number"
            placeholder="Preço máximo"
            min="0"
            value={precoMax}
            onChange={evento => setPrecoMax(evento.target.value)}
          />

          <select
            value={disponivel}
            onChange={evento => setDisponivel(evento.target.value)}
          >
            <option value="">Todos os estoques</option>
            <option value="true">Disponíveis</option>
            <option value="false">Sem estoque</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setBusca('')
              setCategoria('')
              setPrecoMin('')
              setPrecoMax('')
              setDisponivel('')
            }}
          >
            Limpar filtros
          </button>

        </div>

        {carregando ? (
          <p className="estado-produtos">
            Carregando produtos...
          </p>
        ) : produtos.length === 0 ? (
          <p className="estado-produtos">
            Nenhum produto encontrado.
          </p>
        ) : (

          <div className="grade-produtos-admin">

            {produtos.map(produto => (

              <article
                className="card-produto-admin"
                key={produto.idprodutos}
              >

                {produto.imagem ? (
                  <img
                    src={produto.imagem}
                    alt={produto.nome}
                    className="imagem-produto-admin"
                  />
                ) : (
                  <div className="imagem-produto-vazia">
                    <Package size={38} />
                    <span>Sem imagem</span>
                  </div>
                )}

                <div className="informacoes-produto-admin">

                  <span className="categoria-produto-admin">
                    {produto.categoria}
                  </span>

                  <h3>{produto.nome}</h3>

                  <p>{produto.descricao}</p>

                  <strong className="preco-produto-admin">
                    {Number(produto.preco).toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL'
                    })}
                  </strong>

                  <span className="estoque-produto-admin">
                    Estoque: {produto.estoque}
                  </span>

                  {produto.variacaoproduto?.length > 0 && (
                    <div>
                      {produto.variacaoproduto.map((v, i) => (
                        <p key={v.idvariacao || i}>
                          <strong>{v.tipo}:</strong> {v.valor}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="acoes-produto-admin">

                    <button
                      type="button"
                      onClick={() => editarProduto(produto)}
                      className="botao-editar-produto"
                    >
                      <Pencil size={16} />
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={() => excluirProduto(produto.idprodutos)}
                      className="botao-excluir-produto"
                    >
                      <Trash2 size={16} />
                      Excluir
                    </button>

                  </div>

                </div>

              </article>

            ))}

          </div>
        )}

      </section>

    </main>
  )
}

export default Produtos
