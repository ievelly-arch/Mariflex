# API de Produtos — Mariflex

Base URL: http://localhost:3000/produtos

## 1. Listar produtos
GET /produtos

Rota pública.

Parâmetros opcionais:
- busca: pesquisa por nome ou descrição.
- categoria: filtra por categoria.
- precoMin: preço mínimo.
- precoMax: preço máximo.
- disponivel: true ou false.

Exemplo:
GET /produtos?categoria=Sofás&disponivel=true

## 2. Consultar detalhes
GET /produtos/:id

Rota pública.

Retorna os dados do produto e suas variações.

## 3. Cadastrar produto
POST /produtos

Rota protegida. Acesso exclusivo a funcionários ativos.

Campos:
- nome
- descricao
- categoria
- preco
- estoque
- imagem
- variacoes

## 4. Atualizar produto
PUT /produtos/:id

Rota protegida. Acesso exclusivo a funcionários ativos.

Permite atualizar os dados do produto e suas variações.

## 5. Excluir produto
DELETE /produtos/:id

Rota protegida. Acesso exclusivo a funcionários ativos.

Não permite excluir produtos vinculados a pedidos quando houver restrição no banco de dados.

## Autenticação

As rotas protegidas exigem token JWT no cabeçalho:

Authorization: Bearer TOKEN

## Respostas

- 200: operação realizada.
- 201: produto cadastrado.
- 400: dados inválidos.
- 401: autenticação inválida ou ausente.
- 403: acesso não autorizado.
- 404: produto não encontrado.
- 409: conflito ao excluir produto.
- 500: erro interno do servidor.
