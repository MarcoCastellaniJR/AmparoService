import mysql from "mysql2/promise";

const dbConfig = {
    host: "localhost",
    user: "root",
    password: "castellani",
    database: "fabrica"
};

async function testarDados() {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        console.log("✅ Conectado ao banco 'fabrica'\n");

        // 1. Verificar OS ativas
        console.log("=".repeat(80));
        console.log("1. ORDENS DE SERVIÇO ATIVAS");
        console.log("=".repeat(80));
        const [oss] = await connection.query("SELECT id, codigo, descricao, status FROM os WHERE status = 'ativa'");
        console.table(oss);
        console.log(`Total: ${oss.length} OS ativas\n`);

        // 2. Verificar Peças ativas
        console.log("=".repeat(80));
        console.log("2. PEÇAS ATIVAS (com OS)");
        console.log("=".repeat(80));
        const [pecas] = await connection.query(`
            SELECT peca.id, peca.nome, peca.status, os.codigo as os_codigo 
            FROM peca 
            INNER JOIN os ON peca.os_id = os.id
            WHERE peca.status = 'ativa'
        `);
        console.table(pecas);
        console.log(`Total: ${pecas.length} peças ativas\n`);

        // 3. Verificar Processos com datas
        console.log("=".repeat(80));
        console.log("3. PROCESSOS COM DATAS PREENCHIDAS");
        console.log("=".repeat(80));
        const [processos] = await connection.query(`
            SELECT 
                processo.id,
                processo.nome_processo,
                processo.status,
                processo.data_inicio_real,
                processo.data_fim_real,
                processo.funcionario_id,
                peca.nome as peca_nome,
                os.codigo as os_codigo
            FROM processo
            INNER JOIN peca ON processo.peca_id = peca.id
            INNER JOIN os ON peca.os_id = os.id
            WHERE processo.data_inicio_real IS NOT NULL 
                AND processo.data_fim_real IS NOT NULL
        `);
        console.table(processos);
        console.log(`Total: ${processos.length} processos com datas\n`);

        // 4. Verificar Funcionários
        console.log("=".repeat(80));
        console.log("4. FUNCIONÁRIOS CADASTRADOS");
        console.log("=".repeat(80));
        const [funcionarios] = await connection.query("SELECT id, nome FROM funcionarios");
        console.table(funcionarios);
        console.log(`Total: ${funcionarios.length} funcionários\n`);

        // 5. Testar a query completa do calendário
        console.log("=".repeat(80));
        console.log("5. QUERY COMPLETA DO CALENDÁRIO (como vai aparecer no ERP)");
        console.log("=".repeat(80));
        const QUERY = `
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
            ORDER BY os.id, peca.id, processo.id
        `;
        
        const [alocacoes] = await connection.query(QUERY);
        console.table(alocacoes);
        console.log(`Total: ${alocacoes.length} alocações para o calendário\n`);

        if (alocacoes.length === 0) {
            console.log("⚠️  ATENÇÃO: Nenhuma alocação encontrada!");
            console.log("Para aparecer no calendário, você precisa:");
            console.log("1. Ter OS com status='ativa'");
            console.log("2. Ter Peças com status='ativa' vinculadas à OS");
            console.log("3. Ter Processos com data_inicio_real e data_fim_real preenchidos");
            console.log("\nVá em ADD_OS e adicione datas aos processos!\n");
        } else {
            console.log("✅ Dados OK! O calendário deve carregar estes registros.");
        }

    } catch (error) {
        console.error("❌ Erro:", error);
    } finally {
        if (connection) await connection.end();
    }
}

testarDados();
