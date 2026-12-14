import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const money = n => new Intl.NumberFormat("en-MY", {style:"currency",currency:"MYR"}).format(Number(n || 0));
const monthNow = () => new Date().toISOString().slice(0,7);
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2,"0")).join("");

function StudentView({studentToken}) {
  const [data,setData] = useState(null), [error,setError] = useState("");
  useEffect(() => { (async () => {
    if (!supabase) { setError("The website has not been connected to its database yet."); return; }
    const {data,error} = await supabase.rpc("get_student_attendance",{p_token:studentToken});
    if (error || !data?.found) setError("This student link is invalid or has been disabled.");
    else setData(data);
  })(); }, [studentToken]);
  return <main className="student-page"><div className="brand-mark">✦</div><p className="eyebrow">CAROLING TEAM</p><h1>My Attendance</h1>
    {error ? <div className="notice">{error}</div> : !data ? <p>Loading attendance…</p> : <>
      <section className="panel"><p className="muted">Student</p><h2>{data.student_name}</h2><div className="big-number">{data.attendance_count}</div><p className="muted">Recorded attendance sessions</p></section>
      <section className="panel"><h3>Attendance history</h3>{data.records.length ? data.records.map((r,i)=><div className="history-row" key={i}><span>{new Date(r.session_date+"T00:00:00").toLocaleDateString("en-MY",{day:"numeric",month:"short",year:"numeric"})}</span><span className="pill">Present</span></div>) : <p className="muted">No attendance recorded yet.</p>}</section>
    </>}
    <p className="footnote">This private link shows only your attendance. Keep it to yourself.</p>
  </main>;
}

