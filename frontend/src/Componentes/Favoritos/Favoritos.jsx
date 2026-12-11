
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './Favoritos.css'

const CHAVE_FAVORITOS = 'mariflexFavoritos'

const imagemPadrao =
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=85'

function formatarPreco(preco) {
  return Number(preco).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function lerFavoritos() {
  try {
    const dados = localStorage.getItem(CHAVE_FAVORITOS)
    const itens = dados ? JSON.parse(dados) : []
    return Array.isArray(itens) ? itens : []
  } catch {
    return []
  }
}

function Favoritos() {
  const [favoritos, setFavoritos] = useState(lerFavoritos)

  useEffect(() => {
    function atualizarFavoritos() {
      setFavoritos(lerFavoritos())
    }

    window.addEventListener('storage', atualizarFavoritos)
    return () => window.removeEventListener('storage', atualizarFavoritos)
  }, [])

  function removerFavorito(id) {
    const novosFavoritos = favoritos.filter(
      (item) => String(item.id) !== String(id),
    )

    localStorage.setItem(
      CHAVE_FAVORITOS,
      JSON.stringify(novosFavoritos),
    )

    setFavoritos(novosFavoritos)
  }

  return (
    <main className="favoritos-page">
      <header className="favoritos-header">
        <Link to="/" className="favoritos-logo">
          MARIFLEX
        </Link>

        <nav>
          <Link to="/catalogo">Continuar comprando</Link>
          <Link to="/carrinho">Carrinho</Link>
        </nav>
      </header>

      <section className="favoritos-conteudo">
        <p className="favoritos-eyebrow">SUA SELEÇÃO ESPECIAL</p>
        <h1>Meus favoritos</h1>
        <p className="favoritos-descricao">
          Os produtos que você escolheu para guardar com carinho.
        </p>

        {favoritos.length === 0 ? (
          <div className="favoritos-vazio">
            <span>♡</span>
            <h2>Nenhum favorito por enquanto</h2>
            <p>
              Explore nosso catálogo e toque no coração dos produtos
              que você mais gostar.
            </p>
            <Link to="/catalogo">Explorar produtos</Link>
          </div>
        ) : (
          <div className="favoritos-grid">
            {favoritos.map((produto) => (
              <article className="favorito-card" key={produto.id}>
                <div className="favorito-imagem-container">
                  <img
                    src={produto.imagem || imagemPadrao}
                    alt={produto.nome}
                    onError={(evento) => {
                      evento.currentTarget.onerror = null
                      evento.currentTarget.src = imagemPadrao
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => removerFavorito(produto.id)}
                    aria-label={`Remover ${produto.nome} dos favoritos`}
                  >
                    ♥
                  </button>
                </div>

                <div className="favorito-info">
                  <span>{produto.categoria}</span>
                  <h2>{produto.nome}</h2>
                  <strong>{formatarPreco(produto.preco)}</strong>

                  <Link to={`/produto/${produto.id}`}>
                    Ver detalhes
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="favoritos-footer">
        <strong>MARIFLEX</strong>
        <p>Conforto e estilo para o seu lar.</p>
      </footer>
    </main>
  )
}

export default Favoritos
