import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase, callFunction } from "../lib/supabase";
import { useAuth } from "../lib/auth.jsx";
import Practice from "../components/Practice.jsx";
import Quiz from "../components/Quiz.jsx";
import { METHOD, IMAGE_METHOD } from "../lib/method";

const TEXT_TABS = [["text","📖 Texte"],["analysis","🧠 Analyse"],["vocab","🔤 Mots"],["grammar","✏️ Grammaire"]];
const IMAGE_TABS = [["text","🖼️ Document"],["analysis","🧠 Commentaire"],["vocab","🔤 Expressions"],["grammar","✏️ Structures"]];
export default function Study() {
  const { id } = useParams();
  const [text,setText]=useState(null),[exos,setExos]=useState([]),[tab,setTab]=useState("text");
  const {session}=useAuth();const [gen,setGen]=useState("");const started=useRef(false);
  const load=useCallback(async()=>{
    const [{data:t},{data:e}]=await Promise.all([
      supabase.from("texts").select("*").eq("id",id).maybeSingle(),
      supabase.from("exercises").select("*").eq("text_id",id)
    ]);
    setText(t||false);setExos(e||[]);return t;
  },[id]);
  useEffect(()=>{started.current=false;load();},[load]);
  const isImage=text?.kind==="image";
  const generate=useCallback(async()=>{
    setGen("busy");
    try{await callFunction(isImage?"analyze-image":"analyze-text",{textId:id},session.access_token);await load();setGen("");}
    catch(e){setGen(e.message||"Échec de l’analyse.");}
  },[id,session,load,isImage]);
  useEffect(()=>{
    if(text&&text.owner_id===session?.user?.id&&(!Array.isArray(text.analysis)||text.analysis.length===0)&&!started.current){
      started.current=true;generate();
    }
  },[text,session,generate]);
  const analysisText=useMemo(()=> (text?.analysis||[]).map(s=>`${(s.title||"").replace(/^\d+\.\s*/,"")}. ${s.content}`).join(" "),[text]);
  if(text===null)return <p className="muted center">Chargement…</p>;
  if(text===false)return <p className="center">Document introuvable. <Link to="/">Retour</Link></p>;
  const tabs=isImage?IMAGE_TABS:TEXT_TABS;
  const quiz=(kind)=>exos.filter(e=>e.kind===kind);
  return (
    <>
      <Link to="/" className="link">← Mes documents</Link>
      <h2>{text.title}</h2>
      {isImage&&<p className="hint">Préparation à l’oral du baccalauréat · {({photograph:"Photograph",cartoon:"Cartoon / drawing",advert:"Advertisement",cover:"Magazine cover / front page",other:"Iconographic document"})[text.doc_type]||"Iconographic document"}</p>}
      <div className="tabs">{tabs.map(([k,l])=><button key={k} className={tab===k?"on":""} onClick={()=>setTab(k)}>{l}</button>)}</div>
      {tab==="text"&&(isImage
        ? <div className="card"><img src={text.image} alt={text.title||"Document iconographique"} style={{display:"block",width:"100%",maxHeight:560,objectFit:"contain",borderRadius:12}}/><p className="hint">Observez le document avant de consulter le commentaire : repérez d’abord les éléments visibles.</p></div>
        : <Practice key="text" textId={id} mode="text" content={text.body}/>)}
      {tab==="analysis"&&<details className="card method" open={isImage}>
        <summary>📋 {isImage?"La méthode officielle du commentaire iconographique en 5 étapes":"La méthode du bac en 5 étapes"}</summary>
        {(isImage?IMAGE_METHOD:METHOD).map(m=><div key={m.title}><h4>{m.title}</h4><ul>{m.items.map((it,k)=><li key={k}>{it}</li>)}</ul></div>)}
      </details>}
      {tab==="analysis"&&(text.analysis?.length===0
        ? <div className="card">{gen==="busy"?<p className="busy"><span className="spinner"/>{isImage?"Analyse de l’image en cours…":"Analyse du texte en cours…"} Le résultat sera présenté en cinq étapes.</p>:<><p className="muted">{gen||"L’analyse n’est pas encore prête."}</p><button onClick={generate}>🔄 Générer l’analyse</button></>}</div>
        : <>
          {(text.analysis||[]).map((s,i)=><div className="card" key={i}><h4>{s.title}</h4><p>{s.content}</p></div>)}
          {analysisText&&<><h3>Répétez votre {isImage?"commentaire":"analyse"}</h3><Practice key="analysis" textId={id} mode="analysis" content={analysisText}/></>}
        </>)}
      {tab==="vocab"&&<>
        {(text.vocabulary||[]).map((v,i)=><div className="card" key={i}><strong>{v.word}</strong> — {v.meaning}<br/><em className="muted">{v.example}</em></div>)}
        {quiz("vocab").map(e=><Quiz key={e.id} textId={id} kind="vocab" title={e.title} items={e.items}/>)}
        {!(text.vocabulary||[]).length&&!quiz("vocab").length&&<p className="muted">Les expressions utiles apparaîtront après l’analyse.</p>}
      </>}
      {tab==="grammar"&&<>
        {(text.grammar_tips||[]).map((g,i)=><div className="card" key={i}><h4>💡 {g.title}</h4><p>{g.content}</p></div>)}
        {quiz("grammar").map(e=><Quiz key={e.id} textId={id} kind="grammar" title={e.title} items={e.items}/>)}
        {!(text.grammar_tips||[]).length&&!quiz("grammar").length&&<p className="muted">Les structures utiles apparaîtront après l’analyse.</p>}
      </>}
    </>
  );
}
