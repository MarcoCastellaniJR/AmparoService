import mysql from "mysql2/promise";

const dbConfig = {
    host: "localhost",
    user: "root",
    password: "castellani",
    database: "fabrica"
};

async function extrairEstrutura() {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        console.log("✅ Conectado ao banco 'fabrica'\n");

        // Lista todas as tabelas
        const [tables] = await connection.query("SHOW TABLES");
        console.log("=".repeat(80));
        console.log("TABELAS NO BANCO:");
        console.log("=".repeat(80));
        console.log(tables);
        console.log("\n");

        // Para cada tabela, mostra a estrutura
        for (const tableObj of tables) {
            const tableName = Object.values(tableObj)[0];
            
            console.log("=".repeat(80));
            console.log(`ESTRUTURA DA TABELA: ${tableName}`);
            console.log("=".repeat(80));
            
            const [columns] = await connection.query(`DESCRIBE ${tableName}`);
            console.table(columns);
            
            console.log("\n--- COMANDO CREATE TABLE ---");
            const [createTable] = await connection.query(`SHOW CREATE TABLE ${tableName}`);
            console.log(createTable[0]['Create Table']);
            console.log("\n");
        }

    } catch (error) {
        console.error("❌ Erro:", error);
    } finally {
        if (connection) await connection.end();
    }
}

extrairEstrutura();
