
import { Routes, Route, Navigate } from 'react-router-dom'

import Home from './Componentes/Home/Home'
import Login from './Componentes/Login/Login'
import Cadastro from './Componentes/Cadastro/Cadastro'
import Carrinho from './Componentes/Carrinho/Carrinho'
import Catalogo from './Componentes/Catalogo/Catalogo'
import Perfil from './Componentes/Perfil/perfil'
import DetalhesProduto from './Componentes/DetalhesProduto/DetalhesProduto'
import RotaProtegida from './Componentes/RotaProtegida/RotaProtegida'
import RotaPublica from './Componentes/RotaPublica/RotaPublica'
import AreaFuncionario from './Componentes/AreaFuncionario/AreaFuncionario'
import RotaAdministrador from './Componentes/RotaAdministrador/RotaAdministrador'
import AdministracaoFuncionarios from './Componentes/Administracao/AdministracaoFuncionarios'
import RotaAdministrador from './Componentes/RotaAdministrador/RotaAdministrador'

function App() {
  return (
    <Routes>
      {/* Página inicial */}
      <Route path="/" element={<Home />} />

      {/* Login */}
      <Route
        path="/login"
        element={
          <RotaPublica>
            <Login />
          </RotaPublica>
        }
      />

      {/* Cadastro */}
      <Route
        path="/cadastro"
        element={
          <RotaPublica>
            <Cadastro />
          </RotaPublica>
        }
      />

      {/* Carrinho: somente clientes */}
      <Route
        path="/carrinho"
        element={
          <RotaProtegida tipoPermitido="cliente">
            <Carrinho />
          </RotaProtegida>
        }
      />

      {/* Catálogo */}
      <Route path="/catalogo" element={<Catalogo />} />

      {/* Perfil: somente clientes */}
      <Route
        path="/perfil"
        element={
          <RotaProtegida tipoPermitido="cliente">
            <Perfil />
          </RotaProtegida>
        }
      />

      {/* Área do funcionário */}
      <Route
        path="/funcionario"
        element={
          <RotaProtegida tipoPermitido="funcionario">
            <AreaFuncionario />
          </RotaProtegida>
        }
      />

           {/* Detalhes do produto */}
      <Route path="/produto/:id" element={<DetalhesProduto />} />

      {/* Administração: somente administradores */}
      <Route
        path="/administracao/funcionarios"
        element={
          <RotaAdministrador>
            <div>Página administrativa em desenvolvimento.</div>
          </RotaAdministrador>
        }
      />

      {/* Administração de funcionários: somente administrador */}
<Route
  path="/administracao/funcionarios"
  element={
    <RotaAdministrador>
      <AdministracaoFuncionarios />
    </RotaAdministrador>
  }
/>

      {/* Qualquer rota inexistente volta para a Home */}
      <Route path="*" element={<Navigate to="/" replace />} />
<Route
  path="/administracao/funcionarios"
  element={
    <RotaAdministrador>
      <div>Página administrativa em desenvolvimento.</div>
    </RotaAdministrador>
  }
/>

    </Routes>
  )
}

export default App

