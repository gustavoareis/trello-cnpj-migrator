# trello-cnpj-migrator

Migra valores de CNPJ armazenados em um campo personalizado do tipo `number` para um campo do tipo `text` nos cards do Trello. Ideal para quem precisa preservar zeros à esquerda e manter o CNPJ como texto.

**Visão geral**
- Busca seus boards no Trello (por padrão, apenas os abertos).
- Procura um campo personalizado com o nome definido em `FIELD_NAME` e tipo `number`.
- Cria (se necessário) um campo `text` com o mesmo nome.
- Copia o valor do CNPJ para o campo `text` em cards abertos.

**Como funciona**
1. Lista os boards do usuário.
2. Para cada board, lê os custom fields.
3. Se existir o campo `number`, garante a existência do campo `text`.
4. Lê os cards abertos e migra o valor para `text`.

**Requisitos**
- Node.js 18+

**Instalação**
```bash
npm install
```

**Configuração**
Crie um arquivo `.env` com as variáveis abaixo:

```env
TRELLO_KEY=suachave
TRELLO_TOKEN=seutoken
FIELD_NAME=CNPJ
DRY_RUN=false
ONLY_OPEN_BOARDS=true
```

**Variáveis de ambiente**
- `TRELLO_KEY` (obrigatória): sua chave da API do Trello.
- `TRELLO_TOKEN` (obrigatória): seu token da API do Trello.
- `FIELD_NAME` (opcional, padrão `CNPJ`): nome do campo personalizado.
- `DRY_RUN` (opcional, padrão `false`): se `true`, apenas simula a migração.
- `ONLY_OPEN_BOARDS` (opcional, padrão `true`): se `true`, processa apenas boards abertos.

**Execução**
```bash
node index.js
```

**Segurança e boas práticas**
- Execute primeiro com `DRY_RUN=true` para validar o comportamento.
- Garanta que sua conta tenha permissão para ler e editar custom fields.

**Limitações e observações**
- O campo `number` original não é removido.
- Por padrão, apenas cards abertos são processados.
- Se o board não permitir ler custom fields, ele é ignorado.

**Licença**
ISC
