// app/api/erp/ordens-completas/route.ts
import { NextResponse } from 'next/server';
import mysql from 'mysql2/promise';

const dbConfig = { host: "localhost", user: "root", password: "castellani", database: "fabrica" };

// GET: Busca TODAS as OS ativas com suas peças e processos (estrutura completa)
export async function GET() {
    let connection: mysql.Connection | null = null;
    try {
        connection = await mysql.createConnection(dbConfig);
        
        // Query que traz todas as OS ativas com suas peças e processos
        const QUERY = `
            SELECT 
                os.id as os_id,
                os.codigo as os_codigo,
                os.descricao as os_descricao,
                os.status as os_status,
                peca.id as peca_id,
                peca.nome as peca_nome,
                peca.status as peca_status,
                processo.id as processo_id,
                processo.nome_processo,
                processo.status as processo_status
            FROM os
            LEFT JOIN peca ON peca.os_id = os.id AND peca.status = 'ativa'
            LEFT JOIN processo ON processo.peca_id = peca.id
            WHERE os.status = 'ativa'
            ORDER BY os.id, peca.id, processo.id
        `;

        const [rows] = await connection.query(QUERY);
        return NextResponse.json(rows);

    } catch (error) {
        console.error("Erro no GET /api/erp/ordens-completas:", error);
        return NextResponse.json({ message: 'Erro interno do servidor' }, { status: 500 });
    } finally {
        try {
            if (connection) await connection.end();
        } catch (e) {
            console.error('Erro ao encerrar conexão:', e);
        }
    }
}
