// app/api/funcionarios/route.ts
import { NextResponse, NextRequest } from 'next/server';
import mysql from 'mysql2/promise';

const dbConfig = { host: "localhost", user: "root", password: "castellani", database: "fabrica" };

// GET: Lista todos os funcionários
export async function GET(request: NextRequest) {
    let connection: mysql.Connection | null = null;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.query(
            'SELECT id, nome FROM funcionarios ORDER BY nome ASC'
        );
        return NextResponse.json(rows);
    } catch (error) {
        console.error("Erro no GET /api/funcionarios:", error);
        return NextResponse.json({ message: 'Erro interno do servidor' }, { status: 500 });
    } finally {
        try {
            if (connection) await connection.end();
        } catch (e) {
            console.error('Erro ao encerrar conexão:', e);
        }
    }
}
