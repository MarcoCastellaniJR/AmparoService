// app/api/ordens-servico/route.ts
import { NextResponse, NextRequest} from 'next/server';
export const dynamic = 'force-dynamic';
import mysql from 'mysql2/promise'; 

// Configurações do seu banco de dados
const dbConfig = {
    host: "localhost",
    user: "root",
    password: "castellani",
    database: "fabrica",
    charset: 'utf8mb4'
};

// GET: Lista todas as OSs ativas (para o dropdown no frontend)
export async function GET(request: NextRequest) {
    let connection: mysql.Connection | null = null;
    try {
        const { searchParams } = new URL(request.url);
        const somenteAtivas = searchParams.get('ativas') !== 'false'; // Por padrão, busca apenas ativas

        connection = await mysql.createConnection(dbConfig);
        
        let QUERY_SQL = "SELECT id, codigo AS codigo_os, descricao, status, DATE_FORMAT(data_inicio, '%Y-%m-%d') as data_inicio, DATE_FORMAT(data_fim, '%Y-%m-%d') as data_fim FROM os";
        if (somenteAtivas) {
            QUERY_SQL += " WHERE status = 'ativa'";
        }
        QUERY_SQL += " ORDER BY id DESC";
        
        const [rows] = await connection.query(QUERY_SQL);
        return NextResponse.json(rows);
    } catch (error) {
        console.error("❌ Erro na API ao buscar ordens de serviço:", error);
        return NextResponse.json({ message: 'Erro interno do servidor' }, { status: 500 });
    } finally {
        try {
            if (connection) await connection.end();
        } catch (e) {
            console.error('Erro ao encerrar conexão:', e);
        }
    }
}

// POST: Cria uma nova OS (para o botão "Adicionar OS" no frontend)
export async function POST(request: NextRequest) {
    let connection: mysql.Connection | null = null;
    try {
        const body = await request.json();
        const { codigoOs, descricao } = body;

        // Validação: ambos os campos são obrigatórios
        if (!codigoOs || !codigoOs.trim()) {
            return NextResponse.json({ message: 'O código da OS é obrigatório.' }, { status: 400 });
        }

        if (!descricao || !descricao.trim()) {
            return NextResponse.json({ message: 'A descrição da OS é obrigatória.' }, { status: 400 });
        }

        connection = await mysql.createConnection(dbConfig);
        
        // Insere OS com status 'ativa' por padrão
        const [result] = await connection.query(
            'INSERT INTO os (codigo, descricao, status) VALUES (?, ?, ?)', 
            [codigoOs, descricao, 'ativa']
        );
        const insertId = (result as any)?.insertId;

        return NextResponse.json({ id: insertId, message: 'OS criada com sucesso!' }, { status: 201 });

    } catch (error: any) {
        console.error("❌ Erro no POST /api/ordens-servico:", error);
        
        // Verifica se é erro de código duplicado
        if (error?.code === 'ER_DUP_ENTRY') {
            return NextResponse.json({ message: 'Já existe uma OS com este código.' }, { status: 409 });
        }
        
        return NextResponse.json({ message: 'Erro interno do servidor' }, { status: 500 });
    } finally {
        try {
            if (connection) await connection.end();
        } catch (e) {
            console.error('Erro ao encerrar conexão:', e);
        }
    }
}
