import assert from "node:assert/strict";
import { startFakeRpc } from "./fakeRpc";
import {
  Key, PluginType, MPL_CORE_PROGRAM_ID,
  getPluginHeaderV1AccountDataSerializer, getPluginSerializer,
} from "@metaplex-foundation/mpl-core";
import { getKeySerializer, getBaseUpdateAuthoritySerializer, getBasePluginAuthoritySerializer, getPluginTypeSerializer } from "@metaplex-foundation/mpl-core";
import { struct, string, publicKey as pkSer, option, u64, u32, array, u8 } from "@metaplex-foundation/umi/serializers";
const getAssetV1AccountDataSerializer = () => struct<any>([["key", getKeySerializer()], ["owner", pkSer()], ["updateAuthority", getBaseUpdateAuthoritySerializer()], ["name", string()], ["uri", string()], ["seq", option(u64())]]);
const getCollectionV1AccountDataSerializer = () => struct<any>([["key", getKeySerializer()], ["updateAuthority", pkSer()], ["name", string()], ["uri", string()], ["numMinted", u32()], ["currentSize", u32()]]);
const getPluginRegistryV1AccountDataSerializer = () => struct<any>([["key", getKeySerializer()], ["registry", array(struct<any>([["pluginType", getPluginTypeSerializer()], ["authority", getBasePluginAuthoritySerializer()], ["offset", u64()]]))], ["externalRegistryRecords", array(u8())]]);
import { generateSigner, createSignerFromKeypair, publicKey } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { base58 } from "@metaplex-foundation/umi/serializers";

