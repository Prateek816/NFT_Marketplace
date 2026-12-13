import { CLUSTER, getRpcUrl } from "@coreforge/core-service";
import { createApp } from "./app";
import { env } from "./config";

createApp().listen(env.port, () => {
  console.log(`CoreForge API  http://localhost:${env.port}/api/health`);
  console.log(`Cluster: ${CLUSTER}   RPC: ${getRpcUrl()}`);
  console.log("No private key is used or required by this server.");
});
