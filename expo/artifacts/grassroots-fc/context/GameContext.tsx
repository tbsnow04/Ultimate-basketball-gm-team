import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameState } from '@/game/types';
import { createGame } from '@/game/game';
import { BACKUP_KEY, parseSave, SAVE_KEY } from '@/game/save';

interface GameContextValue {
  game:GameState|null; ready:boolean; error:string|null; saveStatus:string;
  act:(change:(game:GameState)=>void)=>boolean; retryLoad:()=>void;
  retrySave:()=>void; newGame:()=>void; restoreBackup:()=>void; clearError:()=>void;
}
const Context=createContext<GameContextValue|null>(null);
export function GameProvider({children}:{children:React.ReactNode}) {
  const [game,setGame]=useState<GameState|null>(null);
  const [ready,setReady]=useState(false),[error,setError]=useState<string|null>(null),[saveStatus,setSaveStatus]=useState('Loading save…');
  const current=useRef<GameState|null>(null),queue=useRef<Promise<void>>(Promise.resolve());
  const save=(value:GameState) => {
    const serialized=JSON.stringify(value);
    setSaveStatus('Saving…');
    queue.current=queue.current.then(async()=>{
      const previous=await AsyncStorage.getItem(SAVE_KEY);
      if(previous) {
        // Only retain a validated previous save as the recovery copy.
        try {parseSave(previous);await AsyncStorage.setItem(BACKUP_KEY,previous);} catch {}
      }
      await AsyncStorage.setItem(SAVE_KEY,serialized);
      setSaveStatus('Saved on this device');
    }).catch(()=>{
      setSaveStatus('Not saved — retry');
      setError('Could not save to this device. Your current session is still available; retry saving before closing.');
    });
  };
  const install=(value:GameState) => {current.current=value;setGame(value);setReady(true);};
  const load=async() => {
    setError(null);setReady(false);
    try {
      await queue.current;
      const raw=await AsyncStorage.getItem(SAVE_KEY);
      const value=raw?parseSave(raw):createGame();
      install(value);
      if(!raw) save(value); else setSaveStatus('Saved on this device');
    } catch(e) {setError(e instanceof Error?e.message:'Unable to load your save.');setSaveStatus('Save not loaded');}
  };
  useEffect(()=>{void load();},[]);
  const act=(change:(game:GameState)=>void) => {
    if(!current.current||!ready) return false;
    try {
      const next:GameState=JSON.parse(JSON.stringify(current.current));
      change(next);install(next);setError(null);save(next);return true;
    } catch(e) {setError(e instanceof Error?e.message:'The action could not be completed.');return false;}
  };
  const restoreBackup=async() => {
    try {
      await queue.current;
      const raw=await AsyncStorage.getItem(BACKUP_KEY);
      if(!raw) throw new Error('No recovery save is available.');
      const value=parseSave(raw);
      install(value);setError(null);save(value);
    } catch(e) {setError(e instanceof Error?e.message:'Could not restore the recovery save.');}
  };
  return <Context.Provider value={{
    game,ready,error,saveStatus,act,retryLoad:()=>{void load();},
    retrySave:()=>{if(current.current) save(current.current);},
    newGame:()=>{const value=createGame();install(value);setError(null);save(value);},
    restoreBackup:()=>{void restoreBackup();},clearError:()=>setError(null),
  }}>{children}</Context.Provider>;
}
export function useGame() {
  const value=useContext(Context);
  if(!value) throw new Error('GameProvider is missing.');
  return value;
}
