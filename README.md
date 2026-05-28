# Sudoku Skip List

**Estrutura de Dados II** · Luigi · Antônio · Clara · Miracle

Sistema de busca de soluções de Sudoku usando uma **Skip List implementada do zero**, com interface web pra demonstrar busca, manipulação, benchmark e a estrutura interna da lista.

## Como rodar

```bash
pip install -r requirements.txt

# coloque o sudoku.csv (formato quiz,solution) em data/
# default: data/sudoku.csv. Pode trocar via .env (copie .env.example -> .env)

./run.sh
# ou: uvicorn server.main:app --reload --port 8000
```

Abra <http://localhost:8000>.

Variáveis de ambiente:
- `SUDOKU_CSV_PATH` — caminho do CSV (default `data/sudoku.csv`)
- `LOAD_LIMIT` — quantos puzzles carregar na inicialização (default `10000`)

## Testes

```bash
pytest tests/ -v
```

## Arquitetura

```
skiplist.py        Node, SkipList, insert/search/delete, search_trace
sudoku_io.py       leitura CSV, validação, parse de tabuleiro
server/
  main.py          FastAPI app, carga do CSV no startup
  api.py           endpoints REST
  benchmark.py     comparativo dict / SkipList / list
  static/          frontend (HTML + CSS + JS, sem build)
tests/             pytest
```

A SkipList vive como singleton em memória no processo do servidor — é destruída quando o uvicorn é reiniciado.

## O que é uma Skip List

Estrutura de dados ordenada baseada em listas encadeadas com vários *níveis*. O nível mais baixo contém todos os elementos em ordem; níveis acima funcionam como atalhos que pulam vários elementos de uma vez. A altura de cada nó é decidida aleatoriamente (probabilidade `p = 0.5`), o que dá em média **O(log n)** para busca, inserção e remoção sem precisar do código complexo de uma árvore balanceada.

## Por que aqui

Cada Sudoku é uma string de 81 caracteres (puzzle → solução). Precisamos de:
- **busca** rápida pra devolver a solução de um puzzle
- **inserção** e **remoção** de novos puzzles
- **ordem** preservada (`dict` resolveria a busca em O(1) mas perderia a ordenação)

Skip List entrega O(log n) em todas as operações **e** mantém a ordem.

## Complexidades

| Operação | Esperado | Pior caso |
|---|---|---|
| Inserção | O(log n) | O(n) |
| Busca    | O(log n) | O(n) |
| Remoção  | O(log n) | O(n) |
| Espaço   | O(n)     | O(n log n) |

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/stats` | tamanho, nível atual, distribuição de alturas |
| GET | `/api/search?key=` | busca solução |
| POST | `/api/insert` | insere `{key, value}` |
| DELETE | `/api/delete?key=` | remove |
| GET | `/api/history` | últimas 50 buscas |
| GET | `/api/structure?n=&offset=` | janela de nós (pra desenhar o SVG) |
| POST | `/api/benchmark` | compara dict / SkipList / list |
| GET | `/api/search/trace?key=` | passos da busca (alimenta a animação) |

## Divisão original (notebook → web)

| Pessoa | Responsabilidade |
|---|---|
| Luigi | Node, SkipList, random_level, insert |
| Antônio | search, delete, testes |
| Clara | leitura CSV, construção, benchmark |
| Miracle | introdução, interface, visualização |
