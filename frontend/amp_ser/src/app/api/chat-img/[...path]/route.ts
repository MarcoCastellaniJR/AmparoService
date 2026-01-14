import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const CHAT_IMG_DIR = path.join(process.cwd(), '..', '..', 'backend', 'CHAT_IMG');

export async function GET(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathSegments } = await params;
    console.log('GET chat-img, pathSegments:', pathSegments);
    const filePath = path.join(CHAT_IMG_DIR, ...pathSegments);
    console.log('Tentando ler arquivo:', filePath);
    
    // Verificar se arquivo existe
    if (!fs.existsSync(filePath)) {
      console.log('Arquivo não existe:', filePath);
      return NextResponse.json({ message: 'Imagem não encontrada', path: filePath }, { status: 404 });
    }
    console.log('Arquivo encontrado, enviando...');

    // Ler arquivo
    const fileBuffer = fs.readFileSync(filePath);
    
    // Determinar Content-Type baseado na extensão
    const ext = path.extname(filePath).toLowerCase();
    const contentTypeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
    };
    const contentType = contentTypeMap[ext] || 'application/octet-stream';

    // Retornar imagem
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000',
      },
    });
  } catch (err: unknown) {
    console.error('Erro servir imagem:', err);
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Erro ao carregar imagem' },
      { status: 500 }
    );
  }
}
