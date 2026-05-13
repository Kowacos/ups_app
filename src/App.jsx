import React, { useEffect, useMemo, useRef, useState } from "react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  Archive,
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Truck,
  UserRound,
} from "lucide-react";

const STORAGE_KEY = "upsCourierTrainingRecords_v3";

const sections = [
  {
    id: "good",
    title: "Co zvládá dobře",
    items: [
      "Dochvilnost a připravenost",
      "Komunikace se zákazníky",
      "Bezpečná jízda",
      "Orientace v trase",
      "Práce s DIADem",
      "Samostatnost při doručování",
    ],
  },
  {
    id: "improve",
    title: "Na čem zapracovat",
    items: [
      "Organizace zásilek v autě",
      "Efektivní plánování zastávek",
      "Rychlost při třídění a nakládce",
      "Správná práce s DIADem",
      "Komunikace při problému",
      "Dodržování bezpečnostních postupů",
    ],
  },
  {
    id: "safety",
    title: "Bezpečnost a řízení",
    items: [
      "Kontrola vozidla před jízdou",
      "Správné parkování",
      "Defenzivní styl jízdy",
      "Bezpečná manipulace se zásilkami",
    ],
  },
  {
    id: "diad",
    title: "DIAD / skenování",
    items: [
      "Správné scanování zásilek",
      "Podpisy zákazníků",
      "Správné ukončení stopu",
      "Poznámky a výjimky v systému",
    ],
  },
  {
    id: "independence",
    title: "Samostatnost po školení",
    items: [
      "Připraven na samostatnou trasu",
      "Doporučen krátký dohled",
      "Nutné další zaškolení",
      "Doporučena kontrolní jízda",
    ],
  },
];

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function formatCzechDate(value) {
  if (!value) return "";
  const normalized = String(value).trim();

  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(normalized)) {
    const [year, month, day] = normalized.split("-");
    return `${day}.${month}.${year}`;
  }

  if (/^[0-9]{1,2}[.][0-9]{1,2}[.][0-9]{4}$/.test(normalized)) {
    const [day, month, year] = normalized.split(".");
    return `${day.padStart(2, "0")}.${month.padStart(2, "0")}.${year}`;
  }

  return normalized;
}

function parseCzechDate(value) {
  const normalized = String(value || "").trim();
  if (!normalized) return "";
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(normalized)) return normalized;

  const match = normalized.match(/^([0-9]{1,2})[.]([0-9]{1,2})[.]([0-9]{4})$/);
  if (!match) return normalized;

  const [, day, month, year] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function emptyChecked() {
  const output = {};
  for (const section of sections) {
    for (const item of section.items) {
      output[`${section.id}:${item}`] = false;
    }
  }
  return output;
}

