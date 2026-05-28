# Sudoku Skip List — Guia de Apresentação

**Estrutura de Dados II** · Luigi · Antônio · Clara · Miracle

Este documento é o material de estudo para a apresentação do projeto. A ideia
é dar uma visão completa: o problema, a estrutura escolhida, por que ela faz
sentido, e os pontos de decisão que apareceram no caminho.

---

## 1. O problema

Temos um dataset com **milhões de pares** `(puzzle, solução)` de Sudoku. Cada
puzzle é representado como uma string de 81 dígitos:

```
530070000600195000098000060800060003400803001700020006060000280000419005000080079
```

O objetivo do projeto é construir uma **tabela de busca** que permita:

- **buscar** rapidamente a solução de um puzzle dado
- **inserir** novos puzzles
- **remover** puzzles existentes
- manter os puzzles em **ordem** (para podermos iterar, fazer faixas, etc.)

Em cima disso, construímos uma interface web que permite visualizar a estrutura
interna da Skip List, animar o processo de busca, e comparar o desempenho com
outras estruturas (`dict` e lista linear).

---

## 2. O que é uma Skip List

A Skip List é uma estrutura ordenada baseada em listas encadeadas com **vários
níveis**:

- O nível 0 contém **todos** os elementos em ordem.
- Os níveis acima funcionam como **atalhos**: pulam vários elementos de uma vez.
- A altura de cada nó é decidida **aleatoriamente** com probabilidade `p = 0.5`.

Visualmente:

```
nível 3:  H ─────────────────────► 50 ─────────────► NULL
nível 2:  H ─────────► 20 ───────► 50 ─────────────► NULL
nível 1:  H ──► 10 ──► 20 ──► 35 ► 50 ──► 70 ──────► NULL
nível 0:  H ──► 10 ──► 20 ──► 35 ► 50 ──► 70 ──► 90 ► NULL
```

Para buscar uma chave, começamos no nível mais alto e descemos sempre que o
próximo nó ultrapassaria a chave procurada. Isso transforma a busca de O(n)
(lista comum) em **O(log n) esperado**, sem o custo de implementar e balancear
uma árvore.

### Complexidades

| Operação | Caso esperado | Pior caso |
|---|---|---|
| Inserção | O(log n) | O(n) |
| Busca    | O(log n) | O(n) |
| Remoção  | O(log n) | O(n) |
| Espaço   | O(n)     | O(n log n) |

O pior caso só acontece se as alturas saírem todas iguais (probabilidade
desprezível para n grande). Na média, o número de comparações por busca fica
próximo de `log₂(n)` — o benchmark do projeto exibe esse valor lado a lado com
o tempo real medido.

---

## 3. Por que Skip List, e não outra coisa

| Estrutura | Busca | Insert/Remove | Mantém ordem? | Custo de implementação |
|---|---|---|---|---|
| Lista linear | O(n) | O(1) append, O(n) ordenado | sim | trivial |
| `dict` (hash) | O(1) médio | O(1) médio | **não** | trivial |
| Árvore AVL/Rubro-Negra | O(log n) | O(log n) | sim | alto (rotações) |
| **Skip List** | **O(log n)** | **O(log n)** | **sim** | **baixo** |

A escolha da Skip List foi guiada por dois critérios:

1. **Equilíbrio entre desempenho e simplicidade.** Atinge o mesmo O(log n) de
   uma árvore balanceada, mas sem o código de rotações e rebalanceamento. A
   aleatoriedade nas alturas substitui o balanceamento explícito.
2. **Ordem preservada.** Um `dict` resolveria a busca em O(1), mas perderíamos
   a ordenação. Como faz parte do escopo da disciplina demonstrar a estrutura
   ordenada, e como queremos suportar iteração e janelas de visualização, a
   Skip List é a opção natural.

---

## 4. Decisões de implementação

### 4.1. Como representar uma chave de 81 dígitos

Cada Sudoku tem 81 dígitos. Um número desse tamanho **não cabe** em nenhum
tipo numérico primitivo (`int32`, `int64`, `uint64`, ...). Mesmo um inteiro
de 256 bits não chega perto.

Possíveis abordagens:

- Usar uma biblioteca de inteiros arbitrariamente grandes (`bignum`).
- Hashear a string e perder a ordem.
- **Armazenar como string.** ← escolhido

Por que string funciona:

- Representa os 81 caracteres sem perda de informação.
- **Todas as chaves têm exatamente o mesmo comprimento (81).** Isso é o que
  garante que a comparação lexicográfica entre strings preserve a ordem
  numérica natural — não temos o problema clássico de `"10" < "2"` porque
  todas as chaves são paddadas implicitamente pelo formato.
- A comparação `cur.forward[i].key < key` em Python já faz exatamente o que
  a Skip List precisa.
- Zero dependência externa.

> **Resumo da decisão:** strings de tamanho fixo são a representação mais
> simples e segura. A comparação lexicográfica coincide com a ordem numérica
> exatamente porque o comprimento é fixo.

### 4.2. Construção da tabela de busca em tempo viável

Construir a tabela ingenuamente, inserindo cada par numa lista ordenada,
custaria O(n²): cada inserção percorre, em média, metade da lista para
encontrar a posição correta. Para milhões de registros, isso é inviável.

A estratégia adotada combina dois elementos:

**(a) Skip List como destino** — cada inserção custa O(log n) esperado, então
a construção total é:

```
n × O(log n) = O(n log n)
```

