# Estrutura do Banco de Dados - Sistema de Calendário ERP

## 📋 Resumo da Conexão

**Banco:** fabrica  
**Host:** localhost  
**User:** root  
**Password:** castellani  

---

## 🗂️ Tabelas Utilizadas no Calendário

### 1. **os** (Ordem de Serviço)
```sql
CREATE TABLE os (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(50) NOT NULL,
  descricao TEXT,
  data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status ENUM('ativa','inativa') DEFAULT 'ativa'
);
```

**Dados atuais:** 8 OS ativas
- OS-1001: Manutenção do conjunto principal
- OS-1002: Fabricação de peças sobressalentes
- OS-1003: Montagem de novo equipamento
- OS-1004: Reparo de falhas críticas
- E outras...

---

### 2. **peca**
```sql
CREATE TABLE peca (
  id INT AUTO_INCREMENT PRIMARY KEY,
  os_id INT NOT NULL,
  nome VARCHAR(150) NOT NULL,
  status ENUM('ativa','inativa') DEFAULT 'ativa',
  peca_pai_id INT DEFAULT NULL,
  data_inicio_planejado DATETIME,
  data_fim_planejado DATETIME,
  data_inicio_real DATETIME,
  data_fim_real DATETIME,
  FOREIGN KEY (os_id) REFERENCES os(id) ON DELETE CASCADE
);
```

**Dados atuais:** 9 peças ativas
- Gauahah, tre, dsadas, 1232das (OS-567)
- ASD, fffs, dsdsaaa (OS-1003)
- Bucha 1, Separador (OS-9090)

---

### 3. **processo** ⭐ (Tabela principal do calendário)
```sql
CREATE TABLE processo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  peca_id INT NOT NULL,
  nome_processo VARCHAR(100) NOT NULL,
  status ENUM('planejado','em_progresso','concluido') DEFAULT 'planejado',
  data_inicio_real DATETIME,
  data_fim_real DATETIME,
  funcionario_id INT,
  FOREIGN KEY (peca_id) REFERENCES peca(id) ON DELETE CASCADE,
  FOREIGN KEY (funcionario_id) REFERENCES funcionarios(id) ON DELETE SET NULL
);
```

**Dados atuais:** 6 processos com datas preenchidas
- Processo 8: Torno CNC (26/11 18:12 - 26/11 20:03) - Luan
- Processo 9: Centro de Usinagem (25/11 15:12 - 26/11 15:12) - Danilo
- Processo 10: Fresadora (25/11 15:12 - 27/11 15:02) - Andre
- Processo 12: Centro de Usinagem (25/11 18:12 - 26/11 23:09) - Andre
- Processo 14: Montagem (27/11 15:12 - 28/11 17:14) - Luan
- Processo 15: Pintura (28/11 15:12 - 28/11 17:14) - Marcos

---

### 4. **funcionarios**
```sql
CREATE TABLE funcionarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL
);
```

**Dados atuais:** 9 funcionários
- 1: Danilo
- 2: Vinicius
- 3: Andre
- 4: Leandro
- 5: Rodrigo
- 6: Marcos
- 7: Luan
- 8: Mateus
- 9: Murilo

---

## 🔄 Fluxo de Dados no Calendário ERP

### 1. **Rota API:** `/api/erp/alocacoes`
**Arquivo:** `frontend/amp_ser/src/app/api/erp/alocacoes/route.ts`

**Query SQL:**
```sql
SELECT 
    os.id as os_id,
    os.codigo as os_codigo,
    os.descricao as os_descricao,
    peca.id as peca_id,
    peca.nome as peca_nome,
    processo.id as processo_id,
    processo.nome_processo,
    processo.data_inicio_real,
    processo.data_fim_real,
    processo.status as processo_status,
    funcionario.id as funcionario_id,
    funcionario.nome as funcionario_nome
FROM os
INNER JOIN peca ON peca.os_id = os.id
INNER JOIN processo ON processo.peca_id = peca.id
LEFT JOIN funcionarios funcionario ON funcionario.id = processo.funcionario_id
WHERE os.status = 'ativa'
    AND peca.status = 'ativa'
    AND processo.data_inicio_real IS NOT NULL
    AND (filtro de data opcional)
ORDER BY os.id, peca.id, processo.id
```

**Parâmetros:**
- `dataInicio`: formato `YYYY-MM-DD HH:MM:SS`
- `dataFim`: formato `YYYY-MM-DD HH:MM:SS`

**Retorno:** Array de objetos com todas as colunas acima

