const {test,before}=require("node:test");
const assert=require("node:assert/strict");
const {deriveKey,newSalt,seal,open,recordContext,decode,encode,ITERATIONS}=require("../.test-build/vault-crypto.js");
const {readVaultItem}=require("../.test-build/vault-records.js");
let key,wrong,salt;
before(async()=>{salt=newSalt();key=await deriveKey("test-only master passphrase",salt);wrong=await deriveKey("incorrect master passphrase",salt);});
test("key derivation uses nonextractable AES-256 key and 600k iterations",async()=>{
 assert.equal(ITERATIONS,600000);assert.equal(decode(salt).length,16);assert.notEqual(newSalt(),salt);
 assert.equal(key.algorithm.name,"AES-GCM");assert.equal(key.algorithm.length,256);assert.equal(key.extractable,false);
 await assert.rejects(crypto.subtle.exportKey("raw",key));
});
test("encrypted record round-trip, independent random nonces and no plaintext fields",async()=>{
 const ctx=recordContext("alice","item1");const payload={type:"login",title:"Dummy",password:"test-secret-only",username:"demo"};
 const a=await seal(key,payload,ctx),b=await seal(key,payload,ctx);
 assert.deepEqual(Object.keys(a).sort(),["ciphertext","iv","v"]);assert.equal(decode(a.iv).length,12);
 assert.notEqual(a.iv,b.iv);assert.notEqual(a.ciphertext,b.ciphertext);assert.ok(!JSON.stringify(a).includes(payload.password));
 assert.deepEqual(await open(key,a,ctx),payload);
 const same=await deriveKey("test-only master passphrase",salt);assert.deepEqual(await open(same,a,ctx),payload);
});
test("reject wrong key, changed context, nonce and ciphertext",async()=>{
 const ctx=recordContext("alice","item1");const e=await seal(key,{secret:"dummy"},ctx);
 await assert.rejects(open(wrong,e,ctx));await assert.rejects(open(key,e,recordContext("bob","item1")));await assert.rejects(open(key,e,recordContext("alice","item2")));
 const bytes=decode(e.ciphertext);bytes[0]^=1;await assert.rejects(open(key,{...e,ciphertext:encode(bytes)},ctx));
 await assert.rejects(open(key,{...e,iv:encode(new Uint8Array(12))},ctx));await assert.rejects(open(key,{...e,v:2},ctx));
});
test("decrypt records, enforce metadata, reject legacy and malformed payload",async()=>{
 const ctx=recordContext("alice","item1");const envelope=await seal(key,{type:"note",title:"Test",content:"private",id:"fake",isTrash:true},ctx);
 const item=await readVaultItem(key,"alice","item1",{envelope,createdAt:123,isTrash:false,isFavorite:true});
 assert.equal(item.id,"item1");assert.equal(item.isTrash,false);assert.equal(item.isFavorite,true);assert.equal(item.content,"private");
 await assert.rejects(readVaultItem(key,"alice","item1",{title:"Legacy",password:"dummy"}));
 await assert.rejects(readVaultItem(key,"alice","item1",{envelope:await seal(key,{type:"other",title:"bad"},ctx)}));
});
