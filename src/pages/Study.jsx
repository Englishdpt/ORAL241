import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase, callFunction } from "../lib/supabase";
import { useAuth } from "../lib/auth.jsx";
import Practice from "../components/Practice.jsx";
import Quiz from "../components/Quiz.jsx";
import { METHOD, IMAGE_METHOD } from "../lib/method";

const TEXT_TABS = [["text","📖 Texte"],["analysis","🧠 Analyse"],["vocab","🔤 Mots"],["grammar","✏️ Grammaire"]];
const IMAGE_TABS = [["text","🖼️ Document"],["analysis","🧠 Commentaire"],["vocab","🔤 Expressions"],["grammar","✏️ Structures"]];
const IMAGE_ANALYSIS_VERSION = "bac-a2-b2-v3";
const TEXT_ANALYSIS_VERSION = "text-a2-b1-v3";
export default function Study() {
  const { id } = useParams();
  const [text,setText]=useState(null),[exos,setExos]=useState([]),[tab,setTab]=useState("text");
  const {session}=useAuth();const [gen,setGen]=useState("");const started=useRef(false);
  const load=useCallback(async()=>{
    const [{data:t},{data:e}]=await Promise.all([supabase.from("texts").select("*").eq("id",id).maybeSingle(),supabase.from("exercises").select("*").eq("text_id",id)]);
    setText(t||false);setExos(e||[]);return t;
  },[id]);
  useEffect(()=>{started.current=false;load();},[load]);
  const isImage=text?.kind==="image";
  const generate=useCallback(async()=>{
    setGen("busy");
    try{await callFunction(isImage?"analyze-image":"analyze-text",{textId:id},session.access_token);await load();setGen("");}
    catch(e){setGen(e.message||"Analysis failed.");}
  },[id,session,load,isImage]);
  useEffect(()=>{
    const needsImageUpdate=text?.kind==="image"&&(text.analysis_version!==IMAGE_ANALYSIS_VERSION||!Array.isArray(text.analysis)||text.analysis.length!==5);
    const hasTextAnalysis=Array.isArray(text?.analysis)&&text.analysis.length===5;
    const needsTextAnalysis=text?.kind!=="image"&&(!hasTextAnalysis||(text?.source_layout!=="unknown"&&text?.analysis_version!==TEXT_ANALYSIS_VERSION));
    if(text&&text!==false&&text.owner_id===session?.user?.id&&(needsImageUpdate||needsTextAnalysis)&&!started.current){
      started.current=true;generate();
    }
  },[text,session,generate]);
  const analysisText=useMemo(()=> (text?.analysis||[]).map(s=>s.structure&&s.summary?`Text structure. ${text?.source_layout==="visual-lines"?s.structure:"The original visual line layout is unavailable. Re-import the original PDF or a clear photo to get reliable line references."} Summary proper. ${s.summary}`:`${(s.title||"").replace(/^\d+\.\s*/,"")}. ${s.content||""}`).join(" "),[text]);
  if(text===null)return <p className="muted center">Chargement…</p>;
  if(text===false)return <p className="center">Document not found. <Link to="/">Back</Link></p>;
  const tabs=isImage?IMAGE_TABS:TEXT_TABS;
  const quiz=(kind)=>exos.filter(e=>e.kind===kind);
  return (
    <>
      <Link to="/" className="link">← My documents</Link><h2>{text.title}</h2>
      {isImage&&<p className="hint">BAC oral practice · {({photograph:"Photograph",cartoon:"Cartoon / drawing",advert:"Advertisement",cover:"Magazine cover / front page",other:"Iconographic document"})[text.doc_type]||"Iconographic document"} · A2–B2 English</p>}
      <div className="tabs">{tabs.map(([k,l])=><button key={k} className={tab===k?"on":""} onClick={()=>setTab(k)}>{l}</button>)}</div>
      {tab==="text"&&(isImage?<div className="card"><img src={text.image} alt={text.title||"Iconographic document"} style={{display:"block",width:"100%",maxHeight:560,objectFit:"contain",borderRadius:12}}/><p className="hint">Look carefully. First, say only what you can see.</p></div>:<Practice key="text" textId={id} mode="text" content={text.body}/>)}
      {tab==="analysis"&&(
        <>
          {Array.isArray(text.analysis)&&text.analysis.length===5 ? (
            <>
              {isImage&&gen==="busy"&&text.analysis_version!==IMAGE_ANALYSIS_VERSION&&<p className="muted">Updating the commentary. Your saved analysis remains available below.</p>}
              {(text.analysis||[]).map((s,i)=><div className="card" key={i}><h4>{s.title}</h4>{s.structure&&s.summary?<><h5>Text structure</h5><p>{text.source_layout==="visual-lines"?s.structure:"The original page line layout was not preserved in this document. Re-import the original PDF or a clear photo to get reliable BAC line references."}</p><h5>Summary proper</h5><p>{s.summary}</p></>:<p>{s.content}</p>}</div>)}
              {analysisText&&<><h3>Practise your {isImage?"commentary":"analysis"}</h3><Practice key="analysis" textId={id} mode="analysis" content={analysisText}/></>}
              {gen&&gen!=="busy"&&<div className="card"><p className="muted">The saved analysis is still available, but its update failed: {gen}</p><button onClick={generate}>🔄 Retry update</button></div>}
            </>
          ) : (
            <div className="card">
              {gen==="busy"
                ? <p className="busy"><span className="spinner"/>{isImage?"Preparing your BAC commentary…":"Analysing the text…"}</p>
                : gen
                  ? <><p className="muted">{gen}</p><button onClick={generate}>🔄 Try again</button></>
                  : <><p className="busy"><span className="spinner"/>{isImage?"Preparing your BAC commentary…":"Preparing your text analysis…"}</p><button onClick={generate}>🔄 Try again</button></>}
            </div>
          )}
          <details className="card method">
            <summary>📋 View {isImage?"the official BAC image method":"the BAC text method"} · 5 steps</summary>
            {(isImage?IMAGE_METHOD:METHOD).map(m=><div key={m.title}><h4>{m.title}</h4><ul>{m.items.map((it,k)=><li key={k}>{it}</li>)}</ul></div>)}
          </details>
        </>
      )}
      {tab==="vocab"&&<>{(text.vocabulary||[]).map((v,i)=><div className="card" key={i}><strong>{v.word}</strong> — {v.meaning}<br/><em className="muted">{v.example}</em></div>)}{quiz("vocab").map(e=><Quiz key={e.id} textId={id} kind="vocab" title={e.title} items={e.items}/>)}{!(text.vocabulary||[]).length&&!quiz("vocab").length&&<p className="muted">Useful words will appear after analysis.</p>}</>}
      {tab==="grammar"&&<>{(text.grammar_tips||[]).map((g,i)=><div className="card" key={i}><h4>💡 {g.title}</h4><p>{g.content}</p></div>)}{quiz("grammar").map(e=><Quiz key={e.id} textId={id} kind="grammar" title={e.title} items={e.items}/>)}{!(text.grammar_tips||[]).length&&!quiz("grammar").length&&<p className="muted">Grammar tips will appear after analysis.</p>}</>}
    </>
  );
}
