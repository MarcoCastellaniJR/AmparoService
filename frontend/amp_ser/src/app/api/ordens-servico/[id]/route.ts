import { NextRequest, NextResponse } from 'next/server';
import mysql from 'mysql2/promise';

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'castellani',
  database: 'fabrica',
};

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const connection = await mysql.createConnection(dbConfig);

  try {
    const body = await req.json();
    const { data_inicio, data_fim } = body;

    await connection.execute(
      'UPDATE os SET data_inicio = ?, data_fim = ? WHERE id = ?',
      [data_inicio, data_fim, id]
    );

    await connection.end();
    return NextResponse.json({ success: true, message: 'Datas atualizadas com sucesso!' });
  } catch (error) {
    console.error('Erro ao atualizar datas da OS:', error);
    await connection.end();
    return NextResponse.json(
      { error: 'Erro ao atualizar datas da OS' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const connection = await mysql.createConnection(dbConfig);

  try {
    // Delete processos first (foreign key constraint)
    await connection.execute(
      'DELETE p FROM processo p INNER JOIN peca pc ON p.peca_id = pc.id WHERE pc.os_id = ?',
      [id]
    );

    // Delete pecas
    await connection.execute('DELETE FROM peca WHERE os_id = ?', [id]);

    // Delete OS
    await connection.execute('DELETE FROM os WHERE id = ?', [id]);

    await connection.end();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Erro ao apagar OS:', error);
    await connection.end();
    return NextResponse.json(
      { error: 'Erro ao apagar OS' },
      { status: 500 }
    );
  }
}
