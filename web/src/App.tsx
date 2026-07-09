import { useEffect, useState } from 'react';
import { createSocket } from './lib/socket.js';

/**
 * 足場の疎通確認画面です。
 * REST と WebSocket の両方がコンテナ越しに繋がることだけを確かめます。
 * 実装を始めたら、この中身は捨ててルーティングに置き換えてください。
 */
export function App() {
  const [health, setHealth] = useState('確認中…');
  const [socketStatus, setSocketStatus] = useState('未接続');

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_BASE_URL}/api/health`)
      .then((res) => res.json())
      .then((data) => setHealth(`ok (supabase: ${data.supabase})`))
      .catch((err: unknown) => setHealth(`失敗: ${String(err)}`));
  }, []);

  useEffect(() => {
    const socket = createSocket();
    socket.on('connect', () => setSocketStatus(`接続済み (${socket.id})`));
    socket.on('connect_error', (err) => setSocketStatus(`失敗: ${err.message}`));
    socket.on('disconnect', () => setSocketStatus('切断'));
    socket.connect();

    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem', lineHeight: 1.8 }}>
      <h1>チャット問い合わせシステム</h1>
      <p>REST (/api/health): {health}</p>
      <p>WebSocket: {socketStatus}</p>
    </main>
  );
}
