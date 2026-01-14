"use client";
import React, { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import "./page_design.scss";

const CHAT = () => {
  const router = useRouter();
  const [nome, setNome] = useState<string>("");
  const [osLista, setOsLista] = useState<{id:number; codigo_os:string; descricao:string}[]>([]);
  const [osSelecionada, setOsSelecionada] = useState<number | null>(null);
  const [mensagens, setMensagens] = useState<Array<any>>([]);
  const [texto, setTexto] = useState<string>("");
  const [imagemFile, setImagemFile] = useState<File | null>(null);
  const [enviando, setEnviando] = useState<boolean>(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [imagens, setImagens] = useState<Array<{id:number; imagem:string}>>([]);
  const [modalImg, setModalImg] = useState<string | null>(null);
  const [relatorios, setRelatorios] = useState<any[]>([]); // futuro: carregar/editar

  // Pedidos resumo
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [pedidoItens, setPedidoItens] = useState<any[]>([]);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const n = localStorage.getItem("chatNome");
    if (n) { setNome(n); }
  }, []);

  // Selecionar OS via query param (ex: /CHAT?osId=11)
  const searchParams = useSearchParams();
  useEffect(() => {
    const idStr = searchParams.get('osId');
    const id = idStr ? Number(idStr) : null;
    if (id) setOsSelecionada(id);
  }, [searchParams]);

  // Carregar OS ativas para escolher
  useEffect(() => {
    const loadOS = async () => {
      try {
        const r = await fetch(`/api/ordens-servico?ts=${Date.now()}`);
        if (!r.ok) return;
        const all = await r.json();
        const ativas = (all || []).filter((o:any)=> o.status === 'ativa').map((o:any)=>({id:o.id, codigo_os:o.codigo_os, descricao:o.descricao || ''}));
        setOsLista(ativas);
      } catch(e) { console.error('Erro carregar OS lista', e); }
    };
    loadOS();
  }, []);

  // Carregar mensagens da OS selecionada
  const carregarMensagens = async () => {
    if (!osSelecionada) return;
    try {
      const r = await fetch(`/api/chat/messages?osId=${osSelecionada}`);
      if (!r.ok) return;
      const data = await r.json();
      setMensagens(data || []);
      // Filtrar apenas mensagens com imagem para a galeria
      const imgs = (data || []).filter((m:any)=> m.imagem).map((m:any)=> ({id:m.id, imagem:m.imagem}));
      setImagens(imgs);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch(e) { console.error('Erro carregar mensagens', e); }
  };

  // Carregar pedidos para a OS selecionada
  const carregarPedidos = async () => {
    if (!osSelecionada) return;
    try {
      const r = await fetch(`/api/pedidos-compra?osId=${osSelecionada}`);
      if (!r.ok) { setPedidos([]); return; }
      const data = await r.json();
      setPedidos(data || []);
    } catch(e) { console.error('Erro carregar pedidos', e); }
  };

  // Carregar itens de um pedido
  const carregarItens = async (pedidoId:number) => {
    try {
      const r = await fetch(`/api/pedidos-compra/items?pedidoId=${pedidoId}`);
      if (!r.ok) { setPedidoItens([]); return; }
      const data = await r.json();
      setPedidoItens(data || []);
    } catch(e) { console.error('Erro carregar itens', e); }
  };

  useEffect(() => { carregarMensagens(); carregarPedidos(); }, [osSelecionada]);

  // Atualizar status do item
  const atualizarStatusItem = async (item:any, novoStatus:string) => {
    try {
      const payload = { ...item, status: novoStatus };
      const r = await fetch('/api/pedidos-compra/items', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (r.ok) {
        if (selectedItem && selectedItem.id === item.id) setSelectedItem({ ...selectedItem, status: novoStatus });
        // reload items for current pedido if open
        if (item.pedido_id) await carregarItens(item.pedido_id);
      }
    } catch(e) { console.error('Erro atualizar status', e); }
  };

  const enviarMensagem = async () => {
    if (!osSelecionada || (!texto.trim() && !imagemFile)) return;
    setEnviando(true);
    try {
      let imagemPath: string | null = null;
      if (imagemFile) {
        const form = new FormData();
        form.append('file', imagemFile);
        form.append('osId', String(osSelecionada));
        form.append('autor', nome);
        const up = await fetch('/api/chat/upload', { method: 'POST', body: form });
        if (up.ok) {
          const d = await up.json();
          imagemPath = d?.path || null;
        }
      }
      const textoFinal = texto.trim() || (imagemPath ? '📷 enviou 1 imagem' : null);
      const payload = { osId: osSelecionada, autor: nome, texto: textoFinal, imagem: imagemPath };
      const r = await fetch('/api/chat/messages', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (r.ok) {
        setTexto("");
        setImagemFile(null);
        await carregarMensagens();
      }
    } catch(e) { console.error('Erro enviar mensagem', e); }
    finally { setEnviando(false); }
  };

  return (
    <div className="chat-page">
      <div className="chat-layout">
        <div className="chat-filtros">
          <h3>Chat de OS</h3>
        </div>

        <section className="chat-grid">
          <aside className="chat-sidebar">
            <h4>Ordens Ativas</h4>
            <div className="os-list">
              {osLista.length === 0 && <div className="os-empty">Nenhuma OS ativa</div>}
              {osLista.map(o => (
                <button
                  key={o.id}
                  className={`os-item ${osSelecionada===o.id? 'active':''}`}
                  onClick={()=> setOsSelecionada(o.id)}
                  title={o.descricao || o.codigo_os}
                >
                  <span className="os-codigo">{o.codigo_os}</span>
                  <span className="os-desc">- {o.descricao || 'sem descrição'}</span>
                </button>
              ))}
            </div>
          </aside>

          <div className="chat-conteudo">
            {!osSelecionada && (
              <div className="chat-placeholder">Selecione uma OS ao lado para visualizar o chat</div>
            )}
            {osSelecionada && (
              <>
                <div className="mensagens">
                  {mensagens.map((m:any) => (
                    <div key={m.id} className="msg-item">
                      <div className="msg-head">
                        <strong>{m.autor}</strong>
                        <span>{new Date(m.created_at).toLocaleString()}</span>
                      </div>
                      {m.texto && <p className="msg-texto">{m.texto}</p>}
                      {m.imagem && (
                        <div className="msg-imagem">
                          <img src={m.imagem} alt="imagem" onClick={()=>setModalImg(m.imagem)} />
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={bottomRef} />
                </div>

                <div className="msg-form">
                  <input type="text" placeholder="Escreva uma mensagem" value={texto} onChange={(e)=>setTexto(e.target.value)} />
                  <input type="file" accept="image/*" onChange={(e)=> setImagemFile(e.target.files?.[0] || null)} />
                  <button onClick={enviarMensagem} disabled={enviando || (!texto.trim() && !imagemFile)}>Enviar</button>
                </div>
              </>
            )}
          </div>

          {osSelecionada && (
            <aside className="chat-relatorios">
              <h4>Relatórios</h4>
              <div className="relatorios-list">
                <button className="relatorio-btn" title="Relatório de Entrada" onClick={()=>{
                  if (!osSelecionada) return;
                  router.push(`/RELATORIOS/entrada?osId=${osSelecionada}`);
                }}>Relatório de Entrada</button>
                <button className="relatorio-btn" title="Relatório Interno">Relatório Interno</button>
                <button className="relatorio-btn" title="Relatório de Saída">Relatório de Saída</button>
                <button className="relatorio-btn" title="Pedido de Compra" onClick={()=>{
                  if (!osSelecionada) return;
                  router.push(`/PEDIDOS_COMPRA?osId=${osSelecionada}`);
                }}>Pedido de Compra</button>

                <div style={{marginTop:12}}>
                  <strong>Pedidos</strong>
                  {pedidos.length === 0 && <div style={{fontSize:13, color:'#666'}}>Nenhum pedido</div>}
                  {pedidos.map(p => (
                    <div key={p.id} style={{border:'1px solid #eee', padding:6, marginTop:6}}>
                      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                        <div style={{fontWeight:600}}>{p.codigo || `Pedido #${p.id}`}</div>
                        <div><button onClick={()=> carregarItens(p.id)}>Ver itens</button></div>
                      </div>
                      <div style={{fontSize:12, color:'#444'}}>{p.fornecedor || '-'}</div>
                      <div style={{marginTop:6}}>
                        {pedidoItens.length > 0 && pedidoItens.filter((it:any)=> it.pedido_id === p.id).map((it:any) => (
                          <div key={it.id} style={{padding:'4px 0'}}>
                            <a href="#" onClick={(e)=>{ e.preventDefault(); setSelectedItem(it); }}>{it.nome || it.descricao}</a>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="relatorios-info" style={{marginTop:8}}>Cada OS terá seus relatórios e anexos (PDFs) organizados em uma pasta dedicada junto às imagens.</div>
              </div>
            </aside>
          )}
        </section>
      </div>

      {modalImg && (
        <div className="image-modal" onClick={()=>setModalImg(null)}>
          <button className="image-modal-close" onClick={(e)=>{ e.stopPropagation(); setModalImg(null); }}>Fechar</button>
          <img src={modalImg} alt="Visualização" />
        </div>
      )}

      {selectedItem && (
        <div className="item-modal" onClick={()=>setSelectedItem(null)}>
          <div className="item-modal-box" onClick={(e)=>e.stopPropagation()} style={{background:'#fff', padding:16, borderRadius:8, maxWidth:600}}>
            <button onClick={()=>setSelectedItem(null)} style={{float:'right'}}>Fechar</button>
            <h4>{selectedItem.nome || selectedItem.descricao}</h4>
            <div><strong>Quantidade:</strong> {selectedItem.quantidade}</div>
            <div><strong>Material:</strong> {selectedItem.material || '-'}</div>
            <div><strong>Medida final:</strong> {selectedItem.medida_final || '-'}</div>
            <div><strong>Medida sobremetal:</strong> {selectedItem.medida_sobremetal || '-'}</div>
            {selectedItem.processo_link && <div><a href={selectedItem.processo_link} target="_blank" rel="noreferrer">Abrir processo</a></div>}
            <div style={{marginTop:8}}>
              <label>Alterar status: </label>
              <select value={selectedItem.status} onChange={(e)=> atualizarStatusItem(selectedItem, e.target.value)}>
                <option value="aguardando">aguardando</option>
                <option value="cotado">cotado</option>
                <option value="pedido">pedido</option>
                <option value="entregue">entregue</option>
                <option value="nao tem">nao tem</option>
              </select>
            </div>
            {selectedItem.observacao && <div style={{marginTop:8}}><strong>Observação:</strong><div>{selectedItem.observacao}</div></div>}
          </div>
        </div>
      )}

    </div>
  );
};

export default CHAT;
