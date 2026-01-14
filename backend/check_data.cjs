const mysql = require('mysql2/promise');

async function checkData() {
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'castellani',
    database: 'fabrica',
    charset: 'utf8mb4'
  });

  console.log('=== FUNCIONARIOS ===');
  const [funcs] = await conn.query('SELECT * FROM funcionarios');
  console.table(funcs);

  console.log('=== OS ===');
  const [oss] = await conn.query('SELECT * FROM os');
  console.table(oss);

  console.log('=== PECAS ===');
  const [pecas] = await conn.query('SELECT * FROM peca');
  console.table(pecas);

  console.log('=== PEDIDO_COMPRA ===');
  const [pedidos] = await conn.query('SELECT * FROM pedido_compra');
  console.table(pedidos);

  console.log('=== PEDIDO_ITEM ===');
  const [itens] = await conn.query('SELECT * FROM pedido_item');
  console.table(itens);

  console.log('=== PROCESSO ===');
  const [procs] = await conn.query('SELECT * FROM processo');
  console.table(procs);

  await conn.end();
}

checkData().catch(console.error);