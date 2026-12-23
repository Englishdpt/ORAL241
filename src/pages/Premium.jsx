import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth.jsx";
import { readFileToText, fitLimit } from "../lib/importers.js";

const WA = (import.meta.env.VITE_WHATSAPP_NUMBER || "24176291922").replace(/\D/g, "");
const PRICE = 500;
const DOC_TYPES = [["photograph","Photograph"],["cartoon","Cartoon / drawing"],["advert","Advertisement"],["cover","Magazine cover / front page"],["other","Other document"]];

async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height); bitmap.close?.();
  let quality = 0.84, data = canvas.toDataURL("image/jpeg",quality);
  while (data.length > 570000 && quality > 0.48) { quality -= 0.08; data = canvas.toDataURL("image/jpeg",quality); }
  if (data.length > 600000) throw new Error("Image trop lourde. Choisissez une image plus petite ou recadrez-la.");
  return data;
}

export default function Premium() {
  const { profile, refreshProfile, session } = useAuth();
  const nav = useNavigate();
  const [ledger, setLedger] = useState([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sourceLayout, setSourceLayout] = useState("unknown");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [imageData,setImageData] = useState("");
  const [docType,setDocType] = useState("photograph");
  const [imageName,setImageName] = useState("");

  useEffect(() => {
    supabase.from("credit_ledger").select("*").eq("student_id", profile.id)
      .order("created_at", { ascending: false }).limit(10).then(({ data }) => setLedger(data || []));
  }, [profile.id, profile.credits]);

  const waLink = `https://wa.me/${WA}?text=${encodeURIComponent(
    `Bonjour, je souhaite acheter ${qty} crédit${qty > 1 ? "s" : ""} Oral241 (${(qty * PRICE).toLocaleString("fr-FR")} F). ` +
    `Nom : ${profile.first_name} ${profile.last_name}. Téléphone : 0${profile.phone || ""}.`)}`;

  async function onFiles(e) {
    const files = Array.from(e.target.files || []); e.target.value = "";
    if (!files.length) return;
    setErr(""); setNote(""); const notes = [], parts = [], layouts = [];
    try {
      for (const f of files) {
        const result = await readFileToText(f, { token: session.access_token, onProgress: setBusy, notes });
        if (result?.text) { parts.push(result.text.trim()); layouts.push(result.sourceLayout || "unknown"); }
      }
    }
    catch (x) { setBusy(""); setErr(/Crédit/i.test(x.message) ? "Crédit insuffisant. Achetez des crédits via WhatsApp." : x.message); return; }
    const layout = layouts.length && layouts.every((x) => x === "visual-lines") ? "visual-lines"
      : layouts.length && layouts.every((x) => x === "paragraphs") ? "paragraphs"
      : layouts.length && layouts.every((x) => x === layouts[0]) ? layouts[0] : "mixed";
    setSourceLayout(layout);
    if (layout === "paragraphs") notes.push("Ce fichier Word conserve les paragraphes, mais pas les lignes visuelles de la page. Pour obtenir les références de lignes du BAC, importez le PDF ou une photo nette de la page.");
    const { text, cut } = fitLimit(parts.join("\n\n"));
    if (cut) notes.push("Le texte était trop long : il a été raccourci à environ 8 000 caractères.");
    if (!title && files[0]) setTitle(files[0].name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 80));
    if (text.length < 20) setErr("Peu de texte détecté. Essayez une photo plus nette, ou un autre fichier.");
    setBody(text); setNote(notes.join(" ")); setBusy("");
  }

  async function onImage(e) {
    const file=e.target.files?.[0]; e.target.value=""; if(!file)return;
    setErr("");setBusy("Compression de l’image…");setImageData("");
    try { const data=await compressImage(file);setImageData(data);setImageName(file.name);if(!title)setTitle(file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ").slice(0,80)); }
    catch(x){setErr(x.message||"Impossible de lire cette image.");}
    setBusy("");
  }

  async function saveImage() {
    if(!imageData)return;
    setErr("");setBusy("Enregistrement de l’image…");
    const {data,error}=await supabase.rpc("add_uploaded_image",{p_title:title,p_image:imageData,p_doc_type:docType});
    setBusy("");
    if(error){setErr(/no credit/i.test(error.message)?"Crédit insuffisant. Achetez des crédits via WhatsApp.":/invalid document type/i.test(error.message)?"Type de document invalide.":"Échec de l’enregistrement de l’image. Réessayez.");return;}
    await refreshProfile();nav(`/text/${data}`);
  }

  async function save() {
    setErr(""); setBusy("Enregistrement…");
    const { data, error } = await supabase.rpc("add_uploaded_text", { p_title: title, p_body: body, p_source_layout: sourceLayout });
    setBusy("");
    if (error) return setErr(/no credit/i.test(error.message) ? "Crédit insuffisant. Achetez des crédits via WhatsApp." : "Texte trop court ou erreur. Vérifiez le texte.");
    await refreshProfile(); nav(`/text/${data}`);
  }

  const credits = profile.credits;
  const total = (qty * PRICE).toLocaleString("fr-FR");
  const canSave = !busy && body.trim().length >= 20 && credits >= 1;
  const canSaveImage = !busy && !!imageData && credits >= 1;

  return (
    <>
      <h2>Préparer l’oral du baccalauréat</h2>
      <div className="card">
        <p><span className="pill">⭐ {credits} crédit{credits > 1 ? "s" : ""}</span> <span className="muted small">1 texte ou 1 image = 1 crédit à l’importation</span></p>
        <details className="fold" open={credits < 1}>
          <summary>Acheter des crédits · {PRICE} F l'unité</summary>
          <p className="small">Combien de crédits ?</p><div className="chips">{[1,2,3,5,10].map(n=><button key={n} className={qty===n?"":"ghost"} aria-pressed={qty===n} onClick={()=>setQty(n)}>{n}</button>)}</div>
          <a className="btn big" href={waLink} target="_blank" rel="noreferrer">💬 Commander · {total} F</a>
          <p className="hint">Vos crédits sont ajoutés après vérification du paiement.</p>
        </details>
      </div>

      <div className="card">
        <section className="step">
          <h3><span className="num">1</span>Importer un document iconographique</h3>
          <label>Type de document<select value={docType} onChange={e=>setDocType(e.target.value)}>{DOC_TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="btn">🖼️ Choisir une image<input type="file" accept="image/*" hidden onChange={onImage}/></label>
          <p className="hint">Photo, dessin, cartoon, publicité ou couverture de magazine. L’image est réduite et convertie en JPEG avant envoi.</p>
          {imageData&&<><p className="hint">Image prête : {imageName} · {(imageData.length/1024).toFixed(0)} Ko environ</p><img src={imageData} alt="Aperçu du document à analyser" style={{display:"block",maxWidth:"100%",maxHeight:320,objectFit:"contain",margin:"10px auto",borderRadius:12}}/></>}
          <label>Titre (facultatif)<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Titre ou nom du document"/></label>
          <button onClick={saveImage} disabled={!canSaveImage} style={{width:"100%"}}>{credits<1?"1 crédit nécessaire":"Enregistrer l’image · 1 crédit"}</button>
        </section>

        <section className="step">
          <h3><span className="num">2</span>Importer un texte pour le bac</h3>
          <div className="row actions">
            <label className="btn">📎 Fichier<input type="file" accept="image/*,application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,.txt" multiple hidden onChange={onFiles}/></label>
            <label className="btn ghost">📷 Photo d’un texte<input type="file" accept="image/*" capture="environment" hidden onChange={onFiles}/></label>
          </div>
          <p className="hint">PDF, Word, photo ou texte. Le texte est lu, puis l’élève peut le corriger avant l’enregistrement. Pour obtenir les vraies références de lignes du BAC, importez de préférence le PDF original ou une photo nette de la page.</p>
          {body&&<><label>Titre du texte<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Titre"/></label><label>Texte<textarea rows={8} value={body} onChange={e=>setBody(e.target.value)}/></label><p className="hint">{body.length.toLocaleString("fr-FR")} / 8 000 caractères</p></>}
          {note&&<p className="warn">{note}</p>}
          <button onClick={save} disabled={!canSave} style={{width:"100%"}}>{credits<1?"1 crédit nécessaire":"Enregistrer le texte · 1 crédit"}</button>
        </section>
        {busy&&<p className="busy" role="status"><span className="spinner"/>{busy}</p>}
        {err&&<p className="err" role="alert">{err}</p>}
      </div>

      {ledger.length>0&&<details className="card fold"><summary>Historique</summary>{ledger.map(l=><p key={l.id} className="small">{new Date(l.created_at).toLocaleDateString("fr-FR")} · {l.delta>0?"+":""}{l.delta} · {l.reason==="upload_text"?"Texte importé":l.reason==="upload_image"?"Image importée":"Crédit ajouté"}</p>)}</details>}
    </>
  );
}