function emptyForm() {
  return {
    id: createId(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    courierName: "",
    trainerName: "",
    date: todayIso(),
    centerRoute: "",
    vehicleSpz: "",
    days: "1",
    trainingType: "Nový kurýr",
    overall: "Vyhovující",
    recommendation: "Samostatná trasa",
    score: "",
    notes: "",
    actionPlan: "",
    nextCheckDate: "",
    courierSignature: "",
    trainerSignature: "",
  };
}

export default function App() {
  const [form, setForm] = useState(emptyForm);
  const [checked, setChecked] = useState(emptyChecked);
  const [records, setRecords] = useState([]);
  const [query, setQuery] = useState("");
  const [view, setView] = useState("form");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      setRecords(saved ? JSON.parse(saved) : []);
    } catch {
      setRecords([]);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }, [records]);

  const scoreState = useMemo(() => {
    const score = Number(form.score);
    if (!form.score) return "empty";
    if (score >= 8) return "good";
    if (score >= 5) return "mid";
    return "bad";
  }, [form.score]);

  const filteredRecords = records.filter((record) => {
    const text = `${record.form.courierName} ${record.form.trainerName} ${record.form.centerRoute} ${record.form.date}`.toLowerCase();
    return text.includes(query.toLowerCase());
  });

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value, updatedAt: new Date().toISOString() }));
  }

  function toggle(key) {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function newRecord() {
    setForm(emptyForm());
    setChecked(emptyChecked());
    setView("form");
  }

  function saveRecord() {
    const payload = {
      id: form.id,
      savedAt: new Date().toISOString(),
      form,
      checked,
    };

    setRecords((prev) => [payload, ...prev.filter((record) => record.id !== form.id)]);
    alert("Záznam uložený v zařízení.");
  }

  function openRecord(record) {
    setForm(record.form);
    setChecked(record.checked || emptyChecked());
    setView("form");
  }

  function deleteRecord(id) {
    if (!confirm("Opravdu chceš tenhle záznam smazat?")) return;
    setRecords((prev) => prev.filter((record) => record.id !== id));
  }

  async function exportPdf() {
    const element = document.getElementById("pdf-export");
    const safeName = (form.courierName || "kuryr").trim().replace(/[\/:*?"<>|]/g, "-");
    const safeDate = form.date || todayIso();
    const filename = `UPS-skoleni-${safeName}-${safeDate}.pdf`;

    const canvas = await html2canvas(element, {
      scale: 2.5,
      useCORS: true,
      backgroundColor: "#ffffff",
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight,
    });

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = 210;
    const pageHeight = 297;
    const imgData = canvas.toDataURL("image/jpeg", 0.98);

    pdf.addImage(imgData, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");

    const pdfBlob = pdf.output("blob");
    const pdfFile = new File([pdfBlob], filename, { type: "application/pdf" });

    if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      await navigator.share({
        title: "Zápis ze školení kurýra",
        text: "PDF zápis ze školení kurýra",
        files: [pdfFile],
      });
      return;
    }

    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return (
      <>
        <style>{css}</style>
        <main className="app">
          <aside className="sidebar">
            <div className="brand">
              <img src="/logoups.png" alt="UPS logo" />
              <div>
                <h1>UPS školení</h1>
                <p>Report školení kurýra</p>
              </div>
            </div>

            <nav className="nav">
              <button className={view === "form" ? "active" : ""} onClick={() => setView("form")}>Formulář</button>
              <button className={view === "history" ? "active" : ""} onClick={() => setView("history")}>Historie <span>{records.length}</span></button>
            </nav>

            <div className="quick-card">
              <div className="quick-title">Aktuální zápis</div>
              <div className="quick-row"><UserRound size={16} /> {form.courierName || "Bez jména"}</div>
              <div className="quick-row"><Truck size={16} /> {form.centerRoute || "Bez trasy"}</div>
              <div className={`score ${scoreState}`}>Skóre: {form.score || "—"} / 10</div>
            </div>

            <div className="side-buttons">
              <button onClick={newRecord}><Plus size={17} /> Nový</button>
              <button onClick={saveRecord}><Save size={17} /> Uložit</button>
              <button className="primary" onClick={exportPdf}><Download size={17} /> PDF</button>
            </div>
          </aside>

          {view === "form" ? (
              <section className="page">
                <header className="page-header">
                  <div>
                    <h2>Zápis ze školení kurýra</h2>
                    <p>Vyplň školení, ulož záznam a vygeneruj PDF na jednu A4.</p>
                  </div>
                  <div className="status"><CheckCircle2 size={17} /> {form.recommendation}</div>
                </header>

                <section className="panel grid-2">
                  <Input label="Jméno kurýra" value={form.courierName} onChange={(v) => updateField("courierName", v)} />
                  <DateField label="Datum školení" value={form.date} onChange={(v) => updateField("date", v)} />
                  <Input label="Školitel" value={form.trainerName} onChange={(v) => updateField("trainerName", v)} />
                  <Input label="Centrum / trasa" value={form.centerRoute} onChange={(v) => updateField("centerRoute", v)} />
                  <Input label="SPZ vozidla" value={form.vehicleSpz} onChange={(v) => updateField("vehicleSpz", v)} />
                  <Input label="Počet dní školení" value={form.days} onChange={(v) => updateField("days", v)} />
                  <Select label="Typ školení" value={form.trainingType} onChange={(v) => updateField("trainingType", v)} options={["Nový kurýr", "Doškolení", "Kontrolní jízda"]} />
                  <DateField label="Datum další kontroly" value={form.nextCheckDate} onChange={(v) => updateField("nextCheckDate", v)} />
                </section>

                <div className="two-cols">
                  {sections.slice(0, 2).map((section) => <Checklist key={section.id} section={section} checked={checked} toggle={toggle} />)}
                </div>

                <div className="three-cols">
                  {sections.slice(2).map((section) => <Checklist key={section.id} section={section} checked={checked} toggle={toggle} />)}
                </div>

                <section className="panel grid-3">
                  <Select label="Celkové hodnocení" value={form.overall} onChange={(v) => updateField("overall", v)} options={["Výborné", "Vyhovující", "Potřebuje dohled"]} />
                  <Input label="Skóre / 10" value={form.score} onChange={(v) => updateField("score", v)} />
                  <Select label="Doporučení" value={form.recommendation} onChange={(v) => updateField("recommendation", v)} options={["Samostatná trasa", "Další zaškolení", "Kontrolní jízda"]} />
                  <Textarea label="Poznámky školitele" value={form.notes} onChange={(v) => updateField("notes", v)} placeholder="Např. Kurýr pracuje samostatně, ale potřebuje zlepšit organizaci zásilek v autě..." />
                  <Textarea label="Konkrétní plán zlepšení" value={form.actionPlan} onChange={(v) => updateField("actionPlan", v)} placeholder="Např. Zaměřit se na ranní třídění, kontrolu podpisů a efektivnější pořadí stopů." />
                </section>

                <section className="signature-grid">
                  <SignatureBox title="Podpis školitele" value={form.trainerSignature} onChange={(v) => updateField("trainerSignature", v)} />
                  <SignatureBox title="Podpis kurýra" value={form.courierSignature} onChange={(v) => updateField("courierSignature", v)} />
                </section>

                <div className="bottom-actions">
                  <button className="primary-btn" onClick={exportPdf}><Download size={18} /> Vygenerovat PDF</button>
                  <button className="secondary-btn" onClick={saveRecord}><Save size={18} /> Uložit záznam</button>
                  <button className="secondary-btn" onClick={newRecord}><RotateCcw size={18} /> Nový čistý formulář</button>
                </div>

                <div className="pdf-holder">
                  <PdfDocument form={form} checked={checked} />
                </div>
              </section>
          ) : (
              <History query={query} setQuery={setQuery} records={filteredRecords} openRecord={openRecord} deleteRecord={deleteRecord} />
          )}
        </main>
      </>
  );
}

function Checklist({ section, checked, toggle }) {
  return (
      <section className="panel checklist">
        <h3>{section.title}</h3>
        <div className="checks">
          {section.items.map((item) => {
            const key = `${section.id}:${item}`;
            return (
                <label key={key}>
                  <input type="checkbox" checked={!!checked[key]} onChange={() => toggle(key)} />
                  <span>{item}</span>
                </label>
            );
          })}
        </div>
      </section>
  );
}

function History({ query, setQuery, records, openRecord, deleteRecord }) {
  return (
      <section className="page history-page">
        <header className="page-header">
          <div>
            <h2>Historie školení</h2>
            <p>Záznamy jsou uložené pouze v tomto zařízení/prohlížeči.</p>
          </div>
        </header>

        <div className="search">
          <Search size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Hledat podle kurýra, školitele, trasy nebo data..." />
        </div>

        <div className="records">
          {records.length === 0 ? (
              <div className="empty">Zatím tu není žádný uložený záznam.</div>
          ) : records.map((record) => (
              <article className="record" key={record.id}>
                <div>
                  <h3>{record.form.courierName || "Bez jména"}</h3>
                  <p>{formatCzechDate(record.form.date)} · {record.form.centerRoute || "bez trasy"} · skóre {record.form.score || "—"}/10</p>
                  <p>Školitel: {record.form.trainerName || "—"}</p>
                </div>
                <div className="record-buttons">
                  <button onClick={() => openRecord(record)}>Otevřít</button>
                  <button className="danger" onClick={() => deleteRecord(record.id)}><Trash2 size={16} /></button>
                </div>
              </article>
          ))}
        </div>
      </section>
  );
}

function PdfDocument({ form, checked }) {
  return (
      <section id="pdf-export" className="pdf-page">
        <div className="pdf-header">
          <img src="/logoups.png" alt="UPS logo" />
          <div>
            <h2>Zápis ze školení kurýra</h2>
            <p>{formatCzechDate(form.date) || "—"}</p>
          </div>
        </div>

        <table className="pdf-table">
          <tbody>
          <tr><PdfInfo label="Jméno kurýra" value={form.courierName} /><PdfInfo label="Datum" value={formatCzechDate(form.date)} /></tr>
          <tr><PdfInfo label="Školitel" value={form.trainerName} /><PdfInfo label="Centrum / Trasa" value={form.centerRoute} /></tr>
          <tr><PdfInfo label="Typ školení" value={form.trainingType} /><PdfInfo label="Počet dní" value={form.days} /></tr>
          <tr><PdfInfo label="SPZ vozidla" value={form.vehicleSpz} /><PdfInfo label="Další kontrola" value={formatCzechDate(form.nextCheckDate)} /></tr>
          </tbody>
        </table>

        <div className="pdf-two">
          {sections.slice(0, 2).map((section) => <PdfChecklist key={section.id} section={section} checked={checked} />)}
        </div>

        <div className="pdf-three">
          {sections.slice(2).map((section) => <PdfChecklist key={section.id} section={section} checked={checked} />)}
        </div>

        <div className="pdf-box pdf-notes-box">
          <div className="pdf-title">Poznámky školitele</div>
          <div className="pdf-text">{form.notes}</div>
        </div>

        <div className="pdf-box pdf-plan-box">
          <div className="pdf-title">Konkrétní plán zlepšení</div>
          <div className="pdf-text">{form.actionPlan}</div>
        </div>

        <div className="pdf-three pdf-summary">
          <div className="pdf-box"><div className="pdf-title">Hodnocení</div>{form.overall}</div>
          <div className="pdf-box"><div className="pdf-title">Skóre</div>{form.score || "___"} / 10</div>
          <div className="pdf-box"><div className="pdf-title">Doporučení</div>{form.recommendation}</div>
        </div>

        <div className="pdf-signatures">
          <div>
            {form.trainerSignature ? <img src={form.trainerSignature} alt="Podpis školitele" /> : <div className="empty-sign" />}
            <div className="sig-line">Podpis školitele</div>
          </div>
          <div>
            {form.courierSignature ? <img src={form.courierSignature} alt="Podpis kurýra" /> : <div className="empty-sign" />}
            <div className="sig-line">Podpis kurýra</div>
          </div>
        </div>
      </section>
  );
}

function PdfChecklist({ section, checked }) {
  return (
      <div className="pdf-box">
        <div className="pdf-title">{section.title}</div>
        {section.items.map((item) => {
          const key = `${section.id}:${item}`;
          return <div key={key}>{checked[key] ? "☑" : "☐"} {item}</div>;
        })}
      </div>
  );
}

function PdfInfo({ label, value }) {
  return (
      <>
        <td className="pdf-label">{label}</td>
        <td>{value || ""}</td>
      </>
  );
}

function SignatureBox({ title, value, onChange }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.src = value;
    }
  }, [value]);

  function getPoint(event) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const point = event.touches ? event.touches[0] : event;
    return {
      x: (point.clientX - rect.left) * (canvas.width / rect.width),
      y: (point.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function start(event) {
    event.preventDefault();
    drawingRef.current = true;
    const ctx = canvasRef.current.getContext("2d");
    const { x, y } = getPoint(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function move(event) {
    if (!drawingRef.current) return;
    event.preventDefault();
    const ctx = canvasRef.current.getContext("2d");
    const { x, y } = getPoint(event);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111";
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function stop() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    onChange(canvasRef.current.toDataURL("image/png"));
  }

  function clear() {
    const canvas = canvasRef.current;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    onChange("");
  }

  return (
      <section className="panel signature-panel">
        <div className="signature-head">
          <h3>{title}</h3>
          <button onClick={clear}><RotateCcw size={15} /> Vymazat</button>
        </div>
        <canvas
            ref={canvasRef}
            width={900}
            height={210}
            onMouseDown={start}
            onMouseMove={move}
            onMouseUp={stop}
            onMouseLeave={stop}
            onTouchStart={start}
            onTouchMove={move}
            onTouchEnd={stop}
        />
      </section>
  );
}

function DateField({ label, value, onChange }) {
  const [displayValue, setDisplayValue] = useState(formatCzechDate(value));

  useEffect(() => {
    setDisplayValue(formatCzechDate(value));
  }, [value]);

  function blur() {
    const parsed = parseCzechDate(displayValue);
    onChange(parsed);
    setDisplayValue(formatCzechDate(parsed));
  }

  return (
      <label className="field">
        <span>{label}</span>
        <input
            type="text"
            inputMode="numeric"
            placeholder="DD.MM.RRRR"
            value={displayValue}
            onChange={(event) => setDisplayValue(event.target.value)}
            onBlur={blur}
        />
      </label>
  );
}

function Input({ label, value, onChange, type = "text" }) {
  return (
      <label className="field">
        <span>{label}</span>
        <input type={type} value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
  );
}

function Textarea({ label, value, onChange, placeholder }) {
  return (
      <label className="field textarea-field">
        <span>{label}</span>
        <textarea value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      </label>
  );
}

function Select({ label, value, onChange, options }) {
  return (
      <label className="field">
        <span>{label}</span>
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
  );
}

const css = `
:root {
  --brown: #351c15;
  --gold: #ffb500;
  --bg: #f4f0eb;
  --panel: #ffffff;
  --soft: #f5eee8;
  --soft2: #fbf8f5;
  --border: #d9d0c8;
  --text: #211d1b;
  --muted: #72665f;
}

* { box-sizing: border-box; }
html, body, #root { min-height: 100%; }
body { margin: 0; color: var(--text); background: var(--bg); font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
button, input, textarea, select { font: inherit; }
button { cursor: pointer; }

.app { max-width: 1320px; margin: 0 auto; padding: 18px; display: grid; grid-template-columns: 260px 1fr; gap: 18px; }
.sidebar { position: sticky; top: 18px; height: calc(100vh - 36px); display: flex; flex-direction: column; gap: 12px; }
.brand, .nav, .quick-card, .panel, .record { background: var(--panel); border: 1px solid var(--border); border-radius: 24px; box-shadow: 0 14px 35px rgba(53, 28, 21, 0.08); }
.brand { padding: 16px; display: flex; align-items: center; gap: 12px; }
.brand img { width: 52px; height: 62px; object-fit: contain; }
.brand h1 { margin: 0; color: var(--brown); font-size: 23px; }
.brand p { margin: 3px 0 0; color: var(--muted); font-size: 12px; }
.nav { padding: 8px; display: grid; gap: 6px; }
.nav button { border: 0; background: transparent; color: var(--brown); padding: 12px; border-radius: 17px; font-weight: 900; text-align: left; display: flex; justify-content: space-between; align-items: center; }
.nav button.active { background: var(--brown); color: white; }
.quick-card { padding: 15px; }
.quick-title { text-transform: uppercase; letter-spacing: .08em; font-size: 11px; font-weight: 900; color: var(--muted); margin-bottom: 10px; }
.quick-row { display: flex; align-items: center; gap: 8px; margin: 8px 0; color: #4d443f; font-size: 13px; }
.score { margin-top: 10px; display: inline-flex; border-radius: 999px; padding: 7px 10px; font-weight: 900; font-size: 13px; background: #eee; }
.score.good { background: #e6f5e8; color: #21652a; }
.score.mid { background: #fff1c6; color: #7a5a00; }
.score.bad { background: #ffe1dc; color: #9a2b20; }
.side-buttons { margin-top: auto; display: grid; gap: 8px; }
.side-buttons button, .primary-btn, .secondary-btn, .record-buttons button, .signature-head button { border: 1px solid var(--border); background: white; color: var(--brown); border-radius: 17px; padding: 11px 14px; font-weight: 900; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.side-buttons .primary, .primary-btn { background: var(--brown); border-color: var(--brown); color: white; }
.page { display: grid; gap: 14px; min-width: 0; }
.page-header { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin: 2px 0; }
.page-header h2 { margin: 0; color: var(--brown); font-size: 30px; letter-spacing: -0.03em; }
.page-header p { margin: 4px 0 0; color: var(--muted); }
.status { background: var(--brown); color: white; border-radius: 999px; padding: 9px 12px; display: flex; gap: 7px; align-items: center; font-weight: 900; white-space: nowrap; }
.panel { padding: 16px; }
.grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.two-cols { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 14px; }
.three-cols { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 14px; }
h3 { margin: 0 0 10px; color: var(--brown); font-size: 15px; }
.field { display: grid; gap: 6px; }
.field span { color: #574841; font-size: 12px; font-weight: 900; }
.field input, .field select, .field textarea { width: 100%; min-height: 44px; border: 1px solid var(--border); background: var(--soft2); color: var(--text); border-radius: 15px; padding: 10px 12px; outline: none; caret-color: var(--brown); -webkit-text-fill-color: var(--text); }
.field input::placeholder, .field textarea::placeholder { color: #9b8f88; -webkit-text-fill-color: #9b8f88; }
.field select option { color: var(--text); background: white; }
.field input:focus, .field select:focus, .field textarea:focus { border-color: var(--brown); box-shadow: 0 0 0 4px rgba(53,28,21,.08); }
.textarea-field { grid-column: 1 / -1; }
.field textarea { min-height: 88px; resize: vertical; }
.checklist { min-height: 176px; }
.checks { display: grid; gap: 7px; }
.checks label { display: flex; align-items: center; gap: 9px; color: #423934; font-size: 13px; }
.checks input { width: 18px; height: 18px; accent-color: var(--brown); }
.signature-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.signature-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.signature-head button { padding: 8px 10px; border-radius: 13px; }
.signature-panel canvas { width: 100%; height: 135px; background: white; border: 1px solid var(--border); border-radius: 17px; touch-action: none; }
.bottom-actions { display: flex; flex-wrap: wrap; gap: 9px; padding-bottom: 20px; }
.history-page { max-width: 980px; }
.search { height: 54px; background: white; border: 1px solid var(--border); border-radius: 22px; padding: 0 14px; display: flex; align-items: center; gap: 8px; }
.search input { flex: 1; border: 0; outline: 0; background: transparent; color: var(--text); }
.records { display: grid; gap: 10px; }
.record { padding: 15px; display: flex; justify-content: space-between; align-items: center; gap: 14px; }
.record h3 { margin: 0 0 4px; }
.record p { margin: 2px 0; color: var(--muted); font-size: 13px; }
.record-buttons { display: flex; gap: 8px; }
.record-buttons .danger { color: #a12b1f; }
.empty { background: white; border: 1px dashed var(--border); border-radius: 22px; padding: 26px; text-align: center; color: var(--muted); }

.pdf-holder { position: fixed; left: -10000px; top: 0; width: 210mm; height: 297mm; overflow: hidden; background: white; }
.pdf-page { width: 210mm; height: 297mm; background: white; color: #111; padding: 8mm; overflow: hidden; font-family: Arial, sans-serif; font-size: 13px; }
.pdf-header { display: flex; align-items: center; gap: 12px; border-bottom: 2.2px solid var(--brown); padding-bottom: 8px; margin-bottom: 9px; }
.pdf-header img { width: 42px; height: 50px; object-fit: contain; }
.pdf-header h2 { margin: 0; color: var(--brown); font-size: 25px; }
.pdf-header p { margin: 1px 0 0; color: #666; font-size: 13px; }
.pdf-table { width: 100%; border-collapse: collapse; margin-bottom: 9px; }
.pdf-table td { border: 1px solid #d5ccc4; padding: 7px 8px; height: 31px; }
.pdf-label { width: 24%; background: var(--soft); color: var(--brown); font-weight: 900; }
.pdf-two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.pdf-three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 8px; }
.pdf-box { border: 1px solid #d5ccc4; padding: 8px 9px; min-height: 96px; line-height: 1.52; }
.pdf-title { color: var(--brown); font-weight: 900; margin-bottom: 4px; font-size: 13.5px; }
.pdf-notes-box { min-height: 112px; }
.pdf-plan-box { min-height: 86px; margin-bottom: 8px; }
.pdf-text { white-space: pre-wrap; }
.pdf-summary .pdf-box { min-height: 70px; }
.pdf-signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 34px; text-align: center; margin-top: 22px; }
.pdf-signatures img, .empty-sign { height: 56px; max-width: 100%; object-fit: contain; margin-bottom: 5px; }
.sig-line { border-top: 1px solid #111; padding-top: 4px; }

@media (max-width: 1180px) {
  .app { grid-template-columns: 1fr; padding: 12px; }
  .sidebar { position: static; height: auto; display: grid; grid-template-columns: 1fr 1fr; }
  .quick-card, .side-buttons { display: none; }
}

@media (max-width: 760px) {
  .sidebar { grid-template-columns: 1fr; }
  .grid-2, .grid-3, .two-cols, .three-cols, .signature-grid { grid-template-columns: 1fr; }
  .page-header { flex-direction: column; }
}
`;
