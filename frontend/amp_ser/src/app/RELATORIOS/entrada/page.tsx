"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import "./entrada_design.scss";
import * as XLSX from 'xlsx';

export default function RelatorioEntrada() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [feedback, setFeedback] = useState<string>("");
  const [salvando, setSalvando] = useState(false);
  const [viaChat, setViaChat] = useState(false);
  const [osIdFromChat, setOsIdFromChat] = useState<number | null>(null);

  // Dados do relatório
  const [numeroOs, setNumeroOs] = useState('');
  const [dataEntrada, setDataEntrada] = useState('');
  const [empresaNome, setEmpresaNome] = useState('');
  const [empresas, setEmpresas] = useState<{id:number; nome:string}[]>([]);
  const [empresaSugestoes, setEmpresaSugestoes] = useState<{id:number; nome:string}[]>([]);
  const [empresaId, setEmpresaId] = useState<number | null>(null);
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [equipamento, setEquipamento] = useState('');
  const [fabricante, setFabricante] = useState('');
  const [modelo, setModelo] = useState('');
  const [numeroSerie, setNumeroSerie] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [imagensFiles, setImagensFiles] = useState<File[]>([]);

  // Lista de relatórios
  const [relatorios, setRelatorios] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Autocomplete de empresas
  const handleEmpresaChange = (value: string) => {
    setEmpresaNome(value);
    setEmpresaId(null);
    const termo = value.toLowerCase();
    if (!termo) { setEmpresaSugestoes([]); return; }
    const sugestoes = empresas.filter(e => e.nome.toLowerCase().includes(termo)).slice(0, 6);
    setEmpresaSugestoes(sugestoes);
  };

  const handleEmpresaSelect = (emp: {id:number; nome:string}) => {
    setEmpresaNome(emp.nome);
    setEmpresaId(emp.id);
    setEmpresaSugestoes([]);
  };

  // Prefill via osId (quando vindo do Chat) e carregar empresas
  React.useEffect(() => {
    const osIdParam = searchParams.get('osId');
    if (osIdParam) {
      setViaChat(true);
      setOsIdFromChat(Number(osIdParam));
    }
    (async () => {
      try {
        const res = await fetch(`/api/empresas?ts=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          setEmpresas(Array.isArray(data) ? data : []);
        }
      } catch {}
    })();
    // Carregar relatórios
    (async () => {
      try {
        const res = await fetch(`/api/relatorios/entrada?ts=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          setRelatorios(Array.isArray(data) ? data : []);
        }
      } catch {}
    })();
  }, [searchParams]);

  // Salvar relatório
  const handleSalvar = async () => {
    setFeedback("");
    // 0) Validar mínimos
    if (!numeroOs?.trim() || !dataEntrada?.trim() || !empresaNome?.trim()) {
      setFeedback('Preencha número da OS, data de entrada e nome da empresa');
      return;
    }

    // 1) Garantir empresa
    let finalEmpresaId = empresaId;
    if (!finalEmpresaId) {
      const confirma = confirm(`A empresa "${empresaNome}" não está cadastrada. Deseja cadastrá-la agora?`);
      if (!confirma) return;
      try {
        const empRes = await fetch('/api/empresas', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome: empresaNome, telefone: clienteTelefone || null })
        });
        if (!empRes.ok) {
          const emsg = await empRes.json().catch(()=>({message:'Erro ao cadastrar empresa'}));
          throw new Error(emsg?.message || 'Erro ao cadastrar empresa');
        }
        const empData = await empRes.json();
        finalEmpresaId = empData.id;
      } catch (err:any) {
        setFeedback('Erro ao cadastrar empresa: ' + (err?.message || 'Falha'));
        return;
      }
    }

    setSalvando(true);
    try {
      // 2) Descobrir/criar OS
      const autorNome = typeof window !== 'undefined' ? (localStorage.getItem('chatNome') || 'Sistema') : 'Sistema';
      const codigoCompleto = `OS-${numeroOs}`;
      let osId: number | null = osIdFromChat;
      if (!osId) {
        const osRes = await fetch('/api/ordens-servico', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ codigoOs: codigoCompleto, descricao: `${equipamento || 'Equipamento'} - ${empresaNome}` })
        });
        if (!osRes.ok) {
          const omsg = await osRes.json().catch(()=>({message:'Erro ao criar OS'}));
          throw new Error(omsg?.message || 'Erro ao criar OS');
        }
        const osData = await osRes.json();
        osId = (osData?.id as number) || null;
        if (!osId) {
          const listaRes = await fetch(`/api/ordens-servico?ativas=false&ts=${Date.now()}`);
          if (listaRes.ok) {
            const lista = await listaRes.json();
            const encontrada = (lista || []).find((o:any)=> o.codigo_os === codigoCompleto);
            if (encontrada) osId = encontrada.id;
          }
        }
        if (!osId) throw new Error('Não foi possível localizar a OS recém criada');
      }

      // 3) Upload de imagens
      const imagensPaths: string[] = [];
      for (const file of imagensFiles) {
        try {
          const form = new FormData();
          form.append('file', file);
          form.append('osId', String(osId));
          form.append('autor', autorNome);
          const upRes = await fetch('/api/chat/upload', { method: 'POST', body: form });
          if (upRes.ok) {
            const upData = await upRes.json();
            if (upData?.path) imagensPaths.push(upData.path);
          }
        } catch {}
      }

      // 4) Salvar relatório
      const method = editingId ? 'PUT' : 'POST';
      const url = editingId ? `/api/relatorios/entrada?id=${editingId}` : '/api/relatorios/entrada';
      const relRes = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          osId, dataEntrada,
          empresaId: finalEmpresaId, empresaNome,
          clienteTelefone, equipamento, fabricante, modelo, numeroSerie,
          observacoes, imagens: imagensPaths.join(',')
        })
      });
      if (!relRes.ok) {
        const rmsg = await relRes.json().catch(()=>({message:'Erro ao salvar relatório'}));
        throw new Error(rmsg?.message || 'Erro ao salvar relatório');
      }

      // 5) Mini-relatório no chat (await para garantir visibilidade)
      const resumo = `Entrada: ${codigoCompleto} | Empresa: ${empresaNome} | Eqpto: ${equipamento || '-'} | Fab: ${fabricante || '-'} | Modelo: ${modelo || '-'} | Série: ${numeroSerie || '-'} | Data: ${dataEntrada} | Imagens: ${imagensPaths.length}`;
      const msgRes = await fetch('/api/chat/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ osId, autor: autorNome, texto: resumo, imagem: null })
      });
      if (!msgRes.ok) {
        // Não bloquear em caso de erro, apenas registrar
        console.warn('Falha ao postar resumo no chat');
      }

      // 6) Postar cada imagem como mensagem
      if (imagensPaths.length) {
        await Promise.all(imagensPaths.map((p)=>
          fetch('/api/chat/messages', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ osId, autor: autorNome, texto: null, imagem: p })
          })
        ));
      }

      // 7) Redirecionar para chat
      setFeedback('Relatório salvo! Abrindo o chat...');
      router.push(`/CHAT?osId=${osId}`);

      // Limpar formulário
      setNumeroOs(''); setDataEntrada(''); setEmpresaNome(''); setEmpresaId(null);
      setClienteTelefone(''); setEquipamento(''); setFabricante('');
      setModelo(''); setNumeroSerie(''); setObservacoes(''); setImagensFiles([]);
      setEditingId(null);
      // Recarregar lista
      const res = await fetch(`/api/relatorios/entrada?ts=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        setRelatorios(Array.isArray(data) ? data : []);
      }
    } catch (e:any) {
      console.error(e);
      setFeedback('Erro ao salvar: ' + (e?.message || 'Falha desconhecida'));
    } finally {
      setSalvando(false);
    }
  };
  

  // Editar relatório
  const handleEditar = (rel: any) => {
    setNumeroOs(rel.os_id ? `OS-${rel.os_id}`.replace('OS-', '') : '');
    setDataEntrada(rel.data_entrada || '');
    setEmpresaNome(rel.empresa_nome || '');
    setEmpresaId(rel.empresa_id || null);
    setClienteTelefone(rel.cliente_telefone || '');
    setEquipamento(rel.equipamento || '');
    setFabricante(rel.fabricante || '');
    setModelo(rel.modelo || '');
    setNumeroSerie(rel.numero_serie || '');
    setObservacoes(rel.observacoes || '');
    setImagensFiles([]);
    setEditingId(rel.id);
    setFeedback('');
  };

  // Deletar relatório
  const handleDeletar = async (id: number) => {
    if (!confirm('Tem certeza que deseja deletar este relatório?')) return;
    try {
      const res = await fetch(`/api/relatorios/entrada?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setRelatorios(relatorios.filter(r => r.id !== id));
        setFeedback('Relatório deletado com sucesso');
      } else {
        setFeedback('Erro ao deletar relatório');
      }
    } catch {
      setFeedback('Erro ao deletar relatório');
    }
  };

  // Importar Excel
  const handleImportExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      console.log('Dados do Excel:', jsonData);
      // Para simples, assumir headers na primeira linha
      const headers = jsonData[0] as string[];
      const rows = jsonData.slice(1) as any[][];
      // Assumir colunas: imagem, numero_os, data_entrada, empresa_nome, equipamento, fabricante, modelo, numero_serie, observacoes
      for (const row of rows) {
        if (row.length < 9) continue;
        const [imagem, numeroOs, dataEntrada, empresaNome, equipamento, fabricante, modelo, numeroSerie, observacoes] = row;
        // Para simples, apenas log
        console.log('Linha:', { imagem, numeroOs, dataEntrada, empresaNome, equipamento, fabricante, modelo, numeroSerie, observacoes });
        // Amanhã implementar inserção
      }
      setFeedback('Excel importado (dados no console)');
    } catch (e) {
      setFeedback('Erro ao importar Excel');
    }
  };

  return (
    <div className="entrada-page">
      <div className="entrada-header">
        <Link href="/CHAT" className="btn-voltar">← Voltar ao Chat</Link>
        <h1>Relatório de Entrada</h1>
        <div className="logo-placeholder" title="Logo da empresa (100x100px)" />
        <label className="btn-import">
          <input type="file" accept=".xlsx,.xls" onChange={handleImportExcel} style={{ display: 'none' }} />
          Importar Excel
        </label>
      </div>

      <div className="entrada-content">
        {feedback && (
          <div style={{marginBottom:12, color: feedback.startsWith('Erro') ? '#c0392b' : '#2c3e50'}}>{feedback}</div>
        )}
        <div className="secao">
          <h3 className="secao-titulo">Informações da OS</h3>
          <div className="form-row">
            <label className="form-field">
              <span>Número da OS * (apenas o número, ex: 1001)</span>
              <input type="text" value={numeroOs} onChange={e => setNumeroOs(e.target.value)} placeholder="1001" />
            </label>
            <label className="form-field">
              <span>Data de Entrada *</span>
              <input type="date" value={dataEntrada} onChange={e => setDataEntrada(e.target.value)} />
            </label>
          </div>
        </div>

        <div className="secao">
          <h3 className="secao-titulo">Dados do Cliente</h3>
          <div className="form-row">
            <label className="form-field" style={{position:'relative'}}>
              <span>Nome da Empresa *</span>
              <input type="text" value={empresaNome} onChange={e => handleEmpresaChange(e.target.value)} placeholder="Digite o nome da empresa" autoComplete="off" />
              {empresaSugestoes.length > 0 && (
                <div className="autocomplete-list">
                  {empresaSugestoes.map(emp => (
                    <div key={emp.id} className="autocomplete-item" onClick={() => handleEmpresaSelect(emp)}>
                      {emp.nome}
                    </div>
                  ))}
                </div>
              )}
            </label>
            <label className="form-field">
              <span>Telefone</span>
              <input type="text" value={clienteTelefone} onChange={e => setClienteTelefone(e.target.value)} placeholder="(00) 00000-0000" />
            </label>
          </div>
        </div>

        <div className="secao">
          <h3 className="secao-titulo">Dados do Equipamento</h3>
          <div className="form-row">
            <label className="form-field">
              <span>Tipo de Equipamento</span>
              <input type="text" value={equipamento} onChange={e => setEquipamento(e.target.value)} placeholder="Ex: Cilindro Hidráulico" />
            </label>
            <label className="form-field">
              <span>Fabricante</span>
              <input type="text" value={fabricante} onChange={e => setFabricante(e.target.value)} placeholder="Ex: Rexroth" />
            </label>
          </div>
          <div className="form-row">
            <label className="form-field">
              <span>Modelo</span>
              <input type="text" value={modelo} onChange={e => setModelo(e.target.value)} placeholder="Ex: HC-200" />
            </label>
            <label className="form-field">
              <span>Número de Série</span>
              <input type="text" value={numeroSerie} onChange={e => setNumeroSerie(e.target.value)} placeholder="Ex: 123456789" />
            </label>
          </div>
        </div>

        <div className="secao">
          <h3 className="secao-titulo">Observações e Anexos</h3>
          <label className="form-field">
            <span>Observações</span>
            <textarea
              value={observacoes}
              onChange={e => setObservacoes(e.target.value)}
              placeholder="Observações sobre o estado do equipamento, defeitos relatados, etc."
              rows={6}
            />
          </label>
          <label className="form-field" style={{marginTop:12}}>
            <span>Imagens</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={e => setImagensFiles(e.target.files ? Array.from(e.target.files) : [])}
            />
            {imagensFiles.length > 0 && (
              <div style={{ marginTop: 8, fontSize: 13, color: '#333' }}>
                {imagensFiles.length} imagem(ns) selecionada(s)
              </div>
            )}
          </label>
        </div>

        <div className="acoes">
          <button className="btn-salvar" onClick={handleSalvar} disabled={salvando}>
            {salvando ? 'Salvando...' : editingId ? 'Atualizar Relatório' : 'Salvar Relatório'}
          </button>
        </div>
      </div>

      {/* Lista de Relatórios */}
      <div className="relatorios-lista">
        <h2>Relatórios Existentes</h2>
        {relatorios.length === 0 ? (
          <p>Nenhum relatório encontrado.</p>
        ) : (
          relatorios.map((rel) => {
            const primeiraImagem = rel.imagens ? rel.imagens.split(',')[0] : null;
            return (
              <div key={rel.id} className="relatorio-item">
                <div className="relatorio-imagem">
                  {primeiraImagem ? (
                    <img src={`/api/chat-img/${primeiraImagem}`} alt="Imagem" width="50" height="50" />
                  ) : (
                    <div className="no-image">Sem imagem</div>
                  )}
                </div>
                <div className="relatorio-detalhes">
                  <p><strong>OS:</strong> OS-{rel.os_id}</p>
                  <p><strong>Data:</strong> {rel.data_entrada}</p>
                  <p><strong>Empresa:</strong> {rel.empresa_nome}</p>
                  <p><strong>Equipamento:</strong> {rel.equipamento || '-'}</p>
                  <p><strong>Fabricante:</strong> {rel.fabricante || '-'}</p>
                </div>
                <div className="relatorio-acoes">
                  <button onClick={() => handleEditar(rel)}>Editar</button>
                  <button onClick={() => handleDeletar(rel.id)}>Excluir</button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
