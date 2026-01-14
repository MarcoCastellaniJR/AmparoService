"use client";
import React, { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';

const STATUS_OPTIONS = ['aguardando','cotado','pedido','entregue','nao tem'];

export default function PedidosCompraPage(){
  const search = useSearchParams();
  const router = useRouter();
  const osIdParam = search.get('osId');
  const [osId, setOsId] = useState<number | null>(osIdParam ? Number(osIdParam) : null);
  const [pedidos, setPedidos] = useState<any[]>([]);

  const loadPedidos = async () => {
    try {
      const q = osId ? `?osId=${osId}` : '';
      const r = await fetch(`/api/pedidos-compra${q}`);
      if (!r.ok) return;
      const data = await r.json();
      setPedidos(data || []);
    } catch(e){ console.error(e); }
  };

  useEffect(()=>{ loadPedidos(); }, [osId]);

  const handleImportExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
    alert('Selecione um pedido para importar os itens.');
  };

  return (
    <div style={{ padding: 20 }}>
      <h2>Pedidos de Compra{osId ? ' - OS ' + osId : ''}</h2>
      <div style={{ display: 'grid', gap: 8, maxWidth: 900 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => router.back()}>Voltar</button>
        </div>
        <div>
          {pedidos.length === 0 && <div>Nenhum pedido encontrado</div>}
          {pedidos.map((p: any) => (
            <PedidoCard key={p.id} pedido={p} onChange={loadPedidos} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PedidoCard({ pedido, onChange }: { pedido:any; onChange: ()=>void }){
  const [itens, setItens] = useState<any[]>([]);
  const [descricao, setDescricao] = useState('');
  const [nomeItem, setNomeItem] = useState('');
  const [medidaFinal, setMedidaFinal] = useState('');
  const [medidaSobremetal, setMedidaSobremetal] = useState('');
  const [materialItem, setMaterialItem] = useState('');
  const [observacaoItem, setObservacaoItem] = useState('');
  const [processoLink, setProcessoLink] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [status, setStatus] = useState('aguardando');
  const [dataPrevistaCompra, setDataPrevistaCompra] = useState('');
  const [dataCompraEfetivada, setDataCompraEfetivada] = useState('');
  const [dataPrevistaEntrega, setDataPrevistaEntrega] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);

  const loadItens = async () => {
    try{
      const r = await fetch(`/api/pedidos-compra/items?pedidoId=${pedido.id}`);
      if (!r.ok) return;
      const data = await r.json();
      setItens(data || []);
    }catch(e){ console.error(e); }
  };

  useEffect(()=>{ loadItens(); }, []);

  const criarItem = async () => {
    if (!descricao.trim()) return alert('Descrição é obrigatória');
    const payload = {
      pedidoId: pedido.id,
      nome: nomeItem || null,
      descricao,
      medida_final: medidaFinal || null,
      medida_sobremetal: medidaSobremetal || null,
      material: materialItem || null,
      observacao: observacaoItem || null,
      processo_link: processoLink || null,
      quantidade: Number(quantidade),
      status,
      data_prevista_compra: dataPrevistaCompra || null,
      data_compra_efetivada: dataCompraEfetivada || null,
      data_prevista_entrega: dataPrevistaEntrega || null
    };
    const method = editingId ? 'PUT' : 'POST';
    const url = editingId ? `/api/pedidos-compra/items?id=${editingId}` : '/api/pedidos-compra/items';
    const r = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    if (r.ok) { 
      setDescricao(''); 
      setNomeItem(''); 
      setMedidaFinal(''); 
      setMedidaSobremetal(''); 
      setMaterialItem(''); 
      setObservacaoItem(''); 
      setProcessoLink(''); 
      setQuantidade('1'); 
      setStatus('aguardando'); 
      setDataPrevistaCompra('');
      setDataCompraEfetivada('');
      setDataPrevistaEntrega('');
      setEditingId(null);
      loadItens(); 
    }
    else alert('Erro ao salvar item');
  };

  const atualizarItem = async (it:any) => {
    const r = await fetch(`/api/pedidos-compra/items?id=${it.id}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(it) });
    if (r.ok) loadItens();
  };

  const editarItem = (it: any) => {
    setNomeItem(it.nome || '');
    setDescricao(it.descricao || '');
    setMedidaFinal(it.medida_final || '');
    setMedidaSobremetal(it.medida_sobremetal || '');
    setMaterialItem(it.material || '');
    setObservacaoItem(it.observacao || '');
    setProcessoLink(it.processo_link || '');
    setQuantidade(String(it.quantidade || 1));
    setStatus(it.status || 'aguardando');
    const fmt = (d:any) => {
      if (!d) return '';
      // transformar formatos do DB para 'YYYY-MM-DD' para o input date
      const s = String(d).replace('T', ' ').trim();
      return s.slice(0,10);
    };
    setDataPrevistaCompra(fmt(it.data_prevista_compra));
    setDataCompraEfetivada(fmt(it.data_compra_efetivada));
    setDataPrevistaEntrega(fmt(it.data_prevista_entrega));
    setEditingId(it.id);
  };

  const cancelarEdicao = () => {
    setDescricao(''); 
    setNomeItem(''); 
    setMedidaFinal(''); 
    setMedidaSobremetal(''); 
    setMaterialItem(''); 
    setObservacaoItem(''); 
    setProcessoLink(''); 
    setQuantidade('1'); 
    setStatus('aguardando'); 
    setEditingId(null);
  };

  const handleImportExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
    // import desativado por enquanto
  };

  const excluirItem = async (id:number) => {
    if (!confirm('Excluir item? Ele será marcado como inativo.')) return;
    const r = await fetch(`/api/pedidos-compra/items?id=${id}`, { method:'DELETE' });
    if (r.ok) loadItens();
  };

  return (
    <div style={{border:'1px solid #ddd', padding:12, marginBottom:12}}>
      <div style={{display:'flex', justifyContent:'space-between'}}>
        <div>
          <strong>Pedido #{pedido.id}</strong>
        </div>
          {/* Importar Excel oculto até ativação via planilhas */}
      </div>

      <div style={{marginTop:8}}>
        <h4>Itens</h4>
          <div style={{display:'grid', gridTemplateColumns:'1fr 120px 140px', gap:8}}>
          <input placeholder="Nome (opcional)" value={nomeItem} onChange={e=>setNomeItem(e.target.value)} />
          <input placeholder="Quantidade" style={{width:120}} value={quantidade} onChange={e=>setQuantidade(e.target.value)} />
          <select value={status} onChange={e=>setStatus(e.target.value)}>
            {STATUS_OPTIONS.map(s=> <option key={s} value={s}>{s}</option>)}
          </select>
          <input placeholder="Descrição" value={descricao} onChange={e=>setDescricao(e.target.value)} style={{gridColumn:'1 / -1'}} />
          <input placeholder="Medida final" value={medidaFinal} onChange={e=>setMedidaFinal(e.target.value)} />
          <input placeholder="Medida sobremetal" value={medidaSobremetal} onChange={e=>setMedidaSobremetal(e.target.value)} />
          <input placeholder="Material" value={materialItem} onChange={e=>setMaterialItem(e.target.value)} />
          <input placeholder="Link processo (opcional)" value={processoLink} onChange={e=>setProcessoLink(e.target.value)} />
          <input placeholder="Observação" value={observacaoItem} onChange={e=>setObservacaoItem(e.target.value)} style={{gridColumn:'1 / -1'}} />
          <div style={{gridColumn:'1 / -1', display:'flex', gap:8, marginTop:8}}>
            <div style={{flex:1}}>
              <label style={{fontSize:12}}>Data prevista compra</label>
              <input type="date" value={dataPrevistaCompra} onChange={e=>setDataPrevistaCompra(e.target.value)} style={{width:'100%'}} />
            </div>
            <div style={{flex:1}}>
              <label style={{fontSize:12}}>Data compra efetivada</label>
              <input type="date" value={dataCompraEfetivada} onChange={e=>setDataCompraEfetivada(e.target.value)} style={{width:'100%'}} />
            </div>
            <div style={{flex:1}}>
              <label style={{fontSize:12}}>Data prevista entrega</label>
              <input type="date" value={dataPrevistaEntrega} onChange={e=>setDataPrevistaEntrega(e.target.value)} style={{width:'100%'}} />
            </div>
          </div>
          <div />
          <div />
          <div style={{display:'flex', gap:8}}>
            <button onClick={criarItem}>{editingId ? 'Atualizar' : 'Adicionar'}</button>
            {editingId && <button onClick={cancelarEdicao}>Cancelar</button>}
          </div>
        </div>

        <div style={{marginTop:8}}>
          {itens.map(it=> (
            <div key={it.id} style={{display:'flex', gap:8, alignItems:'center', padding:'6px 0', borderBottom:'1px solid #f0f0f0'}}>
              <div style={{flex:2}}>
                <div><strong>{it.nome || it.descricao}</strong></div>
                <div style={{fontSize:12}}>{it.descricao}</div>
                <div style={{fontSize:12}}>{it.material? `Material: ${it.material}` : ''} {it.medida_final? ` • Medida: ${it.medida_final}` : ''} {it.medida_sobremetal? ` • Sobremetal: ${it.medida_sobremetal}` : ''}</div>
                {it.processo_link && <div><a href={it.processo_link} target="_blank" rel="noreferrer">Ver processo</a></div>}
                {it.observacao && <div style={{fontSize:12}}>Obs: {it.observacao}</div>}
              </div>
              <div style={{width:80}}>{it.quantidade}</div>
              <select value={it.status} onChange={async (e) => {
                const novoStatus = e.target.value;
                const copia = { ...it, status: novoStatus };
                try {
                  const r = await fetch(`/api/pedidos-compra/items?id=${it.id}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(copia) });
                  let json: any = null;
                  try {
                    if (r && typeof (r as any).json === 'function') json = await r.json();
                  } catch (parseErr) {
                    json = null;
                  }
                  const statusCode = r && typeof (r as any).status !== 'undefined' ? (r as any).status : 'no-response';
                  if (!r || !(r as any).ok) {
                    console.error('Falha ao atualizar item:', statusCode, json);
                    alert('Erro ao atualizar status. Veja console para detalhes.');
                    return;
                  }
                  // recarrega itens do servidor para garantir consistência
                  await loadItens();
                } catch (err) {
                  console.error('Erro de rede ao atualizar item:', err);
                  alert('Erro de rede ao atualizar status. Veja console para detalhes.');
                }
              }}>
                {STATUS_OPTIONS.map(s=> <option key={s} value={s}>{s}</option>)}
              </select>
              <div style={{display:'flex', gap:4}}>
                <button onClick={()=>editarItem(it)}>Editar</button>
                <button onClick={()=>excluirItem(it.id)}>Excluir</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


