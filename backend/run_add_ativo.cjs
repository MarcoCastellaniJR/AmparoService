const mysql = require('mysql2/promise');
const fs = require('fs');

async function runMigration() {
  let connection;
  try {
    connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: 'castellani',
      database: 'fabrica',
      multipleStatements: true,
      charset: 'utf8mb4'
    });

    console.log('Conectado ao MySQL, executando migration...');

    const sql = fs.readFileSync('./db_estrutura/add_ativo.sql', 'utf8');
    await connection.query(sql);

    console.log('Migration executada com sucesso!');
  } catch (error) {
    console.error('Erro ao executar migration:', error.message);
  } finally {
    if (connection) await connection.end();
  }
}

runMigration();