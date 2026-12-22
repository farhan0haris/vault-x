"use client";
import {createContext,useContext,useEffect,useState,useCallback,useRef,type ReactNode} from "react";
import {doc,getDoc,runTransaction} from "firebase/firestore";
import {db} from "@/lib/firebase";
import {useAuth} from "./AuthProvider";
import {deriveKey,newSalt,seal,open,type Envelope} from "@/lib/vault-crypto";
const Context=createContext<{key:CryptoKey;lock:()=>void}|null>(null);
export function useVault(){const value=useContext(Context);if(!value)throw new Error("Vault is locked");return value;}
type Config={salt:string;check:Envelope};
const TIMEOUT=5*60*1000;
export function VaultProvider({children}:{children:ReactNode}){
 const {user}=useAuth();
 const [session,setSession]=useState<{uid:string;key:CryptoKey}|null>(null);
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [config,setConfig]=useState<Config|null>(null);
 const [loadedUid,setLoadedUid]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const generation=useRef(0);
 const uid=user?.uid;
 const key=session?.uid===uid?session?.key:null;
 const lock=useCallback(()=>{generation.current++;setSession(null);setPassword("");setConfirm("");},[]);
 useEffect(()=>{
  if(!uid)return;
  let cancelled=false;
  getDoc(doc(db,"vaultConfig",uid)).then(s=>{if(!cancelled){setConfig(s.exists()?s.data() as Config:null);setLoadedUid(uid);setError("");}}).catch(()=>{if(!cancelled)setError("Cannot load vault configuration. Reload to retry.");});
  return()=>{cancelled=true;generation.current++;};
 },[uid]);
 useEffect(()=>{
  if(!key)return;
  let timer:ReturnType<typeof setTimeout>;
  const reset=()=>{clearTimeout(timer);timer=setTimeout(lock,TIMEOUT);};
  const visibility=()=>{if(document.hidden)lock();};
  reset();window.addEventListener("pointerdown",reset);window.addEventListener("keydown",reset);document.addEventListener("visibilitychange",visibility);
  return()=>{clearTimeout(timer);window.removeEventListener("pointerdown",reset);window.removeEventListener("keydown",reset);document.removeEventListener("visibilitychange",visibility);};
 },[key,lock]);
 async function unlock(e:React.FormEvent){
  e.preventDefault();if(!uid||loadedUid!==uid||busy)return;
  const attempt=++generation.current;setBusy(true);setError("");
  try{
   if(!config&&(password.length<12||password!==confirm))throw new Error("Use at least 12 characters and confirm your master password.");
   const salt=config?.salt??newSalt();const derived=await deriveKey(password,salt);
   const context="vaultx:check:v1:"+uid;
   if(config){if(await open(derived,config.check,context)!=="vaultx-unlock")throw new Error("Incorrect master password.");}
   else{
    const next={salt,check:await seal(derived,"vaultx-unlock",context)};
    await runTransaction(db,async tx=>{const ref=doc(db,"vaultConfig",uid);const existing=await tx.get(ref);if(existing.exists())throw new Error("Vault was initialized elsewhere. Reload.");tx.set(ref,next);});
    setConfig(next);
   }
   if(generation.current===attempt)setSession({uid,key:derived});
  }catch{setError("Unable to unlock or initialize the vault. Check your master password and connection.");}
  finally{setBusy(false);setPassword("");setConfirm("");}
 }
 if(!user)return null;
 if(key)return <Context.Provider value={{key,lock}}><div className="fixed bottom-4 right-4 z-40"><button className="rounded-full border border-border bg-background px-4 py-2 text-sm shadow-lg" onClick={lock}>Lock vault</button></div>{children}</Context.Provider>;
 return <div className="flex min-h-screen items-center justify-center bg-background p-6"><form onSubmit={unlock} className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-8">
 <h1 className="text-2xl font-bold">{loadedUid!==uid?"Loading vault":config?"Unlock VaultX":"Create master password"}</h1>
 <p className="text-sm text-muted-foreground">Your master password is separate from Google sign-in. It cannot be recovered. Use test credentials only until security verification is complete.</p>
 <label className="block text-sm">Master password<input className="mt-2 w-full rounded border border-border bg-background p-3" type="password" autoComplete={config?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} required maxLength={1024}/></label>
 {!config&&<label className="block text-sm">Confirm master password<input className="mt-2 w-full rounded border border-border bg-background p-3" type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required maxLength={1024}/></label>}
 {error&&<p role="alert" className="text-sm text-red-500">{error}</p>}
 <button className="w-full rounded bg-primary p-3 text-primary-foreground" disabled={busy||loadedUid!==uid}>{busy?"Working…":config?"Unlock":"Create vault"}</button>
 </form></div>;
}