function HostApp() {
  const [session,setSession] = useState(null), [email,setEmail] = useState(""), [password,setPassword] = useState("");
  const [students,setStudents] = useState([]), [sessions,setSessions] = useState([]), [earnings,setEarnings] = useState([]);
  const [month,setMonth] = useState(monthNow()), [newStudent,setNewStudent] = useState(""), [newIncome,setNewIncome] = useState("");
  const [incomeDate,setIncomeDate] = useState(new Date().toISOString().slice(0,10)), [incomeNote,setIncomeNote] = useState("");
  const [sessionDate,setSessionDate] = useState(new Date().toISOString().slice(0,10)), [sessionNote,setSessionNote] = useState("");
  const [selected,setSelected] = useState([]), [activeTab,setActiveTab] = useState("overview"), [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(()=>{ if (!supabase) return; supabase.auth.getSession().then(({data})=>setSession(data.session)); const {data:sub}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s)); return ()=>sub.subscription.unsubscribe(); },[]);
  async function refresh() {
    if (!supabase || !session) return;
    const [s,a,e] = await Promise.all([
      supabase.from("students").select("id,name,public_token,created_at").eq("active",true).order("name"),
      supabase.from("sessions").select("id,session_date,note,attendance(student_id)").order("session_date",{ascending:false}),
      supabase.from("earnings").select("id,amount,received_on,note").order("received_on",{ascending:false})
    ]);
    if(s.error||a.error||e.error){setMessage(s.error?.message||a.error?.message||e.error?.message);return;}
    setStudents(s.data||[]); setSessions(a.data||[]); setEarnings(e.data||[]);
  }
  useEffect(()=>{refresh();},[session]);
  async function signIn(e){e.preventDefault();setBusy(true);setMessage("");const {error}=await supabase.auth.signInWithPassword({email,password});setBusy(false);if(error)setMessage(error.message);}
  async function addStudent(e){e.preventDefault();if(!newStudent.trim())return;setBusy(true);const {error}=await supabase.from("students").insert({name:newStudent.trim(),public_token:token()});setBusy(false);if(error)setMessage(error.message);else{setNewStudent("");setMessage("Student added.");refresh();}}
  async function addEarning(e){e.preventDefault();const amount=Number(newIncome);if(!(amount>0))return;setBusy(true);const {error}=await supabase.from("earnings").insert({amount,received_on:incomeDate,note:incomeNote.trim()});setBusy(false);if(error)setMessage(error.message);else{setNewIncome("");setIncomeNote("");setMessage("Earnings recorded.");refresh();}}
  async function createSession(e){e.preventDefault();if(!selected.length){setMessage("Select at least one student.");return;}setBusy(true);const {data:s,error}=await supabase.from("sessions").insert({session_date:sessionDate,note:sessionNote.trim()}).select("id").single();if(error){setBusy(false);setMessage(error.message);return;}const {error:ae}=await supabase.from("attendance").insert(selected.map(student_id=>({session_id:s.id,student_id})));setBusy(false);if(ae)setMessage(ae.message);else{setSelected([]);setSessionNote("");setMessage("Attendance saved.");refresh();}}
  const monthEarnings=useMemo(()=>earnings.filter(x=>x.received_on?.startsWith(month)).reduce((s,x)=>s+Number(x.amount),0),[earnings,month]);
  const monthSessions=sessions.filter(x=>x.session_date?.startsWith(month));
  const counts=useMemo(()=>{const c={};monthSessions.forEach(s=>(s.attendance||[]).forEach(a=>c[a.student_id]=(c[a.student_id]||0)+1));return c;},[monthSessions]);
  const units=Object.values(counts).reduce((a,b)=>a+b,0), fund=monthEarnings*0.5, savings=monthEarnings*0.5;
  const payouts=students.map(s=>({ ...s, count:counts[s.id]||0, share:units?(fund*(counts[s.id]||0)/units):0 })).filter(s=>s.count>0);
  const rounded=payouts.map(x=>({...x,shareCents:Math.floor(x.share*100)}));
  let remaining=Math.round(fund*100)-rounded.reduce((s,x)=>s+x.shareCents,0);
  const payoutFinal=rounded.map((x,i)=>({...x,finalCents:x.shareCents+(i===0?remaining:0)}));
  if(!supabase)return <main className="shell"><div className="panel"><h1>Caroling Attendance</h1><p>Database setup is required. Follow the README instructions included with this project.</p></div></main>;
  if(!session)return <main className="login-wrap"><form className="panel login" onSubmit={signIn}><div className="brand-mark">✦</div><p className="eyebrow">HOST ACCESS</p><h1>Caroling Manager</h1><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></label><button disabled={busy}>{busy?"Please wait…":"Sign in"}</button>{message&&<p className="notice">{message}</p>}</form></main>;
  return <main className="shell">
    <header className="topbar"><div><p className="eyebrow">CAROLING TEAM</p><h1>Host Dashboard</h1></div><button className="secondary" onClick={()=>supabase.auth.signOut()}>Sign out</button></header>
    {message&&<div className="notice">{message}<button className="close" onClick={()=>setMessage("")}>×</button></div>}
    <nav className="tabs">{["overview","earnings","attendance","students"].map(t=><button className={activeTab===t?"active":""} key={t} onClick={()=>setActiveTab(t)}>{t[0].toUpperCase()+t.slice(1)}</button>)}</nav>
    <div className="month-select"><label>Payment month <input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label></div>
    {activeTab==="overview"&&<>
      <div className="stats"><section className="panel"><p className="muted">Total earnings</p><h2>{money(monthEarnings)}</h2></section><section className="panel"><p className="muted">Savings · 50%</p><h2>{money(savings)}</h2></section><section className="panel"><p className="muted">Student fund · 50%</p><h2>{money(fund)}</h2></section><section className="panel"><p className="muted">Attendance units</p><h2>{units}</h2></section></div>
      <section className="panel"><h2>Estimated student distribution</h2><p className="muted">Based on each student's share of all attendance records in the selected month.</p>{payoutFinal.length?<div className="table-wrap"><table><thead><tr><th>Student</th><th>Attendance</th><th>Estimated share</th></tr></thead><tbody>{payoutFinal.map(s=><tr key={s.id}><td>{s.name}</td><td>{s.count}</td><td>{money(s.finalCents/100)}</td></tr>)}</tbody></table></div>:<p className="muted">Add earnings and attendance to calculate student shares.</p>}</section>
    </>}
    {activeTab==="earnings"&&<section className="panel"><h2>Record money received</h2><form className="form-grid" onSubmit={addEarning}><label>Amount (RM)<input type="number" min="0.01" step="0.01" value={newIncome} onChange={e=>setNewIncome(e.target.value)} required placeholder="e.g. 250"/></label><label>Date received<input type="date" value={incomeDate} onChange={e=>setIncomeDate(e.target.value)} required/></label><label className="wide">Note (optional)<input value={incomeNote} onChange={e=>setIncomeNote(e.target.value)} placeholder="e.g. Caroling at a house"/></label><button disabled={busy}>Save earnings</button></form><h3>Records for {month}</h3>{earnings.filter(x=>x.received_on?.startsWith(month)).map(x=><div className="history-row" key={x.id}><span>{x.received_on} · {x.note||"Earnings"}</span><strong>{money(x.amount)}</strong></div>)}</section>}
    {activeTab==="attendance"&&<section className="panel"><h2>Record a caroling session</h2><form onSubmit={createSession}><label>Session date<input type="date" value={sessionDate} onChange={e=>setSessionDate(e.target.value)} required/></label><label>Location / note<input value={sessionNote} onChange={e=>setSessionNote(e.target.value)} placeholder="Optional"/></label><h3>Who attended?</h3><div className="student-checks">{students.map(s=><label className="check" key={s.id}><input type="checkbox" checked={selected.includes(s.id)} onChange={e=>setSelected(old=>e.target.checked?[...old,s.id]:old.filter(id=>id!==s.id))}/>{s.name}</label>)}</div><button disabled={busy||!students.length}>Save attendance</button></form><h3>Sessions in {month}</h3>{monthSessions.map(s=><div className="history-row" key={s.id}><span>{s.session_date} · {s.note||"Caroling session"}</span><strong>{s.attendance?.length||0} attended</strong></div>)}</section>}
    {activeTab==="students"&&<section className="panel"><h2>Manage students</h2><form className="inline-form" onSubmit={addStudent}><input value={newStudent} onChange={e=>setNewStudent(e.target.value)} placeholder="Student's name" required/><button disabled={busy}>Add student</button></form>{students.map(s=><div className="student-admin" key={s.id}><div><strong>{s.name}</strong><p className="muted small">Attendance this month: {counts[s.id]||0}</p></div><button className="secondary" onClick={()=>GenCopy(`${location.origin}${location.pathname}?student=${s.public_token}`)}>Copy private link</button></div>)}</section>}
    <p className="footnote">Amounts are estimates until the host confirms the monthly distribution. Student pages show attendance only, not earnings or other students' records.</p>
  </main>;
}
function GenCopy(value){navigator.clipboard?.writeText(value);alert("Student link copied. Share it privately with that student.");}
export default function App(){const params=new URLSearchParams(location.search);const studentToken=params.get("student");return studentToken?<StudentView studentToken={studentToken}/>:<HostApp/>;}
