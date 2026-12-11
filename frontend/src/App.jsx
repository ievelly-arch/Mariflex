
import { Routes, Route, Navigate } from 'react-router-dom'

import Home from './Componentes/Home/Home'
import Login from './Componentes/Login/Login'
import Cadastro from './Componentes/Cadastro/Cadastro'
import Carrinho from './Componentes/Carrinho/Carrinho'
import Favoritos from './Componentes/Favoritos/Favoritos'
import Catalogo from './Componentes/Catalogo/Catalogo'
import Perfil from './Componentes/Perfil/perfil'
import DetalhesProduto from './Componentes/DetalhesProduto/DetalhesProduto'
import RotaProtegida from './Componentes/RotaProtegida/RotaProtegida'
import RotaPublica from './Componentes/RotaPublica/RotaPublica'
import AreaFuncionario from './Componentes/AreaFuncionario/AreaFuncionario'
import RotaAdministrador from './Componentes/RotaAdministrador/RotaAdministrador'
import AdministracaoFuncionarios from './Componentes/Administracao/AdministracaoFuncionarios'
import Produtos from './Componentes/Produtos/Produtos'
import Estoque from './Componentes/Estoque/Estoque'
import Pedidos from './Componentes/Pedidos/Pedidos'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />

      <Route
        path="/login"
        element={
          <RotaPublica>
            <Login />
          </RotaPublica>
        }
      />

      <Route
        path="/cadastro"
        element={
          <RotaPublica>
            <Cadastro />
          </RotaPublica>
        }
      />

      <Route
        path="/carrinho"
        element={
          <RotaProtegida tipoPermitido="cliente">
            <Carrinho />
          </RotaProtegida>
        }
      />

      <Route path="/catalogo" element={<Catalogo />} />

      <Route
  path="/favoritos"
  element={
    <RotaProtegida tipoPermitido="cliente">
      <Favoritos />
    </RotaProtegida>
  }
/>

      <Route
        path="/perfil"
        element={
          <RotaProtegida tipoPermitido="cliente">
            <Perfil />
          </RotaProtegida>
        }
      />

      <Route
        path="/funcionario"
        element={
          <RotaProtegida tipoPermitido="funcionario">
            <AreaFuncionario />
          </RotaProtegida>
        }
      />

      <Route
        path="/produto/:id"
        element={<DetalhesProduto />}
      />

      <Route
        path="/administracao/funcionarios"
        element={
          <RotaAdministrador>
            <AdministracaoFuncionarios />
          </RotaAdministrador>
        }
      />

<Route
  path="/funcionario/produtos"
  element={
    <RotaProtegida tipoPermitido="funcionario">
      <Produtos />
    </RotaProtegida>
  }
/>

<Route
  path="/funcionario/estoque"
  element={
    <RotaProtegida tipoPermitido="funcionario">
      <Estoque />
    </RotaProtegida>
  }
/>

<Route
  path="/funcionario/pedidos"
  element={
    <RotaAdministrador>
      <Pedidos />
    </RotaAdministrador>
  }
/>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}


export default App
