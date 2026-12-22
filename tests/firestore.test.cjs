const {test,before,after}=require("node:test");
const fs=require("node:fs");
const {initializeTestEnvironment,assertFails,assertSucceeds}=require("@firebase/rules-unit-testing");
const {doc,setDoc,getDoc,updateDoc,deleteDoc,collection,query,where,getDocs}=require("firebase/firestore");
let env,alice,bob,anon;
const envelope={v:1,iv:"AAAAAAAAAAAAAAAA",ciphertext:"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"};
const item={userId:"alice",envelope,createdAt:123,isFavorite:false,isTrash:false};
before(async()=>{env=await initializeTestEnvironment({projectId:"demo-vaultx",firestore:{rules:fs.readFileSync("firestore.rules","utf8")}});alice=env.authenticatedContext("alice").firestore();bob=env.authenticatedContext("bob").firestore();anon=env.unauthenticatedContext().firestore();});
after(async()=>{if(env)await env.cleanup();});
test("owner may create/read/query/update/delete encrypted item; others cannot",async()=>{
 const a=doc(alice,"vaultItems","one"),b=doc(bob,"vaultItems","one"),n=doc(anon,"vaultItems","one");
 await assertSucceeds(setDoc(a,item));await assertSucceeds(getDoc(a));await assertSucceeds(getDocs(query(collection(alice,"vaultItems"),where("userId","==","alice"))));
 await assertFails(getDoc(b));await assertFails(getDoc(n));await assertFails(updateDoc(b,{isFavorite:true}));await assertFails(deleteDoc(b));
 await assertFails(updateDoc(a,{userId:"bob"}));await assertFails(updateDoc(a,{createdAt:456}));await assertFails(updateDoc(a,{password:"plaintext"}));
 await assertSucceeds(updateDoc(a,{isFavorite:true}));await assertSucceeds(deleteDoc(a));
});
test("reject plaintext and malformed or foreign records",async()=>{
 await assertFails(setDoc(doc(alice,"vaultItems","legacy"),{userId:"alice",title:"test",password:"dummy"}));
 await assertFails(setDoc(doc(bob,"vaultItems","foreign"),item));
 await assertFails(setDoc(doc(alice,"vaultItems","bad"),{...item,envelope:{...envelope,iv:"short"}}));
 await assertFails(setDoc(doc(alice,"vaultItems","extra"),{...item,title:"plaintext"}));
});
test("vault config is owner-only and immutable",async()=>{
 const a=doc(alice,"vaultConfig","alice"),b=doc(bob,"vaultConfig","alice");
 await assertFails(setDoc(b,{salt:"AAAAAAAAAAAAAAAAAAAAAA==",check:envelope}));
 await assertSucceeds(setDoc(a,{salt:"AAAAAAAAAAAAAAAAAAAAAA==",check:envelope}));
 await assertSucceeds(getDoc(a));await assertFails(getDoc(b));await assertFails(updateDoc(a,{salt:"BBBBBBBBBBBBBBBBBBBBBB=="}));await assertFails(deleteDoc(a));
});
