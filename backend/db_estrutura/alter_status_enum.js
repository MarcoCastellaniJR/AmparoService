import mysql from "mysql2/promise";

const dbConfig = { host: "localhost", user: "root", password: "castellani", database: "fabrica" };

async function run() {
  let conn;
  try {
    conn = await mysql.createConnection(dbConfig);
    console.log("Conectado. Alterando enum de processo.status...");
    // Adiciona 'atrasado' ao enum
    await conn.query("ALTER TABLE processo MODIFY status ENUM('planejado','em_progresso','concluido','atrasado') DEFAULT 'planejado'");
    console.log("Enum atualizado com sucesso.");
  } catch (e) {
    console.error("Erro ao alterar enum:", e);
  } finally {
    if (conn) await conn.end();
  }
}

run();
