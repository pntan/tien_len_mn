export class P2PNetwork {
  constructor({ onHostData, onClientData, onStatus }) {
    this.peer = null;
    this.isHost = false;
    this.roomId = '';
    this.connections = new Map(); // host giữ danh sách peerId -> conn
    this.hostConn = null;         // client giữ kết nối tới host
    this.onHostData = onHostData;
    this.onClientData = onClientData;
    this.onStatus = onStatus;
  }

  createRoom(onReady) {
    this.isHost = true;
    const shortId = 'TL' + Math.random().toString(36).substring(2, 7).toUpperCase();
    this.peer = new Peer(shortId, {
      config: {
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      },
    });

    this.peer.on('open', (id) => {
      this.roomId = id;
      onReady(id);
    });

    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
        this.connections.set(conn.peer, conn);
      });
      conn.on('data', (data) => {
        this.onHostData?.(conn.peer, data);
      });
      conn.on('close', () => {
        this.connections.delete(conn.peer);
        this.onHostData?.(conn.peer, { type: 'DISCONNECT' });
      });
    });

    this.peer.on('error', (err) => {
      this.onStatus?.('Lỗi P2P: ' + err.message);
    });
  }

  joinRoom(roomId, playerName, onConnected) {
    this.isHost = false;
    this.roomId = roomId;
    this.peer = new Peer({
      config: {
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      },
    });

    this.peer.on('open', (myId) => {
      const conn = this.peer.connect(roomId);
      this.hostConn = conn;

      conn.on('open', () => {
        conn.send({ type: 'JOIN', name: playerName });
        onConnected(myId);
      });

      conn.on('data', (data) => {
        this.onClientData?.(data);
      });

      conn.on('close', () => {
        this.onStatus?.('Mất kết nối tới chủ phòng.');
      });
    });

    this.peer.on('error', (err) => {
      this.onStatus?.('Không vào được phòng: ' + err.message);
    });
  }

  sendToHost(payload) {
    if (this.hostConn?.open) {
      this.hostConn.send(payload);
    }
  }

  sendToClient(peerId, payload) {
    const conn = this.connections.get(peerId);
    if (conn?.open) conn.send(payload);
  }
}