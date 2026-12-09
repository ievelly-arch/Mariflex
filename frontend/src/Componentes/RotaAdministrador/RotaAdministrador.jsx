
import { Navigate } from 'react-router-dom'

function RotaAdministrador({ children }) {
  let usuario = null

  try {
    usuario = JSON.parse(
      localStorage.getItem('mariflexUsuario')
    )
  } catch {
    usuario = null
  }

  if (!usuario || !usuario.token) {
    return <Navigate to="/login" replace />
  }

  if (
    usuario.tipo !== 'funcionario' ||
    usuario.cargo?.trim().toLowerCase() !== 'administrador'
  ) {
    return <Navigate to="/funcionario" replace />
  }

  return children
}

export default RotaAdministrador
