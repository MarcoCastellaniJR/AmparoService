import { NextResponse } from 'next/server';
import mysql from 'mysql2/promise';

export const dynamic = 'force-dynamic';

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'castellani',
  database: 'fabrica',
};

async function ensureTables(conn: mysql.Connection) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS os_relatorio (
      id INT AUTO_INCREMENT PRIMARY KEY,
      os_id INT NOT NULL,
      tipo ENUM('entrada','interno','saida') NOT NULL,
      titulo VARCHAR(150) NULL,
      descricao TEXT NULL,
      arquivo_path VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_relatorio_os (os_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}

export async function GET(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const url = new URL(req.url);
    const osId = Number(url.searchParams.get('osId'));
    if (!osId) return NextResponse.json([], { status: 200 });
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    const [rows] = await conn.execute('SELECT id, os_id, tipo, titulo, descricao, arquivo_path, created_at FROM os_relatorio WHERE os_id = ? ORDER BY id ASC', [osId]);
    return NextResponse.json(rows, { status: 200 });
  } catch (e:any) {
    console.error('Erro listar relatórios:', e);
    return NextResponse.json({ message: e.message || 'Erro ao listar relatórios' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function POST(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const body = await req.json();
    const osId = Number(body?.osId);
    const tipo = String(body?.tipo);
    const titulo = body?.titulo || null;
    const descricao = body?.descricao || null;
    const arquivo_path = body?.arquivo_path || null;
    if (!osId || !['entrada','interno','saida'].includes(tipo)) {
      return NextResponse.json({ message: 'Dados inválidos' }, { status: 400 });
    }
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    await conn.execute('INSERT INTO os_relatorio (os_id, tipo, titulo, descricao, arquivo_path) VALUES (?,?,?,?,?)', [osId, tipo, titulo, descricao, arquivo_path]);
    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (e:any) {
    console.error('Erro salvar relatório:', e);
    return NextResponse.json({ message: e.message || 'Erro ao salvar relatório' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}
