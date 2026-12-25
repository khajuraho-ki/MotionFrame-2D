import { useEffect, useMemo, useState } from 'react';
import { StudioView } from './voice-clone/StudioView';
import { ProfilesView } from './voice-clone/ProfilesView';
import { BoothView } from './voice-clone/BoothView';
import { ExportsView } from './voice-clone/ExportsView';
import { deleteExportRecord, deleteVoiceProfile, getAllExports, getAllVoiceProfiles, saveExportRecord, saveVoiceProfile } from '../engine/svaraVoice/db';
import { DEFAULT_SCRIPT_HINGLISH } from '../engine/svaraVoice/i18n';
import type { ExportRecord, Locale, MasteringSettings, VoiceProfile } from '../engine/svaraVoice/studio';
import { saveClonedVoice } from '../engine/voiceCloneStore';

interface Props { sceneId: string; onApply: (durationSec: number, text: string) => void; }
type Tab = 'studio' | 'profiles' | 'booth' | 'exports';
const DEFAULT_MASTERING: MasteringSettings = { pitchSemitones: 0, speedRate: 1, eqPreset: 'youtube', warmthGainDb: 0, presenceGainDb: 0, highPassHz: 95, pauseBetweenLinesMs: 350, normalizeAudio: true, trimSilence: true, compressVoice: true };
const TABS: Array<{id:Tab;label:string}> = [{id:'studio',label:'क्लोन स्टूडियो'},{id:'profiles',label:'मेरी आवाज़ें'},{id:'booth',label:'रिकॉर्डिंग बूथ'},{id:'exports',label:'ऑडियो फ़ाइलें'}];

export function VoiceClonerPanel({ sceneId, onApply }: Props) {
 const locale: Locale = 'hinglish';
 const initial = useMemo(()=>({script:DEFAULT_SCRIPT_HINGLISH,mastering:DEFAULT_MASTERING}),[]);
 const [tab,setTab]=useState<Tab>('studio');
 const [script,setScript]=useState(initial.script);
 const [mastering,setMastering]=useState<MasteringSettings>(initial.mastering);
 const [profiles,setProfiles]=useState<VoiceProfile[]>([]);
 const [exportsList,setExportsList]=useState<ExportRecord[]>([]);
 const [activeProfileId,setActiveProfileId]=useState<string|null>(null);
 const [hydrated,setHydrated]=useState(false);
 useEffect(()=>{
  let live=true;
  Promise.all([getAllVoiceProfiles(),getAllExports()]).then(([p,e])=>{
   if(!live)return; setProfiles(p);setExportsList(e);
   setActiveProfileId(cur=>cur&&p.some(x=>x.id===cur)?cur:p[0]?.id||null);
  }).catch(err=>console.error('Voice database load failed',err)).finally(()=>{if(live)setHydrated(true)});
  return()=>{live=false};
 },[]);
 const activeProfile=useMemo(()=>profiles.find(p=>p.id===activeProfileId)||null,[profiles,activeProfileId]);
 const handleSaveProfile=async(profile:VoiceProfile)=>{await saveVoiceProfile(profile);setProfiles(cur=>[profile,...cur.filter(p=>p.id!==profile.id)]);setActiveProfileId(profile.id)};
 const handleDeleteProfile=async(id:string)=>{await deleteVoiceProfile(id);setProfiles(cur=>{const next=cur.filter(p=>p.id!==id);if(activeProfileId===id)setActiveProfileId(next[0]?.id||null);return next})};
 const handleSaveExport=async(record:ExportRecord)=>{await saveExportRecord(record);setExportsList(cur=>[record,...cur.filter(x=>x.id!==record.id)])};
 const handleDeleteExport=async(id:string)=>{await deleteExportRecord(id);setExportsList(cur=>cur.filter(x=>x.id!==id))};
 const applyVoice=async(duration:number,text:string,blob:Blob)=>{await saveClonedVoice(sceneId,blob,duration);onApply(duration,text)};
 return <div className="max-h-[72vh] space-y-3 overflow-y-auto rounded-xl border border-white/10 bg-[#0B0D12] p-3 text-white">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-sm font-bold text-white">Svara Studio · Hindi Voice Cloner</div><div className="text-[10px] text-slate-400">पूरा क्लोनिंग स्टूडियो · मोबाइल पर बिना मॉडल डाउनलोड</div></div><span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-[9px] font-semibold text-emerald-300">Hindi only</span></div>
  <nav className="flex gap-1 overflow-x-auto border-b border-white/10 pb-2" aria-label="Voice Cloner sections">{TABS.map(item=><button key={item.id} type="button" onClick={()=>setTab(item.id)} className={`shrink-0 rounded-md px-2.5 py-2 text-[10px] font-semibold transition-colors ${tab===item.id?'bg-[#FF5A36] text-white':'bg-white/5 text-slate-300 hover:bg-white/10'}`}>{item.label}</button>)}</nav>
  {!hydrated?<div className="space-y-2 py-5"><div className="h-5 animate-pulse rounded bg-white/10"/><div className="h-28 animate-pulse rounded bg-white/10"/><p className="text-center text-xs text-slate-400">Voice profiles लोड हो रही हैं…</p></div>:<>
   {tab==='studio'&&<StudioView locale={locale} script={script} onChangeScript={setScript} profiles={profiles} activeProfile={activeProfile} onSelectProfile={setActiveProfileId} onQuickSaveProfile={handleSaveProfile} mastering={mastering} onChangeMastering={setMastering} onOpenProfiles={()=>setTab('profiles')} onOpenBooth={()=>setTab('booth')} onSaveExport={handleSaveExport} onApplyClonedVoice={(d,t,b)=>{void applyVoice(d,t,b)}}/>}
   {tab==='profiles'&&<ProfilesView locale={locale} profiles={profiles} activeProfileId={activeProfileId} onSelectProfile={id=>{setActiveProfileId(id);setTab('studio')}} onSaveProfile={handleSaveProfile} onDeleteProfile={handleDeleteProfile}/>}
   {tab==='booth'&&<BoothView locale={locale} script={script} activeProfile={activeProfile} mastering={mastering} onSaveExport={handleSaveExport}/>}
   {tab==='exports'&&<ExportsView locale={locale} exportsList={exportsList} onDeleteExport={handleDeleteExport} onOpenBooth={()=>setTab('booth')}/>}
  </>}
 </div>;
}