**(b) Leitura incremental do CSV** — o arquivo é lido linha a linha; cada
linha é inserida imediatamente e a memória da linha pode ser descartada:

```
ler linha → extrair (puzzle, solução) → inserir → descartar
```

Vantagens:

- Não carregamos o arquivo inteiro na RAM.
- A construção é dominada pelo tempo de inserção, não pelo IO.
- Funciona com datasets que não caberiam em memória de uma vez.

> **Resumo da decisão:** streaming + Skip List dão O(n log n) na construção
> e consumo de memória estável. Sem isso, o projeto não roda no dataset
> completo.

### 4.3. Parâmetros da Skip List

```python
MAX_LEVEL = 16
P = 0.5
```

- `P = 0.5`: cada nó tem 50% de chance de subir um nível. É o valor canônico
  do paper original (Pugh, 1990) e dá O(log n) esperado.
- `MAX_LEVEL = 16`: suporta confortavelmente até `2^16 = 65 536` elementos
  no caso ideal. Para o nosso dataset (10k de carga padrão via `LOAD_LIMIT`),
  16 é suficiente; aumentar não traria ganho prático e gastaria mais memória
  no header.

### 4.4. Função `random_level`

```python
def random_level(self) -> int:
    lvl = 0
    while random.random() < self.P and lvl < self.MAX_LEVEL:
        lvl += 1
    return lvl
```

Sorteia a altura do novo nó. Cada nível extra exige passar num "joga moeda
e sai cara". A distribuição resultante é geométrica: ~50% dos nós ficam só
no nível 0, ~25% sobem ao 1, ~12.5% ao 2, e assim por diante.

---

## 5. Anatomia do código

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

### Insert (esqueleto)

```python
def insert(self, key: str, value: str) -> bool:
    update = [None] * (self.MAX_LEVEL + 1)
    cur = self.header

    # 1. desce do nível mais alto, registrando o último nó por nível
    for i in range(self.level, -1, -1):
        while cur.forward[i] and cur.forward[i].key < key:
            cur = cur.forward[i]
        update[i] = cur

    # 2. se a chave já existe, só atualiza o valor
    cur = cur.forward[0]
    if cur and cur.key == key:
        cur.value = value
        return False

    # 3. sorteia altura, ajusta nível global, religa ponteiros
    lvl = self.random_level()
    if lvl > self.level:
        for i in range(self.level + 1, lvl + 1):
            update[i] = self.header
        self.level = lvl

    new_node = Node(key, value, lvl)
    for i in range(lvl + 1):
        new_node.forward[i] = update[i].forward[i]
        update[i].forward[i] = new_node

    self.size += 1
    return True
```

A função `search` segue a mesma lógica (passos 1 e 2), e `delete` espelha a
inserção mas religa os ponteiros para "pular" o nó removido em vez de
inseri-lo.

### `search_trace`

Versão da busca que devolve a lista de passos realizados (avançar, descer,
encontrou, errou). É o que alimenta a animação no frontend — cada passo
vira um frame da SVG, mostrando visualmente o caminho que a Skip List
percorreu para chegar à chave.

---

## 6. O que mostrar na apresentação

### Demo sugerida

1. **Subir o servidor** com o dataset carregado (`./run.sh`).
2. **`/api/stats`** — mostrar tamanho, nível atual, distribuição de alturas.
   Comentar como a distribuição de alturas segue a geométrica esperada
   (~50% no nível 0, ~25% no 1, etc.).
3. **Buscar um puzzle** existente e um inexistente. Exibir o número de
   comparações em cada caso. Comparar com `log₂(n)`.
4. **Animação da busca** (`/api/search/trace`) — mostrar o caminho descendo
   pelos níveis. É a melhor prova visual de por que a estrutura é O(log n).
5. **Inserir** um puzzle novo e mostrar o tamanho subindo.
6. **Benchmark** (`/api/benchmark`) — comparar `dict`, `SkipList` e lista
   linear lado a lado. Pontos para destacar:
   - `dict` ganha em busca pura (O(1)).
   - Skip List é dramaticamente mais rápida que a lista linear.
   - Skip List preserva ordem; `dict` não.

### Perguntas que o professor pode fazer

- **"Por que não usar uma árvore AVL?"** Skip List atinge o mesmo O(log n)
  esperado com código muito mais simples e sem rebalanceamento. Trade-off:
  garantias probabilísticas em vez de determinísticas.
- **"E se a sorte for ruim e todos os nós saírem com altura 0?"** Possível
  em teoria, probabilidade desprezível para n grande. A Skip List degrada
  graciosamente para uma lista comum no pior caso, sem corromper.
- **"Por que `p = 0.5`?"** Minimiza o número esperado de comparações por
  busca. Valores menores (ex.: `p = 0.25`) economizam memória mas aumentam
  comparações. Pugh discute esse trade-off no paper original.
- **"Por que strings em vez de int?"** Cabe na resposta da seção 4.1 —
  81 dígitos não cabem em primitivo, e strings de tamanho fixo permitem
  comparação lexicográfica equivalente à numérica.
- **"Como o custo de construção é O(n log n)?"** Cabe na resposta 4.2 —
  n inserções × O(log n) por inserção, com leitura incremental do CSV
  para manter a memória estável.

---

## 7. Referências rápidas

- Pugh, William. *"Skip Lists: A Probabilistic Alternative to Balanced
  Trees."* Communications of the ACM, 33(6), 1990.
- Dataset: Kaggle — *1 million Sudoku games* (formato `quiz,solution`).
- Código-fonte: este repositório (`skiplist.py` é o coração).
