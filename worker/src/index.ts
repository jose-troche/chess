import { Chess } from 'chess.js';

export interface Env {
  CHESS_GAME: DurableObjectNamespace;
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const path = url.pathname.split('/');
    if (path[1] === 'game' && path[2]) {
      const id = env.CHESS_GAME.idFromName(path[2]);
      const obj = env.CHESS_GAME.get(id);
      return obj.fetch(request);
    }
    return new Response("Not Found", { status: 404 });
  }
};

export class ChessGame implements DurableObject {
  state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request) {
    const url = new URL(request.url);
    const role = url.searchParams.get("role") || "spectator";
    const [client, server] = Object.values(new WebSocketPair());

    this.state.acceptWebSocket(server, [role]);

    const fen = await this.state.storage.get<string>("fen") || "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const history = await this.state.storage.get<string[]>("history") || [];
    
    server.send(JSON.stringify({ type: "init", fen, history }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string) {
    const tags = this.state.getTags(ws);
    const role = tags[0];
    if (role === "spectator") return;

    try {
      const data = JSON.parse(message);
      if (data.type === "move") {
        const fen = await this.state.storage.get<string>("fen");
        const history = await this.state.storage.get<string[]>("history") || [];
        const game = new Chess(fen || undefined);

        if (game.turn() !== (role === "white" ? "w" : "b")) return;

        const move = game.move(data.move);
        if (move) {
          const newFen = game.fen();
          const newHistory = [...history, move.san];
          await this.state.storage.put("fen", newFen);
          await this.state.storage.put("history", newHistory);
          
          this.broadcast({ type: "update", fen: newFen, history: newHistory });
          await this.state.storage.setAlarm(Date.now() + 1000 * 60 * 60 * 48);
        }
      }
    } catch (e) { /* handle error */ }
  }

  broadcast(message: any) {
    const serialized = JSON.stringify(message);
    this.state.getWebSockets().forEach(ws => ws.send(serialized));
  }

  async alarm() {
    await this.state.storage.deleteAll();
  }
}
