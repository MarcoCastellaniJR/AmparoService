const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

(async function(){
  try{
    const sqlPath = path.resolve(__dirname, 'db_estrutura', 'add_pedido_compra_new.sql');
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
    console.log('Conectado ao MySQL, executando migration...');
    const results = await conn.query(sql);
    console.log('Migration executada com sucesso.');
    await conn.end();
  } catch (e){
    console.error('Erro ao executar migration:', e.message || e);
    process.exit(1);
  }
})();
