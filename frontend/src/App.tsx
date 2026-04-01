import { useState, useEffect } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { nanoid } from 'nanoid';
import './index.css';
import Sidebar from './components/Sidebar';

export default function App() {
  const [game, setGame] = useState(new Chess());
  const [history, setHistory] = useState<string[]>([]);
  const [gameId, _] = useState(window.location.hash.slice(1).split('?')[0]);
  const params = new URLSearchParams(window.location.hash.split('?')[1]);
  const role = params.get('role');
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!gameId) return;

    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    // IMPORTANT: Ensure this matches where your wrangler dev is running!
    const host = window.location.hostname === 'localhost' ? 'localhost:8788' : 'cloudflare-chess-backend.jose-troche-coder.workers.dev';
    
    const ws = new WebSocket(`${protocol}://${host}/game/${gameId}?role=${role || 'spectator'}`);

    ws.onopen = () => {
      console.log("Connected to Game Server");
      setIsConnected(true);
    };

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === "init" || data.type === "update") {
        if (data.fen) setGame(new Chess(data.fen));
        if (data.history) setHistory(data.history);
      }
      if (data.type === "error") {
        console.error("Game Error:", data.message);
      }
    };

    ws.onclose = () => {
      console.log("Disconnected");
      setIsConnected(false);
    };

    ws.onerror = (err) => {
      console.error("WebSocket Error:", err);
    };

    setSocket(ws);

    return () => {
      ws.close();
    };
  }, [gameId, role]);

  const onDrop = (source: string, target: string) => {
    // 1. Check if we have a role and it's our turn
    const playerColor = role === 'white' ? 'w' : 'b';
    if (!role || game.turn() !== playerColor) return false;

    // 2. Check if WebSocket is actually open
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      console.warn("Connection not ready yet...");
      return false;
    }

    const moveData = { from: source, to: target, promotion: 'q' };
    
    try {
      // Attempt move locally first for immediate feedback
      const gameCopy = new Chess(game.fen());
      const result = gameCopy.move(moveData);
      
      if (result) {
        socket.send(JSON.stringify({ type: 'move', move: moveData }));
        // We don't setGame here; we wait for the server to broadcast back 
        // to ensure total synchronization between players.
        return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  };

  if (!gameId) {
    return (
      <div style={{padding: '50px', textAlign: 'center'}}>
        <h1>Chess on Cloudflare</h1>
        <button onClick={() => {
          const id = nanoid(10);
          window.location.hash = `${id}?role=white`;
          window.location.reload();
        }}>Create New Game</button>
      </div>
    );
  }

  return (
    <div className="game-container">
      <div className="board-wrapper" style={{ opacity: isConnected ? 1 : 0.5, pointerEvents: isConnected ? 'auto' : 'none' }}>
        <Chessboard 
          position={game.fen()} 
          onPieceDrop={onDrop} 
          boardOrientation={role === 'black' ? 'black' : 'white'}
          arePiecesDraggable={!!role} 
        />
        {!isConnected && <p>Connecting to game server...</p>}
      </div>
      <Sidebar history={history} gameId={gameId} role={role} />
    </div>
  );
}