(async () => {
  const rpc = await startFakeRpc();
  process.env.SOLANA_RPC_URL = rpc.url;
  const core = await import("../src/index");
  const u = createUmi(rpc.url);
  const kp = () => u.eddsa.generateKeypair();
  const walletKp = kp(); const wallet = walletKp.publicKey;
  const other = kp().publicKey; const delegate = kp().publicKey;
  const assetAddr = kp().publicKey; const collAddr = kp().publicKey; const asset2 = kp().publicKey;

  // ---- seed accounts ------------------------------------------------------
  const baseAsset = (owner: string, ua: any, name: string) => getAssetV1AccountDataSerializer().serialize({
    key: Key.AssetV1, owner: publicKey(owner), updateAuthority: ua, name, uri: "https://x.test/a.json", seq: null } as any);
  function withPlugins(base: Uint8Array, plugins: { type: PluginType; authority: any; plugin: any }[]) {
    const headerSize = getPluginHeaderV1AccountDataSerializer().serialize({ key: Key.PluginHeaderV1, pluginRegistryOffset: 0n }).length;
    let offset = base.length + headerSize; const chunks: Uint8Array[] = []; const records: any[] = [];
    for (const p of plugins) { const b = getPluginSerializer().serialize(p.plugin); records.push({ pluginType: p.type, authority: p.authority, offset: BigInt(offset) }); chunks.push(b); offset += b.length; }
    const header = getPluginHeaderV1AccountDataSerializer().serialize({ key: Key.PluginHeaderV1, pluginRegistryOffset: BigInt(offset) });
    const registry = getPluginRegistryV1AccountDataSerializer().serialize({ key: Key.PluginRegistryV1, registry: records, externalRegistryRecords: [] } as any);
    return Buffer.concat([base, header, ...chunks, registry]);
  }
  const programId = MPL_CORE_PROGRAM_ID as string;
  rpc.accounts.set(assetAddr, { owner: programId, data: withPlugins(baseAsset(wallet, { __kind: "Address", fields: [wallet] }, "Hero #1"), [
    { type: PluginType.Autograph, authority: { __kind: "Owner" }, plugin: { __kind: "Autograph", fields: [{ signatures: [{ address: other, message: "gm" }] }] } },
    { type: PluginType.FreezeDelegate, authority: { __kind: "Address", address: delegate }, plugin: { __kind: "FreezeDelegate", fields: [{ frozen: false }] } },
  ]) });
  rpc.accounts.set(collAddr, { owner: programId, data: getCollectionV1AccountDataSerializer().serialize({ key: Key.CollectionV1, updateAuthority: wallet, name: "My Coll", uri: "https://x.test/c.json", numMinted: 1, currentSize: 1 } as any) as any });
  rpc.accounts.set(asset2, { owner: programId, data: baseAsset(other, { __kind: "Collection", fields: [collAddr] }, "In Coll") as any });

  let pass = 0; const ok = (n: string) => { pass++; console.log("  ✓", n); };

  // ---- decode helper --------------------------------------------------------
  const decode = (prepared: any) => u.transactions.deserialize(Buffer.from(prepared.transaction, "base64"));
  const sigState = (tx: any) => tx.signatures.map((s: Uint8Array) => s.some((b) => b !== 0));
  const programs = (tx: any) => tx.message.instructions.map((ix: any) => tx.message.accounts[ix.programIndex]);
  const checkCore = (label: string, prepared: any, expectSigned: number) => {
    assert.equal(prepared.signer, wallet, label + " signer");
    const tx = decode(prepared);
    assert.ok(programs(tx).every((p: string) => p === programId), label + " programs " + programs(tx));
    assert.equal(tx.message.accounts[0], wallet, label + " fee payer is wallet");
    const s = sigState(tx);
    assert.equal(s[0], false, label + " wallet slot must be EMPTY (no server-side signing)");
    assert.equal(s.filter(Boolean).length, expectSigned, label + " pre-signed count");
    return tx;
  };

  // ---- reads ------------------------------------------------------------------
  const dto = await core.getAsset(assetAddr);
  assert.equal(dto.owner, wallet); assert.equal(dto.updateAuthority.type, "Address");
  const ag = dto.plugins.find((p: any) => p.name === "Autograph")!; assert.equal(ag.authority.type, "Owner"); assert.equal(ag.authority.resolved, wallet);
  assert.deepEqual((ag.data as any).signatures[0], { address: other, message: "gm" });
  const fd = dto.plugins.find((p: any) => p.name === "FreezeDelegate")!; assert.equal(fd.authority.resolved, delegate); assert.equal((fd.data as any).frozen, false);
  JSON.stringify(dto); ok("getAsset: owner/updateAuthority separate, plugin authorities resolved, JSON-safe");
  const dto2 = await core.getAsset(asset2);
  assert.equal(dto2.collection?.address, collAddr); assert.equal(dto2.collection?.name, "My Coll"); assert.equal(dto2.updateAuthority.type, "Collection"); assert.equal(dto2.owner, other);
  ok("getAsset: collection resolved (owner != collection update authority)");
  const owned = await core.listAssetsByOwner(wallet); assert.equal(owned.length, 1); assert.equal(owned[0].address, assetAddr); ok("listAssetsByOwner (gPA memcmp)");
  const col = await core.getCollection(collAddr); assert.equal(col.name, "My Coll"); assert.equal(col.updateAuthority, wallet); ok("getCollection");
  assert.equal((await core.listCollectionsByUpdateAuthority(wallet))[0].address, collAddr); ok("listCollectionsByUpdateAuthority");
  assert.equal((await core.listCollectionAssets(collAddr))[0].address, asset2); ok("listCollectionAssets");
  assert.equal((await core.getWalletBalance(wallet)).sol, 2.5); ok("getWalletBalance");

  // ---- tx builders: wallet never pre-signed; ephemeral keypairs pre-signed ------
  let p = await core.buildCreateAssetTx({ wallet, name: "N", uri: "https://x.test/n.json" });
  checkCore("create", p, 1); assert.ok(p.addresses!.asset); ok("create asset: asset keypair pre-signed, wallet empty");
  p = await core.buildCreateAssetTx({ wallet, name: "N", uri: "https://x.test/n.json", collection: collAddr });
  checkCore("create-in-collection", p, 1); ok("create asset in collection");
  checkCore("update", await core.buildUpdateAssetTx({ wallet, asset: assetAddr, name: "New" }), 0); ok("update asset");
  checkCore("update-coll-asset", await core.buildUpdateAssetTx({ wallet, asset: asset2, uri: "https://x.test/z.json" }), 0); ok("update asset in collection");
  checkCore("transfer", await core.buildTransferAssetTx({ wallet, asset: assetAddr, newOwner: other }), 0); ok("transfer");
  await assert.rejects(core.buildBurnAssetTx({ wallet, asset: assetAddr } as any), (e: any) => e.code === "CONFIRMATION_REQUIRED"); ok("burn refuses without confirm:true");
  checkCore("burn", await core.buildBurnAssetTx({ wallet, asset: assetAddr, confirm: true }), 0); ok("burn with confirm");
  p = await core.buildCreateCollectionTx({ wallet, name: "C", uri: "https://x.test/c.json" }); checkCore("create-coll", p, 1); ok("create collection");
  checkCore("update-coll", await core.buildUpdateCollectionTx({ wallet, collection: collAddr, name: "Renamed" }), 0); ok("update collection");

  // plugins
  checkCore("ag-enable", await core.buildEnableAutographTx({ wallet, asset: assetAddr }), 0);
  checkCore("ag-sign", await core.buildSignAutographTx({ wallet, asset: assetAddr, message: "hi" }), 0);
  checkCore("ag-remove", await core.buildRemoveAutographTx({ wallet, asset: assetAddr, signer: other }), 0);
  await assert.rejects(core.buildRemoveAutographTx({ wallet, asset: assetAddr, signer: delegate }), (e: any) => e.code === "NOT_FOUND");
  ok("autograph enable/sign/remove");
  checkCore("td-add", await core.buildAddTransferDelegateTx({ wallet, asset: assetAddr, delegate }), 0);
  checkCore("td-approve", await core.buildApproveTransferDelegateTx({ wallet, asset: assetAddr, delegate }), 0);
  checkCore("td-revoke", await core.buildRevokeTransferDelegateTx({ wallet, asset: assetAddr }), 0);
  checkCore("td-transfer", await core.buildDelegateTransferTx({ wallet, asset: asset2, newOwner: wallet }), 0);
  ok("transfer delegate add/approve/revoke/transfer (incl. collection asset)");
  checkCore("fd-add", await core.buildAddFreezeDelegateTx({ wallet, asset: assetAddr, delegate, frozen: false }), 0);
  checkCore("fd-approve", await core.buildApproveFreezeDelegateTx({ wallet, asset: assetAddr, delegate }), 0);
  checkCore("fd-freeze", await core.buildFreezeAssetTx({ wallet, asset: assetAddr }), 0);
  checkCore("fd-thaw", await core.buildThawAssetTx({ wallet, asset: assetAddr }), 0);
  checkCore("fd-revoke", await core.buildRevokeFreezeDelegateTx({ wallet, asset: assetAddr }), 0);
  ok("freeze delegate add/approve/freeze/thaw/revoke");
  checkCore("bd-add", await core.buildAddBurnDelegateTx({ wallet, asset: assetAddr, delegate }), 0);
  checkCore("bd-approve", await core.buildApproveBurnDelegateTx({ wallet, asset: assetAddr, delegate }), 0);
  checkCore("bd-revoke", await core.buildRevokeBurnDelegateTx({ wallet, asset: assetAddr }), 0);
  await assert.rejects(core.buildDelegateBurnTx({ wallet, asset: assetAddr, confirm: false }), (e: any) => e.code === "CONFIRMATION_REQUIRED");
  checkCore("bd-burn", await core.buildDelegateBurnTx({ wallet, asset: assetAddr, confirm: true }), 0);
  ok("burn delegate add/approve/revoke/burn (+confirmation guard)");
  p = await core.buildCreateWithPermanentFreezeExecuteTx({ wallet, name: "FE", uri: "https://x.test/f.json", frozen: true }); checkCore("fe-create", p, 1);
  checkCore("fe-add", await core.buildAddFreezeExecuteTx({ wallet, asset: assetAddr, frozen: false }), 0);
  checkCore("fe-set", await core.buildSetFreezeExecuteTx({ wallet, asset: assetAddr, frozen: true, kind: "FreezeExecute" }), 0);
  checkCore("fe-set-perm", await core.buildSetFreezeExecuteTx({ wallet, asset: assetAddr, frozen: false, kind: "PermanentFreezeExecute" }), 0);
  const ex = await core.buildExecuteTransferSolTx({ wallet, asset: assetAddr, recipient: wallet, lamports: 1000 }); checkCore("fe-exec", ex, 0);
  ok("freeze execute create-permanent/add/set/execute");

  // ---- validation ------------------------------------------------------------
  const bad = async (fn: () => Promise<any>, code: string, label: string) => { await assert.rejects(fn, (e: any) => e.code === code, label); };
  await bad(() => core.buildTransferAssetTx({ wallet: "not-a-key", asset: assetAddr, newOwner: other }), "INVALID_PUBLIC_KEY", "bad wallet");
  await bad(() => core.buildTransferAssetTx({ wallet, asset: assetAddr, newOwner: "123" }), "INVALID_PUBLIC_KEY", "bad newOwner");
  await bad(() => core.buildCreateAssetTx({ wallet, name: "", uri: "https://a.b" }), "INVALID_PARAMS", "empty name");
  await bad(() => core.buildCreateAssetTx({ wallet, name: "x", uri: "ftp://a.b" }), "INVALID_PARAMS", "bad uri");
  await bad(() => core.buildUpdateAssetTx({ wallet, asset: assetAddr }), "INVALID_PARAMS", "update nothing");
  await bad(() => core.getAsset(kp().publicKey), "NOT_FOUND", "missing account");
  await bad(() => core.buildExecuteTransferSolTx({ wallet, asset: assetAddr, recipient: wallet, lamports: 0 }), "INVALID_PARAMS", "lamports 0");
  ok("validation + structured errors");

  // ---- relay: sign as Phantom would, then send --------------------------------
  const signer = createSignerFromKeypair(u, walletKp);
  const signedAs = async (prepared: any) => Buffer.from(u.transactions.serialize(await signer.signTransaction(decode(prepared)))).toString("base64");
  // unsigned -> rejected
  await bad(async () => core.sendSignedTransaction({ transaction: (await core.buildTransferAssetTx({ wallet, asset: assetAddr, newOwner: other })).transaction }), "NOT_SIGNED", "unsigned rejected");
  const transferPrep = await core.buildTransferAssetTx({ wallet, asset: assetAddr, newOwner: other });
  const res = await core.sendSignedTransaction({ transaction: await signedAs(transferPrep), lastValidBlockHeight: transferPrep.lastValidBlockHeight });
  assert.ok(res.signature && res.explorerUrl.includes("cluster=devnet")); assert.equal(rpc.sent.length, 1); ok("relay: wallet-signed tx accepted, signature + devnet explorer link returned");
  const createPrep = await core.buildCreateAssetTx({ wallet, name: "N", uri: "https://x.test/n.json" });
  const r2 = await core.sendSignedTransaction({ transaction: await signedAs(createPrep) }); assert.ok(r2.signature); ok("relay: create tx (2 signatures: asset keypair + wallet)");
  // foreign program rejected
  const { transactionBuilder } = await import("@metaplex-foundation/umi");
  const evil = transactionBuilder().add({ instruction: { programId: publicKey("Stake11111111111111111111111111111111111111"), keys: [], data: new Uint8Array() }, signers: [signer], bytesCreatedOnChain: 0 });
  const evilTx = await evil.setBlockhash({ blockhash: base58.deserialize(new Uint8Array(32).fill(7))[0], lastValidBlockHeight: 5000 }).setFeePayer(signer).useLegacyVersion().buildAndSign({ ...u, payer: signer } as any);
  await bad(() => core.sendSignedTransaction({ transaction: Buffer.from(u.transactions.serialize(evilTx)).toString("base64") }), "PROGRAM_NOT_ALLOWED", "foreign program");
  ok("relay: non-Core programs rejected");

  console.log(`\nALL ${pass} CHECK GROUPS PASSED`);
  rpc.close(); process.exit(0);
})().catch((e) => { console.error("FAILED:", e); process.exit(1); });
