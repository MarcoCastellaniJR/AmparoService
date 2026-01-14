"use client";
import Link from 'next/link';
import React, { useEffect, useState } from 'react';

export default function TopNav(){
  const [userName, setUserName] = useState<string | null>(null);
  useEffect(()=>{
    if (typeof window === 'undefined') return;
    const n = localStorage.getItem('chatNome');
    setUserName(n);
  },[]);

  const isCastellani = String(userName || '').toLowerCase() === 'castellani';

  const yellow = '#f0c22b'; // gema de ovo

  const itemStyle = {
    color: yellow,
    fontWeight: 700,
    textDecoration: 'none',
    padding: '8px 14px',
    border: `3px solid ${yellow}`,
    borderRadius: 8,
    background: '#000'
  } as React.CSSProperties;

  const inactiveStyle = {
    color: '#bdbdbd',
    fontWeight: 700,
    textDecoration: 'none',
    padding: '8px 14px',
    border: `3px solid #bdbdbd`,
    borderRadius: 8,
    background: '#000',
    cursor: 'not-allowed'
  } as React.CSSProperties;

  return (
    <header style={{background:'#000', padding:12, position:'sticky', top:0, zIndex:999}}>
      <nav style={{display:'flex', gap:12, alignItems:'center', flexWrap:'wrap'}}>
        <Link href="/" style={itemStyle}>Home</Link>
        <Link href="/ADD_OS" style={itemStyle}>Adicionar OS</Link>
        <Link href="/CHAT" style={itemStyle}>Chat</Link>
        <Link href="/ERP" style={itemStyle}>ERP</Link>
        <Link href="/PEDIDOS_COMPRA" style={itemStyle}>Pedidos Compra</Link>
        <Link href="/RELATORIOS" style={itemStyle}>Relatórios</Link>
        {/* Processos visível apenas para Castellani */}
        {isCastellani && <Link href="/PROCESSOS" style={itemStyle}>Processos</Link>}

        {/* Visita: apenas clicável para Castellani; para outros, mostra cinza e não funciona */}
        {isCastellani ? (
          <Link href="/VISITA" style={itemStyle}>Visita</Link>
        ) : (
          <span style={inactiveStyle}>Visita</span>
        )}
      </nav>
    </header>
  );
}
