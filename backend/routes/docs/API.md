Documentação da API — Mariflex

1. Informações gerais

- Projeto: Mariflex
- Tecnologia: Node.js, Express e Prisma ORM
- Banco de dados: MySQL
- Endereço local: "http://localhost:3000"
- Prefixo das rotas de usuários: "/users"

2. Autenticação

A autenticação utiliza tokens JWT.

Após realizar o login com sucesso, a API retorna um token com validade de 2 horas.

Nas rotas protegidas, enviar o cabeçalho:

"Authorization: Bearer TOKEN"

3. Rotas de usuários

3.1. Verificar funcionamento da rota

- Método: GET
- Endpoint: "/users/teste"
- Autenticação: Não exige.

Retorna uma mensagem indicando que a rota está funcionando.

3.2. Cadastro de cliente

- Método: POST
- Endpoint: "/users"
- Autenticação: Não exige.

Dados enviados:

- "cpf"
- "nome"
- "email"
- "telefone"
- "endereco"
- "senha"

Resposta de sucesso: HTTP 201.

3.3. Login

- Método: POST
- Endpoint: "/users/login"
- Autenticação: Não exige.

Dados enviados:

- "email"
- "senha"

Aceita contas de clientes e funcionários.

Resposta de sucesso: HTTP 200, contendo o token JWT, o tipo de usuário e seus dados básicos.

3.4. Consultar perfil do cliente

- Método: GET
- Endpoint: "/users/perfil/:cpf"
- Autenticação: Obrigatória.

O cliente só pode consultar o próprio perfil.

Retorna os dados básicos do cliente e seu histórico de pedidos.

3.5. Solicitar recuperação de senha

- Método: POST
- Endpoint: "/users/recuperar-senha"
- Autenticação: Não exige.

Dados enviados:

- "email"
- "tipo" ("cliente" ou "funcionario")

Envia um código de recuperação por e-mail, com validade de 15 minutos.

Possui limite de solicitações por IP.

3.6. Redefinir senha

- Método: POST
- Endpoint: "/users/redefinir-senha"
- Autenticação: Não exige.

Dados enviados:

- "email"
- "tipo"
- "codigo"
- "novaSenha"

A nova senha deve possuir pelo menos 8 caracteres.

O código é de uso único e possui limite de 5 tentativas incorretas.

4. Segurança

A API utiliza:

- Hash de senhas com bcrypt.
- Autenticação com JWT.
- Verificação de permissões.
- Validação dos dados recebidos.
- Proteção contra excesso de solicitações de recuperação.
- Códigos de recuperação armazenados em formato hash.
- Expiração e uso único dos códigos de recuperação.

5. Middleware

Autenticação

Arquivo: "middleware/autenticacao.js"

Verifica a validade do token JWT e identifica o usuário autenticado.

Administrador

Arquivo: "middleware/administrador.js"

Verifica se o usuário autenticado é um funcionário com cargo de administrador.

Limite de recuperação

Arquivo: "middleware/limiteRecuperacao.js"

Limita as solicitações de recuperação de senha a 5 por IP em uma janela de 15 minutos.

6. Observação

Esta documentação descreve as rotas implementadas no módulo de usuários. Os módulos de produtos, pedidos e pagamentos possuem documentação própria, sob responsabilidade das respectivas colaboradoras.