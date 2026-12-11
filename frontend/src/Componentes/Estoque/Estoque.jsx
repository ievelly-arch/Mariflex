
import { useEffect, useState } from 'react'
import './Estoque.css'

const API = 'http://localhost:3000'

function Estoque() {
  const [produtos, setProdutos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [quantidades, setQuantidades] = useState({})

 function obterToken() {
  try {
    const usuario = JSON.parse(
      localStorage.getItem('mariflexUsuario')
    )

    return usuario?.token || ''
  } catch {
    return ''
  }
}

const token = obterToken()

  async function carregarEstoque() {
    try {
      setErro('')

      const resposta = await fetch(`${API}/estoque`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      const dados = await resposta.json()

      if (!resposta.ok) {
        throw new Error(dados.mensagem || 'Erro ao carregar estoque.')
      }

      setProdutos(dados)
    } catch (error) {
      setErro(error.message)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregarEstoque()
  }, [])

  async function movimentarEstoque(id, operacao) {
    const quantidade = Number(quantidades[id])

    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      setErro('Informe uma quantidade inteira maior que zero.')
      return
    }

    try {
      setErro('')

      const resposta = await fetch(`${API}/estoque/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ operacao, quantidade })
      })

      const dados = await resposta.json()

      if (!resposta.ok) {
        throw new Error(dados.mensagem || 'Erro ao atualizar estoque.')
      }

      setQuantidades(prev => ({ ...prev, [id]: '' }))
      await carregarEstoque()
    } catch (error) {
      setErro(error.message)
    }
  }

  if (carregando) {
    return <p className="estoque-mensagem">Carregando estoque...</p>
  }

  return (
    <main className="pagina-estoque">
      <header className="estoque-cabecalho">
        <div>
          <h1>Gerenciamento de estoque</h1>
          <p>Consulte e atualize a quantidade dos seus produtos.</p>
        </div>

        <button onClick={carregarEstoque}>
          Atualizar
        </button>
      </header>

      {erro && <p className="estoque-erro">{erro}</p>}

      {erro ? null : produtos.length === 0 ? (
  <p>Nenhum produto cadastrado.</p>
      ) : (
        <div className="estoque-lista">
          {produtos.map(produto => (
            <article className="estoque-card" key={produto.idprodutos}>
              <div className="estoque-produto">
                {produto.imagem ? (
                  <img
  src={
    produto.imagem.startsWith('http')
      ? produto.imagem
      : `${API}${produto.imagem}`
  }
  alt={produto.nome}
/>
                ) : (
                  <div className="estoque-sem-imagem">Sem imagem</div>
                )}

                <div>
                  <h2>{produto.nome}</h2>
                  <p>{produto.categoria}</p>
                  <strong>Quantidade: {produto.estoque}</strong>
                  <span className={`estoque-status ${
                    produto.estoque === 0
                      ? 'esgotado'
                      : produto.estoque <= 5
                        ? 'baixo'
                        : 'disponivel'
                  }`}>
                    {produto.situacao}
                  </span>
                </div>
              </div>

              <div className="estoque-acoes">
                <input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Quantidade"
                  value={quantidades[produto.idprodutos] || ''}
                  onChange={e =>
                    setQuantidades(prev => ({
                      ...prev,
                      [produto.idprodutos]: e.target.value
                    }))
                  }
                />

                <button
                  onClick={() => movimentarEstoque(produto.idprodutos, 'entrada')}
                >
                  Entrada
                </button>

                <button
                  className="botao-saida"
                  onClick={() => movimentarEstoque(produto.idprodutos, 'saida')}
                >
                  Saída
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}

export default Estoque