---

### 2. **Frontend:** `/app/ERP/page.tsx`

**Função `fetchAlocacoes()`:**
```typescript
const fetchAlocacoes = async () => {
    // 1. Gera lista de dias baseado no filtro selecionado
    const diasList = gerarDias();
    
    // 2. Formata datas para MySQL
    const dataInicio = new Date(diasList[0].data);
    const dataFim = new Date(diasList[diasList.length - 1].data);
    
    // 3. Chama API
    const response = await fetch(
        `/api/erp/alocacoes?dataInicio=${formatoMySQL(dataInicio)}&dataFim=${formatoMySQL(dataFim)}`
    );
    
    // 4. Salva em dois estados:
    setAlocacoes(data);  // Array flat com todas as alocações
    setOrdens(ordensArray);  // Estrutura hierárquica OS > Peças > Processos
};
```

---

### 3. **Renderização:**

```typescript
{ordens.map(ordem => 
    ordem.pecas.map(peca =>
        peca.processos.map(processo => {
            // Busca dados de alocação (datas, funcionário)
            const alocacao = alocacoes.find(a => a.processo_id === processo.id);
            
            // Para cada dia do calendário
            dias.map(dia => {
                // Verifica se o processo está ativo neste dia
                if (dia >= alocacao.data_inicio_real && dia <= alocacao.data_fim_real) {
                    // Renderiza card de alocação
                    <div className="alocacao-card">
                        <div>{alocacao.funcionario_nome}</div>
                        <div>{inicio} - {fim}</div>
                    </div>
                }
            })
        })
    )
)}
```

---

## ✅ Como Verificar se Está Funcionando

### 1. **Testar estrutura do banco:**
```bash
cd C:\Users\Castellani\Desktop\AmpSer\backend
node db_estrutura/testar_dados_calendario.js
```

**Resultado esperado:**
- 8 OS ativas
- 9 peças ativas
- 6 processos com datas
- 9 funcionários
- 6 alocações para o calendário

---

### 2. **Testar API diretamente:**

Abra o navegador:
```
http://localhost:3000/api/erp/alocacoes
```

**Resultado esperado:** JSON com 6 registros contendo:
- os_id, os_codigo, os_descricao
- peca_id, peca_nome
- processo_id, nome_processo
- data_inicio_real, data_fim_real
- funcionario_id, funcionario_nome

---

### 3. **Ver logs no console do navegador:**

Acesse: `http://localhost:3000/ERP`

Abra o Console (F12) e procure:
```
📊 Dados recebidos da API: 6 registros
📋 Primeira alocação: {os_id: 3, os_codigo: "OS-1003", ...}
🎯 Ordens organizadas: 2 OSs
```

---

## 🐛 Troubleshooting

### ❌ **Problema:** "Nenhuma OS ativa encontrada"
**Solução:** Verifique se há processos com `data_inicio_real` e `data_fim_real` preenchidos.
```sql
SELECT * FROM processo WHERE data_inicio_real IS NULL;
```
Vá em ADD_OS e preencha as datas dos processos.

---

### ❌ **Problema:** "Cannot read property 'data_inicio_real' of undefined"
**Solução:** O processo não foi encontrado no array `alocacoes`.
- Verifique se os IDs dos processos batem entre `ordens` e `alocacoes`
- Adicione `console.log(alocacoes)` antes do map para ver os dados

---

### ❌ **Problema:** Calendário não carrega (tela branca)
**Solução:** 
1. Abra console (F12) e veja erros
2. Verifique se `npm run dev` está rodando sem erros
3. Teste a rota da API diretamente no navegador

---

## 📝 Próximas Melhorias

- [ ] Adicionar filtro por funcionário
- [ ] Implementar drag & drop para realocar processos
- [ ] Detectar conflitos (mesmo funcionário em 2 processos simultâneos)
- [ ] Adicionar cores por status (planejado, em_progresso, concluido)
- [ ] Permitir edição de datas direto no calendário
- [ ] Exibir múltiplas alocações na mesma célula (quando sobrepõem)

---

## 🔧 Scripts Úteis

**Extrair estrutura completa:**
```bash
node backend/db_estrutura/extrair_estrutura.js
```

**Testar dados do calendário:**
```bash
node backend/db_estrutura/testar_dados_calendario.js
```

**Rodar frontend:**
```bash
cd frontend/amp_ser
npm run dev
```

**Compilar SCSS:**
```bash
cd frontend/amp_ser/src/app/ERP
sass erp.scss erp.css
```
