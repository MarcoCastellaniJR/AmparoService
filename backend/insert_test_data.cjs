const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

(async function(){
  try{
    const sqlPath = path.resolve(__dirname, 'db_estrutura', 'insert_dados_teste.sql');
    if (!fs.existsSync(sqlPath)){
      console.error('Arquivo SQL não encontrado:', sqlPath);
      process.exit(1);
    }
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const conn = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: 'castellani',
      database: 'fabrica',
      multipleStatements: true,
      charset: 'utf8mb4'
    });
    console.log('Conectado ao MySQL, inserindo dados de teste...');
    const results = await conn.query(sql);
    console.log('Dados de teste inseridos com sucesso.');
    await conn.end();
  } catch (e){
    console.error('Erro ao inserir dados de teste:', e.message || e);
    process.exit(1);
  }
})();
