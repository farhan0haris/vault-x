import {open,recordContext,type Envelope} from "./vault-crypto";
export type VaultItem={id:string;type:"login"|"card"|"note";title:string;username?:string;password?:string;cardholder?:string;cardNumber?:string;exp?:string;content?:string;isFavorite:boolean;isTrash:boolean;createdAt:number};
export async function readVaultItem(key:CryptoKey,uid:string,id:string,data:Record<string,unknown>):Promise<VaultItem>{
 if(!data.envelope)throw new Error("Legacy record requires migration");
 const payload=await open(key,data.envelope as Envelope,recordContext(uid,id)) as Partial<VaultItem>;
 if(!payload||typeof payload.title!=="string"||!["login","card","note"].includes(payload.type??""))throw new Error("Invalid record");
 return {...payload,id,isFavorite:data.isFavorite===true,isTrash:data.isTrash===true,createdAt:typeof data.createdAt==="number"?data.createdAt:0} as VaultItem;
}
