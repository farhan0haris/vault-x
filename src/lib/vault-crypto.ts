// Versioned authenticated encryption. No key or master password is persisted.
export const ITERATIONS=600000;
const encoder=new TextEncoder();
const decoder=new TextDecoder("utf-8",{fatal:true});
export type Envelope={v:1;iv:string;ciphertext:string};
export function encode(bytes:Uint8Array){return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""));}
export function decode(value:string){return Uint8Array.from(atob(value),c=>c.charCodeAt(0));}
export function newSalt(){return encode(crypto.getRandomValues(new Uint8Array(16)));}
export async function deriveKey(password:string,salt:string){
 const bytes=decode(salt);if(bytes.length!==16)throw new Error("Invalid vault salt");
 const material=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",salt:bytes,iterations:ITERATIONS,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
export async function seal(key:CryptoKey,data:unknown,context:string):Promise<Envelope>{
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encoder.encode(context),tagLength:128},key,encoder.encode(JSON.stringify(data)));
 return {v:1,iv:encode(iv),ciphertext:encode(new Uint8Array(encrypted))};
}
export async function open(key:CryptoKey,envelope:Envelope,context:string):Promise<unknown>{
 if(envelope.v!==1)throw new Error("Unsupported encryption version");
 const iv=decode(envelope.iv);if(iv.length!==12)throw new Error("Invalid nonce");
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:encoder.encode(context),tagLength:128},key,decode(envelope.ciphertext));
 return JSON.parse(decoder.decode(plain));
}
export const recordContext=(uid:string,id:string)=>"vaultx:item:v1:"+uid+":"+id;
