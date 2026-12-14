import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";

// 방(MoonRoom)은 MVP 2에서 추가. 지금은 서버만 뜨는 빈 프로젝트.
const port = Number(process.env.PORT) || 2567;
const server = new Server({ transport: new WebSocketTransport() });
server.listen(port).then(() => console.log(`colyseus listening on ${port}`));
