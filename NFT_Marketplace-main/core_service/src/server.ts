import "dotenv/config";
import { createApp } from "./server/app";
import { CLUSTER, getRpcUrl } from "./core/config";

const port = Number(process.env.PORT ?? 3001);

createApp().listen(port, () => {
  console.log("================================");
  console.log("  CoreForge — Metaplex Core UI  ");
  console.log("================================");
  console.log(`App:      http://localhost:${port}`);
  console.log(`API:      http://localhost:${port}/api/health`);
  console.log(`Cluster:  ${CLUSTER}`);
  console.log(`RPC:      ${getRpcUrl()}`);
  console.log("No private key is used or required by this server.");
});
