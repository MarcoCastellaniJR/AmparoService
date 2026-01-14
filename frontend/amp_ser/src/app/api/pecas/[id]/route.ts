// app/api/pecas/[id]/route.ts
import { NextResponse, NextRequest } from 'next/server';
import mysql from 'mysql2/promise';

const dbConfig = { host: "localhost", user: "root", password: "castellani", database: "fabrica" };

// DELETE: Remove uma peça específica por ID
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const resolvedParams = await params;
    const pecaId = resolvedParams.id;

    if (!pecaId) {
        return NextResponse.json({ message: 'ID da peça é obrigatório.' }, { status: 400 });
    }

    let connection: mysql.Connection | null = null;
    try {
        const pecaIdNum = Number(pecaId);
        if (Number.isNaN(pecaIdNum)) {
            return NextResponse.json({ message: 'ID da peça inválido.' }, { status: 400 });
        }

        connection = await mysql.createConnection(dbConfig);
        // Se houver dependências (ex.: processos), pode ser necessário apagar primeiro ou usar ON DELETE CASCADE
        // Aqui, tentamos apagar diretamente; MySQL gerará erro se houver FK restritiva
        const DELETE_QUERY = `DELETE FROM peca WHERE id = ?`;
        const [result] = await connection.query(DELETE_QUERY, [pecaIdNum]);

        const affectedRows = (result as any)?.affectedRows ?? 0;
        if (affectedRows === 0) {
            return NextResponse.json({ message: 'Peça não encontrada.' }, { status: 404 });
        }

        return NextResponse.json({ message: 'Peça apagada com sucesso.' }, { status: 200 });
    } catch (error: any) {
        console.error(`Erro no DELETE /api/pecas/${pecaId}:`, {
            code: error?.code,
            errno: error?.errno,
            sqlState: error?.sqlState,
            sqlMessage: error?.sqlMessage,
            message: error?.message
        });
        return NextResponse.json({ message: 'Erro interno do servidor ao apagar peça.' }, { status: 500 });
    } finally {
        try {
            if (connection) await connection.end();
        } catch (e) {
            console.error('Erro ao encerrar conexão com o DB:', e);
        }
    }
}
