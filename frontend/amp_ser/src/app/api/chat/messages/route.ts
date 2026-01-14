import { NextResponse } from 'next/server';
import mysql from 'mysql2/promise';
import path from 'path';

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'castellani',
  database: 'fabrica',
};

async function ensureTables(conn: mysql.Connection) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS chat_message (
      id INT AUTO_INCREMENT PRIMARY KEY,
      os_id INT NOT NULL,
      autor VARCHAR(100) NOT NULL,
      texto TEXT NULL,
      imagem VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_chat_os (os_id)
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
    const [rows] = await conn.execute('SELECT id, os_id, autor, texto, imagem, created_at FROM chat_message WHERE os_id = ? ORDER BY id ASC', [osId]);
    return NextResponse.json(rows, { status: 200 });
  } catch (e:any) {
    return NextResponse.json({ message: e.message || 'Erro ao listar mensagens' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function POST(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const body = await req.json();
    const osId = Number(body?.osId);
    const autor = String(body?.autor || '').slice(0, 100);
    const texto = body?.texto || null;
    const imagem = body?.imagem || null; // caminho relativo
    if (!osId || !autor || (!texto && !imagem)) {
      return NextResponse.json({ message: 'Dados inválidos' }, { status: 400 });
    }
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    await conn.execute('INSERT INTO chat_message (os_id, autor, texto, imagem) VALUES (?,?,?,?)', [osId, autor, texto, imagem]);
    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (e:any) {
    console.error('Erro salvar mensagem:', e);
    return NextResponse.json({ message: e.message || 'Erro ao salvar mensagem', stack: e.stack }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}
