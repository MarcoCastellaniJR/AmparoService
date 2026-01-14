import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';

export const dynamic = 'force-dynamic';

const BASE_DIR = path.join(process.cwd(), '..', '..', 'backend', 'CHAT_IMG');
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'castellani',
  database: 'fabrica',
};

export async function POST(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const osIdStr = formData.get('osId') as string | null;
    const autor = (formData.get('autor') as string) || 'anonimo';
    const osId = osIdStr ? Number(osIdStr) : null;
    if (!file || !osId) return NextResponse.json({ message: 'Arquivo/OS inválidos' }, { status: 400 });

    // Buscar código da OS
    conn = await mysql.createConnection(dbConfig);
    const [rows] = await conn.execute('SELECT codigo FROM os WHERE id = ?', [osId]);
    const osArray = rows as Array<{codigo:string}>;
    const codigoOs = osArray[0]?.codigo || String(osId);

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const osDir = path.join(BASE_DIR, codigoOs);
    fs.mkdirSync(osDir, { recursive: true });
    const ext = path.extname(file.name);
    const now = new Date();
    const dataStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
    const autorSafe = autor.replace(/[^a-zA-Z0-9]/g,'_');
    const fileName = `${dataStr}_${autorSafe}${ext}`;
    const fullPath = path.join(osDir, fileName);
    fs.writeFileSync(fullPath, buffer);

    // Caminho relativo para uso no front via API
    const relative = `/api/chat-img/${codigoOs}/${fileName}`;
    return NextResponse.json({ path: relative }, { status: 200 });
  } catch (e:any) {
    console.error('Erro upload:', e);
    return NextResponse.json({ message: e.message || 'Falha upload', stack: e.stack }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}
