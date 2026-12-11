
import { useEffect, useState } from 'react'

const API = 'http://localhost:3000'

function Pedidos() {
  const [pedidos, setPedidos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [pedidoSelecionado, setPedidoSelecionado] = useState(null)
const [carregandoDetalhes, setCarregandoDetalhes] = useState(false)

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

  async function carregarPedidos() {
    try {
      setErro('')

      const resposta = await fetch(`${API}/pedidos`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      const dados = await resposta.json()

      if (!resposta.ok) {
        throw new Error(
          dados.mensagem || 'Erro ao carregar pedidos.'
        )
      }

      if (!Array.isArray(dados)) {
        throw new Error('A API não retornou uma lista de pedidos.')
      }

      setPedidos(dados)
    } catch (error) {
      setErro(error.message)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregarPedidos()
  }, [])

  async function aprovarPedido(id) {
  const confirmar = window.confirm(
    `Deseja realmente aprovar o pedido ${id}?`
  )

  if (!confirmar) return

  try {
    setErro('')

    const resposta = await fetch(`${API}/pedidos/${id}/aprovar`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`
      }
    })

    const dados = await resposta.json()

    if (!resposta.ok) {
      throw new Error(
        dados.mensagem || 'Erro ao aprovar pedido.'
      )
    }

    await carregarPedidos()

    alert('Pedido aprovado com sucesso!')
  } catch (error) {
    setErro(error.message)
  }
}

async function verDetalhes(id) {
  try {
    setErro('')
    setCarregandoDetalhes(true)

    const resposta = await fetch(`${API}/pedidos/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })

    const dados = await resposta.json()

    if (!resposta.ok) {
      throw new Error(
        dados.mensagem || 'Erro ao carregar detalhes do pedido.'
      )
    }

    setPedidoSelecionado(dados)
  } catch (error) {
    setErro(error.message)
  } finally {
    setCarregandoDetalhes(false)
  }
}

  function formatarData(data) {
    return new Date(data).toLocaleDateString('pt-BR')
  }

  function formatarValor(valor) {
    return Number(valor).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    })
  }

  if (carregando) {
    return <p>Carregando pedidos...</p>
  }

  return (
    <main className="pagina-pedidos">
      <header>
        <div>
          <h1>Gerenciamento de pedidos</h1>
          <p>Consulte os pedidos realizados na Mariflex.</p>
        </div>

        <button onClick={carregarPedidos}>
          Atualizar
        </button>
      </header>

      {erro && <p>{erro}</p>}

      {pedidoSelecionado && (
  <section className="detalhes-pedido">
    <h2>Detalhes do pedido #{pedidoSelecionado.idpedido}</h2>

    <button onClick={() => setPedidoSelecionado(null)}>
      Fechar detalhes
    </button>

    <h3>Informações do cliente</h3>
    <p>Nome: {pedidoSelecionado.cliente?.nome}</p>
    <p>E-mail: {pedidoSelecionado.cliente?.email}</p>
    <p>Telefone: {pedidoSelecionado.cliente?.telefone}</p>
    <p>Endereço: {pedidoSelecionado.cliente?.endereco}</p>

    <h3>Informações do pedido</h3>
    <p>Data: {formatarData(pedidoSelecionado.data)}</p>
    <p>Pagamento: {pedidoSelecionado.pagamento}</p>
    <p>Status: {pedidoSelecionado.status}</p>
    <p>Status do pagamento: {pedidoSelecionado.status_pagamento}</p>
    <p>Valor total: {formatarValor(pedidoSelecionado.valor_total)}</p>

    <h3>Produtos</h3>

    {pedidoSelecionado.itempedido?.map((item, index) => (
      <div key={index}>
        <p>Produto: {item.produto?.nome}</p>
        <p>Quantidade: {item.quantidade}</p>
        <p>Preço: {formatarValor(item.preco)}</p>
      </div>
    ))}
  </section>
)}

      {!erro && pedidos.length === 0 && (
        <p>Nenhum pedido encontrado.</p>
      )}

      {!erro && pedidos.length > 0 && (
        <div>
          <table>
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Data</th>
                <th>Pagamento</th>
                <th>Quantidade de itens</th>
                <th>Valor total</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              {pedidos.map(pedido => (
                <tr key={pedido.idpedido}>
                  <td>#{pedido.idpedido}</td>
                  <td>{formatarData(pedido.data)}</td>
                  <td>{pedido.pagamento}</td>
                  <td>{pedido._count?.itempedido ?? 0}</td>
                  <td>{formatarValor(pedido.valor_total)}</td>
                  <td>{pedido.status}</td>
                  <td>
  <button
    onClick={() => verDetalhes(pedido.idpedido)}
    disabled={carregandoDetalhes}
  >
    Ver detalhes
  </button>

  {pedido.status === 'PENDENTE' && (
    <button
      onClick={() => aprovarPedido(pedido.idpedido)}
    >
      Aprovar
    </button>
  )}
</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}

export default Pedidos
