import http from "node:http";
import { WebSocketServer } from "ws";
import { base58 } from "@metaplex-foundation/umi/serializers";

export interface FakeAccount { owner: string; data: Uint8Array; lamports?: number }

export function startFakeRpc() {
  const accounts = new Map<string, FakeAccount>();
  const sent: Uint8Array[] = [];
  let blockhash = base58.deserialize(new Uint8Array(32).fill(7))[0];
  const ctx = { slot: 1000 };

  const accountJson = (a?: FakeAccount) =>
    a ? { data: [Buffer.from(a.data).toString("base64"), "base64"], executable: false, lamports: a.lamports ?? 1_000_000, owner: a.owner, rentEpoch: 0 } : null;

  function handle(method: string, params: any[]): any {
    switch (method) {
      case "getLatestBlockhash": return { context: ctx, value: { blockhash, lastValidBlockHeight: 5000 } };
      case "getAccountInfo": return { context: ctx, value: accountJson(accounts.get(params[0])) };
      case "getMultipleAccounts": return { context: ctx, value: params[0].map((k: string) => accountJson(accounts.get(k))) };
      case "getBalance": return { context: ctx, value: 2_500_000_000 };
      case "getSlot": return 1000;
      case "getBlockHeight": return 1000;
      case "getProgramAccounts": {
        const filters: any[] = params[1]?.filters ?? [];
        const out = [...accounts.entries()].filter(([_, a]) => a.owner === params[0]).filter(([_, a]) =>
          filters.every((f) => {
            if (f.memcmp) { const bytes = base58.serialize(f.memcmp.bytes); const slice = a.data.slice(f.memcmp.offset, f.memcmp.offset + bytes.length); return Buffer.compare(Buffer.from(slice), Buffer.from(bytes)) === 0; }
            if (f.dataSize) return a.data.length === f.dataSize;
            return true;
          })
        ).map(([k, a]) => ({ pubkey: k, account: accountJson(a) }));
        return params[1]?.withContext ? { context: ctx, value: out } : out;
      }
      case "sendTransaction": {
        const raw = Buffer.from(params[0], "base64");
        sent.push(new Uint8Array(raw));
        // first signature = bytes 1..65 (compact-u16 length 1)
        return base58.deserialize(raw.slice(1, 65))[0];
      }
      case "getSignatureStatuses": return { context: ctx, value: params[0].map(() => ({ slot: 1001, confirmations: 1, err: null, confirmationStatus: "confirmed" })) };
      default: throw new Error("fake rpc: unsupported " + method);
    }
  }

  const server = http.createServer((req, res) => {
    let body = ""; req.on("data", (c) => (body += c));
    req.on("end", () => {
      const msg = JSON.parse(body);
      try { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: handle(msg.method, msg.params ?? []) })); }
      catch (e: any) { res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: e.message } })); }
    });
  });
  const wss = new WebSocketServer({ port: 18900 });
  wss.on("connection", (ws: any) => {
    ws.on("message", (m: any) => {
      const msg = JSON.parse(m.toString());
      if (msg.method === "signatureSubscribe") {
        ws.send(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: 42 }));
        setTimeout(() => ws.send(JSON.stringify({ jsonrpc: "2.0", method: "signatureNotification", params: { result: { context: ctx, value: { err: null } }, subscription: 42 } })), 20);
      } else ws.send(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: true }));
    });
  });
  return new Promise<{ url: string; accounts: Map<string, FakeAccount>; sent: Uint8Array[]; close: () => void }>((resolve) =>
    server.listen(18899, () => {
      const port = (server.address() as any).port;
      resolve({ url: `http://127.0.0.1:${port}`, accounts, sent, close: () => { wss.close(); server.close(); } });
    })
  );
}
