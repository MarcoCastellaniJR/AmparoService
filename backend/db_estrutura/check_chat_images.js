import mysql from 'mysql2/promise';

async function check() {
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'castellani',
    database: 'fabrica',
  });
  
  const [rows] = await conn.execute('SELECT id, os_id, autor, texto, imagem FROM chat_message ORDER BY id DESC LIMIT 5');
  console.log('Últimas mensagens:');
  console.log(rows);
  
  await conn.end();
}

check().catch(console.error);
