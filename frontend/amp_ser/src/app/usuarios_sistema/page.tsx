"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

// Página simples de controle de acesso inicial.
// IMPORTANTE: Isto NÃO é seguro para produção. Futuramente implementar autenticação real.

const UsuariosSistemaPage = () => {
  const router = useRouter();
  const [senhaFinanceiro, setSenhaFinanceiro] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const submitFinanceiro = (e: React.FormEvent) => {
    e.preventDefault();
    if (senhaFinanceiro === '1234') {
      localStorage.setItem('financeiroAuth', 'ok');
      setErro(null);
      router.replace('/GER_FIN');
    } else {
      setErro('Senha incorreta. Tente novamente.');
    }
  };

  return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#f7f9fb',padding:'24px'}}>
      <div style={{width:'100%',maxWidth:'380px',background:'#ffffff',border:'1px solid #e0e6ed',borderRadius:'12px',padding:'24px',boxShadow:'0 2px 4px rgba(0,0,0,0.06)'}}>
        <h2 style={{margin:'0 0 16px',fontSize:'20px',color:'#2c3e50'}}>Acesso Restrito</h2>
        <p style={{margin:'0 0 12px',fontSize:'14px',color:'#555'}}>Área financeira protegida. Informe a senha para liberar o acesso.</p>
        <form onSubmit={submitFinanceiro} style={{display:'grid',gap:'12px'}}>
          <label style={{display:'grid',gap:'6px',fontSize:'14px',color:'#2c3e50'}}>
            <span>Senha Financeiro</span>
            <input
              type="password"
              value={senhaFinanceiro}
              onChange={(e)=>setSenhaFinanceiro(e.target.value)}
              placeholder="Digite a senha"
              style={{padding:'10px 12px',border:'1px solid #ccd6e0',borderRadius:'6px',fontSize:'14px'}}
              autoComplete="off"
            />
          </label>
          {erro && <div style={{color:'#c0392b',fontSize:'13px'}}>{erro}</div>}
          <button type="submit" style={{padding:'10px 14px',background:'#3498db',color:'#fff',border:'none',borderRadius:'6px',fontSize:'14px',cursor:'pointer'}}>Entrar</button>
        </form>
        <div style={{marginTop:'16px',fontSize:'12px',color:'#7f8c8d'}}>
          Futuramente: múltiplos usuários, perfis e auditoria.
        </div>
      </div>
    </div>
  );
};

export default UsuariosSistemaPage;
