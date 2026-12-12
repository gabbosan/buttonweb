import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import { useNotification } from './useNotification';
import io from 'socket.io-client';

const defaultUrl = window.location.hostname === 'localhost'
  ? 'http://localhost:3000'
  : `${window.location.protocol}//${window.location.hostname}${window.location.port ? `:${window.location.port}` : ''}`;
const socketUrl = process.env.REACT_APP_SOCKET_URL || process.env.REACT_APP_API_URL || defaultUrl;
const socket = io(socketUrl, { transports: ['websocket', 'polling'] });
const SENHA_FORNECEDOR = 'rumJux-3fezm';
const STANDBY_MS = 5 * 60 * 1000;

function AppFornecedor() {
  useEffect(() => {
    document.body.classList.remove('pedir');
    document.body.classList.add('receber');
    return () => document.body.classList.remove('receber');
  }, []);

  useEffect(() => {
    document.title = 'FORNECEDOR - PEDIDOS';
  }, []);

  useEffect(() => {
    const setHeadLink = (rel, href) => {
      let link = document.querySelector(`link[rel='${rel}']`);
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.href = href;
    };
    setHeadLink('icon', '/img/blue-favicon.png');
    setHeadLink('apple-touch-icon', '/img/blue-apple-touch-icon.png');
  }, []);

  const { toasts, notificar } = useNotification();

  const [acessoLiberado, setAcessoLiberado] = useState(false);
  const [senha, setSenha] = useState('');
  const [pedidos, setPedidos] = useState([]);
  const [mensagens, setMensagens] = useState([]);
  const [mensagemTexto, setMensagemTexto] = useState('');
  const [orderInputs, setOrderInputs] = useState({});
  const [orderState, setOrderState] = useState({});
  const messagesRef = useRef(null);

  useEffect(() => {
    messagesRef.current?.scrollIntoView({ block: 'end' });
  }, [mensagens]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setOrderState((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((id) => {
          const s = next[id];
          if (!s.standby && now - (s.lastActivity || 0) > STANDBY_MS) {
            next[id] = { ...s, standby: true };
          }
        });
        return next;
      });
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    socket.on('novo_pedido', (pedido) => {
      const p = pedido && pedido.id ? pedido : { ...pedido, id: `PED-${Date.now()}-${Math.floor(Math.random() * 1000)}` };
      setPedidos((prev) => [...prev, { ...p, mensagens: [] }]);
      setOrderState((prev) => ({ ...prev, [p.id]: { collapsed: false, standby: false, lastActivity: Date.now() } }));
      notificar();
    });
    return () => { socket.off('novo_pedido'); };
  }, [notificar]);

  useEffect(() => {
    socket.on('mensagem_comprador', (msg) => {
      const payload = typeof msg === 'string' ? { text: msg } : msg;
      const text = payload.text || payload.texto || String(payload);
      const pedidoId = payload.pedidoId;
      if (pedidoId) {
        setPedidos((prev) => prev.map((p) =>
          p.id === pedidoId
            ? { ...p, mensagens: [...p.mensagens, { from: 'comprador', text, ts: Date.now(), kind: 'chat' }] }
            : p
        ));
        setOrderState((prev) => ({ ...prev, [pedidoId]: { ...prev[pedidoId], standby: false, lastActivity: Date.now() } }));
      } else {
        setMensagens((prev) => [...prev, { from: 'comprador', text, ts: Date.now(), kind: 'chat' }]);
      }
      notificar();
      try {
        const link = document.querySelector("link[rel~='icon']") || document.createElement('link');
        link.rel = 'icon';
        link.href = '/img/blue-favicon.png';
        if (!document.head.contains(link)) document.head.appendChild(link);
      } catch (e) {}
    });
    return () => { socket.off('mensagem_comprador'); };
  }, [notificar]);

  const getOrderInput = (id) => orderInputs[id] || { chatText: '' };

  const setOrderField = (id, field, value) => {
    setOrderInputs((prev) => ({ ...prev, [id]: { ...getOrderInput(id), [field]: value } }));
  };

  const sendOrderChat = (id) => {
    const texto = (getOrderInput(id).chatText || '').trim();
    if (!texto) return;
    socket.emit('mensagem_fornecedor', { texto, requerResposta: false, tipo: 'chat', pedidoId: id });
    setPedidos((prev) => prev.map((p) =>
      p.id === id ? { ...p, mensagens: [...p.mensagens, { from: 'fornecedor', text: texto, ts: Date.now(), kind: 'chat' }] } : p
    ));
    setOrderField(id, 'chatText', '');
    setOrderState((prev) => ({ ...prev, [id]: { ...prev[id], standby: false, lastActivity: Date.now() } }));
  };

  const handleEnviarMensagem = () => {
    const texto = (mensagemTexto || '').trim();
    if (!texto) return;
    socket.emit('mensagem_fornecedor', { texto, requerResposta: false, tipo: 'chat' });
    setMensagens((prev) => [...prev, { from: 'fornecedor', text: texto, ts: Date.now(), kind: 'chat' }]);
    setMensagemTexto('');
  };

  const handleAcesso = () => {
    if ((senha || '').trim() === SENHA_FORNECEDOR) {
      setAcessoLiberado(true);
      setSenha('');
      return;
    }
    setSenha('');
  };

  const mensagensChat = mensagens.filter(m => m.kind === 'chat');

  if (!acessoLiberado) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--login-fundo)'
      }}>
        <div style={{
          background: 'var(--branco)',
          borderRadius: 12,
          padding: 16,
          width: 'min(90vw, 320px)',
          boxShadow: 'var(--sombra-login)'
        }}>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAcesso()}
            autoFocus
            placeholder=""
            style={{
              width: '100%',
              boxSizing: 'border-box',
              border: '1px solid var(--login-borda-campo)',
              borderRadius: 8,
              padding: '12px 10px',
              fontSize: 16,
              outline: 'none'
            }}
          />
          <button
            type="button"
            onClick={handleAcesso}
            style={{
              width: '100%',
              marginTop: 10,
              border: 'none',
              borderRadius: 8,
              background: 'var(--login-botao)',
              color: 'var(--branco)',
              padding: '10px 14px',
              fontSize: 16,
              cursor: 'pointer'
            }}
          >
            ➤
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="receber-container">
      <div className="receber-header">
        <h1>BUTTON - FORNECEDOR</h1>
        <span>Pedidos</span>
      </div>
      <div className="receber-messages painel-branco">

        {pedidos.length === 0 && (
          <div className="caixa-pedido-dados">Nenhum pedido ainda.</div>
        )}
        {pedidos.map((pedido, idx) => {
          const st = orderState[pedido.id] || { collapsed: false, standby: false };
          const isCollapsed = Boolean(st.collapsed);
          const isStandby = Boolean(st.standby);
          return (
          <div key={pedido.id} className="pedido-card">
            <div
              className={`banner-destaque pedido-banner ${isStandby ? 'banner-standby' : 'banner-laranja'}`}
              onClick={() => setOrderState((prev) => ({ ...prev, [pedido.id]: { ...prev[pedido.id], collapsed: !prev[pedido.id]?.collapsed } }))}
            >
              <span>Pedido Recebido! <span style={{ opacity: 0.9 }}>#{pedido.codigo || idx + 1}</span></span>
              <span style={{ fontSize: 14 }}>{isCollapsed ? '▸' : '▾'}</span>
            </div>
            {!isCollapsed && (
            <>
            <div className="caixa-pedido-dados">
              {pedido.itens.map((item, i) => (
                <div key={i} style={{ paddingLeft: 4, marginBottom: 10 }}>
                  {item.produtoNome}<br/>
                  {item.tamanho}<br/>
                  {item.quantidade}x {item.valorFormatado || `R$ ${Number(item.valor).toFixed(2).replace('.', ',')}`}<br/>
                  <b>R$ {Number(item.subtotal).toFixed(2).replace('.', ',')}</b>
                </div>
              ))}
              <div><b>Total: R$ {Number(pedido.total).toFixed(2).replace('.', ',')}</b></div>
            </div>

            <div className="pedido-chat">
            {pedido.mensagens.length > 0 && (
              <div className="chat-section">
                {pedido.mensagens.map((msg, i) => (
                  <div key={i} className={`message chat-bolha chat-bolha-wrap ${msg.from === 'fornecedor' ? 'user' : 'fornecedor'}`}>
                    {msg.ts && <div className="msg-ts-top">{new Date(msg.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
                    <div className="msg-text-bold">{msg.text}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="composer composer-simples" style={{ marginTop: 8 }}>
              <input
                className="composer-input"
                value={getOrderInput(pedido.id).chatText}
                onChange={(e) => setOrderField(pedido.id, 'chatText', e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendOrderChat(pedido.id)}
                placeholder="Escreva no chat do pedido..."
              />
              <button
                className="send-arrow-btn azul"
                onClick={() => sendOrderChat(pedido.id)}
                disabled={!getOrderInput(pedido.id).chatText.trim()}
                aria-label="Enviar mensagem do pedido"
              >➤</button>
            </div>
            </div>
            </>
            )}
          </div>
          );
        })}

        {mensagensChat.length > 0 && (
          <div className="chat-section">
            {mensagensChat.map((msg, idx) => (
              <div key={idx} className={`message chat-bolha chat-bolha-wrap ${msg.from === 'fornecedor' ? 'user' : 'fornecedor'}`}>
                {msg.ts && <div className="msg-ts-top">{new Date(msg.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
                <div className="msg-text-bold">{msg.text}</div>
              </div>
            ))}
          </div>
        )}

        <div ref={messagesRef} />
      </div>
      <div className="receber-composer">
        <div className="composer composer-simples" style={{ marginTop: 12 }}>
          <input
            className="composer-input"
            value={mensagemTexto}
            onChange={e => setMensagemTexto(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleEnviarMensagem()}
            placeholder="Escreva uma mensagem..."
          />
          <button className="send-arrow-btn azul" onClick={handleEnviarMensagem} disabled={!mensagemTexto.trim()} aria-label="Enviar">➤</button>
        </div>
      </div>

      {/* Toast de notificação */}
      {toasts.length > 0 && (
        <div style={{
          position: 'fixed',
          top: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          alignItems: 'center'
        }}>
          {toasts.map(t => (
            <div key={t.id} style={{
              background: 'var(--gradiente-receber)',
              color: 'var(--branco)',
              padding: '10px 24px',
              borderRadius: 8,
              fontWeight: 'bold',
              fontSize: 14,
              boxShadow: 'var(--sombra-notificacao)',
              animation: 'fadeInDown 0.3s ease'
            }}>
              Mensagem Recebida
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AppFornecedor;