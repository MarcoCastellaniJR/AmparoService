"use client";
import React, { useEffect, useState } from 'react';

export default function NameGate() {
  const [ready, setReady] = useState(false);
  const [nome, setNome] = useState('');
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const n = localStorage.getItem('chatNome');
    if (!n) {
      setShow(true);
    }
    setReady(true);
  }, []);

  const salvar = () => {
    if (!nome.trim()) return;
    localStorage.setItem('chatNome', nome.trim());
    setShow(false);
  };

  if (!ready) return null;
  if (!show) return null;

  return (
    <div style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999}}>
      <div style={{background:'#fff', padding:16, borderRadius:8, width:340, display:'grid', gap:10}}>
        <h3 style={{margin:0}}>Informe seu nome</h3>
        <p style={{margin:0, color:'#444', fontSize:13}}>Digite seu nome para continuar usando o sistema.</p>
        <input value={nome} onChange={e=>setNome(e.target.value)} placeholder="Seu nome" style={{padding:'8px 10px', border:'1px solid #ccd6e0', borderRadius:6}} />
        <button onClick={salvar} style={{padding:'8px 12px', background:'#3498db', color:'#fff', border:'none', borderRadius:6, cursor:'pointer'}}>Salvar</button>
      </div>
    </div>
  );
}
