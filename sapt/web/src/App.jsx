import React, { useEffect, useMemo, useState } from 'react';
import { api, token } from './lib/api';
import {
  BookOpen,
  ChartNoAxesCombined,
  Calculator,
  Download,
  GraduationCap,
  House,
  LogOut,
  Plus,
  Settings,
  Target,
  Trash2,
  Pencil,
  UserRound,
  Menu,
  X,
  ArrowUpRight,
  Layers,
  FileText,
  RefreshCw,
  FolderOpen,
  Search,
  CheckCircle2,
  Clock3,
  CloudUpload,
  CalendarDays,
  FileArchive,
  FileImage,
  FileSpreadsheet
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Bar
} from 'recharts';
import { jsPDF } from 'jspdf';
const fmt=n=>n==null?'—':Number(n).toFixed(2);
function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('Dashboard');
  const [semesters, setSemesters] = useState([]);
  const [scales, setScales] = useState([]);
  const [analytics, setAnalytics] = useState({
    semesters: [],
    cgpa: null,
    totalCredits: 0
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [mobileNav, setMobileNav] = useState(false);

  const refresh = async () => {
    const [s, g, a] = await Promise.all([
      api('/semesters'),
      api('/grading-scales'),
      api('/analytics')
    ]);

    setSemesters(s);
    setScales(g);
    setAnalytics(a);
  };

  useEffect(() => {
    if (token()) {
      api('/auth/me')
        .then(x => {
          setUser(x.user);
          return refresh();
        })
        .catch(() => localStorage.removeItem('sapt_token'));
    }
  }, []);

  const act = async fn => {
    try {
      setBusy(true);
      setNotice('');

      await fn();

      setNotice('Saved successfully.');
      await refresh();
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('sapt_token');
    setUser(null);
    setSemesters([]);
    setPage('Dashboard');
  };

  if (!user) {
    return (
      <Auth
        onLogin={u => {
          setUser(u);
          refresh().catch(e => setNotice(e.message));
        }}
      />
    );
  }

  const nav = [
    ['Dashboard', House],
    ['Semesters', BookOpen],
    ['Academic Work', FolderOpen],
    ['GPA Tools', Calculator],
    ['Analytics', ChartNoAxesCombined],
    ['Reports', FileText],
    ['Profile', UserRound]
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <GraduationCap />
          </div>

          <div>
            <b>SAPT</b>
            <small>Academic Tracker</small>
          </div>

          <button
            className="close-nav"
            onClick={() => setMobileNav(false)}
          >
            <X />
          </button>
        </div>

        <div className="nav-label">WORKSPACE</div>

        {nav.map(([n, I]) => (
          <button
            key={n}
            className={`nav-item ${page === n ? 'active' : ''}`}
            onClick={() => {
              setPage(n);
              setMobileNav(false);
            }}
          >
            <I size={18} />
            {n}
            {n === 'GPA Tools' && <span className="nav-dot" />}
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="mini-profile">
            <div className="avatar">
              {user.name?.[0]?.toUpperCase()}
            </div>

            <div className="profile-copy">
              <b>{user.name}</b>
              <small>Student account</small>
            </div>

            <button title="Log out" onClick={logout}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {mobileNav && (
        <div
          className="scrim"
          onClick={() => setMobileNav(false)}
        />
      )}

      <main className="main">
        <header className="topbar">
          <button
            className="menu-btn"
            onClick={() => setMobileNav(true)}
          >
            <Menu />
          </button>

          <div>
            <span className="crumb">Workspace /</span>
            {' '}
            <b>{page}</b>
          </div>

          <div className="top-right">
            <span className="online-dot" />
            <span>Personal workspace</span>

            <div className="avatar small">
              {user.name?.[0]?.toUpperCase()}
            </div>
          </div>
        </header>

        <div className="content">
          {notice && (
            <div className="notice" onClick={() => setNotice('')}>
              {notice}
              <button>×</button>
            </div>
          )}

          {page === 'Dashboard' && (
            <Dashboard
              user={user}
              analytics={analytics}
              semesters={semesters}
              setPage={setPage}
            />
          )}

          {page === 'Semesters' && (
            <Semesters
              semesters={semesters}
              scales={scales}
              act={act}
            />
          )}

          {page === 'Academic Work' && (
            <AcademicWork
              semesters={semesters}
              act={act}
            />
          )}

          
          {page === 'GPA Tools' && (
            <Tools
              semesters={semesters}
              scales={scales}
              act={act}
            />
          )}


          {page === 'Analytics' && (
            <Analytics
              analytics={analytics}
              semesters={semesters}
            />
          )}

          {page === 'Grading Scales' && (
            <Scales
              scales={scales}
              act={act}
            />
          )}

          {page === 'Reports' && (
            <Reports
              analytics={analytics}
              semesters={semesters}
            />
          )}

          {page === 'Profile' && (
            <Profile
              user={user}
              act={act}
              setUser={setUser}
            />
          )}
        </div>
      </main>
    </div>
  );
}
function Auth({onLogin}){const[mode,setMode]=useState('login'),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false);const submit=async e=>{e.preventDefault();setLoading(true);setError('');try{const d=await api(`/auth/${mode}`,{method:'POST',body:JSON.stringify({name,email,password})});localStorage.setItem('sapt_token',d.token);onLogin(d.user)}catch(e){setError(e.message)}finally{setLoading(false)}};return <div className="auth-wrap"><div className="auth-card"><div className="auth-brand"><div className="brand-mark"><GraduationCap/></div><div><b>SAPT</b><small>Academic Performance Tracker</small></div></div><div className="auth-intro"><span className="eyebrow">YOUR ACADEMIC COMPANION</span><h1>{mode==='login'?'Welcome back.':'Create your account.'}</h1><p>{mode==='login'?'Sign in to continue tracking your academic progress.':'Set up your personal academic workspace in minutes.'}</p></div><form onSubmit={submit} className="form-stack">{mode==='register'&&<Field label="Full name"><input required value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Alex Tan"/></Field>}<Field label="Email address"><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></Field><Field label="Password"><input required minLength="8" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></Field>{error&&<div className="error">{error}</div>}<button className="primary full" disabled={loading}>{loading?'Please wait…':mode==='login'?'Sign in':'Create account'}</button></form><div className="auth-switch">{mode==='login'?"Don't have an account?":"Already have an account?"} <button onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'Create one':'Sign in'}</button></div><p className="auth-foot">Your academic records are private to your account.</p></div></div>}
function Field({label,children}){return <label className="field"><span>{label}</span>{children}</label>}
function Dashboard({user,analytics,semesters,setPage}){const recent=semesters.slice(-3).reverse();return <><div className="welcome-row"><div><span className="eyebrow">YOUR OVERVIEW</span><h1>Good to see you, {user.name?.split(' ')[0]} <span>✦</span></h1><p>Here’s a snapshot of your academic progress.</p></div><button className="primary" onClick={()=>setPage('Semesters')}><Plus size={17}/> Add semester</button></div><div className="stats-grid"><Stat icon={GraduationCap} label="Cumulative CGPA" value={fmt(analytics.cgpa)} sub="Across all recorded semesters" tone="violet"/><Stat icon={BookOpen} label="Semesters recorded" value={semesters.length} sub="Your academic timeline" tone="blue"/><Stat icon={Layers} label="Credits completed" value={analytics.totalCredits} sub="Credits with recorded grades" tone="green"/><Stat icon={Target} label="Latest semester GPA" value={fmt(semesters.length?semesters[semesters.length-1].gpa:null)} sub="Based on graded subjects" tone="orange"/></div><div className="dashboard-grid"><section className="panel chart-panel"><div className="panel-head"><div><h3>Academic progress</h3><p>Your GPA and CGPA over time</p></div><button className="text-btn" onClick={()=>setPage('Analytics')}>View analytics <ArrowUpRight size={15}/></button></div>{analytics.semesters.length?<div className="chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={analytics.semesters}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0f5"/><XAxis dataKey="semester_name" tick={{fontSize:11,fill:'#8b94a7'}}/><YAxis domain={[0,4]} tick={{fontSize:11,fill:'#8b94a7'}}/><Tooltip/><Line type="monotone" dataKey="gpa" name="Semester GPA" stroke="#6475e8" strokeWidth={3} dot={{r:4}}/><Line type="monotone" dataKey="cgpa" name="CGPA" stroke="#18a78b" strokeWidth={3} dot={{r:4}}/></LineChart></ResponsiveContainer></div>:<Empty title="Your progress chart will appear here" text="Add your first semester and subjects to start tracking your results." action={()=>setPage('Semesters')}/>}</section><section className="panel quick-panel"><div className="panel-head"><div><h3>Academic tools</h3><p>Plan your next step</p></div></div><Quick icon={Calculator} title="What-if GPA simulator" text="Explore how different grades affect your GPA." onClick={()=>setPage('GPA Tools')}/><Quick icon={Target} title="Target CGPA calculator" text="Find the GPA you need to reach your goal." onClick={()=>setPage('GPA Tools')}/><Quick icon={ChartNoAxesCombined} title="Performance analytics" text="Review your academic trends." onClick={()=>setPage('Analytics')}/></section></div><section className="panel recent-panel"><div className="panel-head"><div><h3>Recent semesters</h3><p>Your latest academic records</p></div><button className="text-btn" onClick={()=>setPage('Semesters')}>All semesters <ArrowUpRight size={15}/></button></div>{recent.length?<div className="table-wrap"><table><thead><tr><th>SEMESTER</th><th>ACADEMIC YEAR</th><th>SUBJECTS</th><th>CREDITS</th><th>GPA</th></tr></thead><tbody>{recent.map(s=><tr key={s.semester_id}><td><b>{s.semester_name}</b></td><td>{s.academic_year}</td><td>{s.subjects?.length||0}</td><td>{s.credits}</td><td><span className="gpa-pill">{fmt(s.gpa)}</span></td></tr>)}</tbody></table></div>:<Empty title="No semesters yet" text="Create a semester to start recording your subjects and grades." action={()=>setPage('Semesters')}/>}</section></>}
function Stat({icon:Icon,label,value,sub,tone}){return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div>}
function Quick({icon:Icon,title,text,onClick}){return <button className="quick-link" onClick={onClick}><div className="quick-icon"><Icon size={18}/></div><div><b>{title}</b><small>{text}</small></div><ArrowUpRight size={16}/></button>}
function Empty({title,text,action}){return <div className="empty"><div className="empty-icon"><BookOpen/></div><b>{title}</b><p>{text}</p>{action&&<button className="secondary" onClick={action}>Get started</button>}</div>}
function Semesters({semesters,scales,act}) {
  const [show,setShow] = useState(false);
  const [name,setName] = useState('Semester 1');
  const [year,setYear] = useState('2026');
  const [scale,setScale] = useState('');

  useEffect(() => {
    if (scales.length && !scale) {
      setScale(String(scales[0].scale_id));
    }
  }, [scales]);

  const create = e => {
    e.preventDefault();

    act(async () => {
      await api('/semesters', {
        method: 'POST',
        body: JSON.stringify({
          semester_name: name,
          academic_year: year,
          scale_id: Number(scale)
        })
      });

      setShow(false);
      setName('Semester 1');
    });
  };

  return (
    <>
      <PageTitle
        eyebrow="ACADEMIC RECORDS"
        title="Semesters"
        text="Organise your academic history semester by semester."
        action={
          <button className="primary" onClick={() => setShow(!show)}>
            <Plus size={17}/> New semester
          </button>
        }
      />

      {show && (
        <form className="panel inline-form" onSubmit={create}>
          <Field label="Semester name">
            <input
              required
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </Field>

          <Field label="Academic year">
            <input
              required
              value={year}
              onChange={e => setYear(e.target.value)}
              placeholder="2026"
            />
          </Field>

          <Field label="Grading scale">
            <select
              value={scale}
              onChange={e => setScale(e.target.value)}
              required
            >
              {scales.map(s => (
                <option key={s.scale_id} value={s.scale_id}>
                  {s.scale_name}
                </option>
              ))}
            </select>
          </Field>

          <button className="primary" disabled={!scale}>
            Create semester
          </button>
        </form>
      )}

      {semesters.length === 0 ? (
        <div className="panel">
          <Empty
            title="No semesters added"
            text="Add your first semester to begin entering academic results."
            action={() => setShow(true)}
          />
        </div>
      ) : (
        <div className="semester-list">
          {semesters.map(s => (
            <div className="panel semester-card" key={s.semester_id}>
              <div className="semester-top">
                <div>
                  <span className="eyebrow">{s.academic_year}</span>
                  <h3>{s.semester_name}</h3>
                  <small>
                    {s.scale_name} · {s.subjects.length} subjects · {s.credits} graded credits
                  </small>
                </div>

                <div className="semester-score">
                  <span>SEMESTER GPA</span>
                  <b>{fmt(s.gpa)}</b>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>SUBJECT</th>
                      <th>CODE</th>
                      <th>CREDITS</th>
                      <th>GRADE</th>
                      <th>POINT</th>
                    </tr>
                  </thead>

                  <tbody>
                    {s.subjects.map(sub => (
                      <tr key={sub.subject_id}>
                        <td><b>{sub.subject_name}</b></td>
                        <td>{sub.subject_code || '—'}</td>
                        <td>{sub.credit_hours}</td>
                        <td>
                          {sub.grade || (
                            <span className="muted">Not graded</span>
                          )}
                        </td>
                        <td>
                          {sub.grade_point == null
                            ? '—'
                            : fmt(sub.grade_point)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="semester-actions">
                <button
                  className="primary"
                  onClick={() => window.dispatchEvent(
                    new CustomEvent('edit-semester', {
                      detail: s.semester_id
                    })
                  )}
                >
                  <Pencil size={15}/> Edit semester
                </button>
              </div>

              <SemesterEditor
                semester={s}
                scales={scales}
                act={act}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function SemesterEditor({semester,scales,act}) {
  const [open,setOpen] = useState(false);
  const [name,setName] = useState(semester.semester_name);
  const [year,setYear] = useState(String(semester.academic_year));
  const [editingSubject,setEditingSubject] = useState(null);
  const [adding,setAdding] = useState(false);

  useEffect(() => {
    const handler = e => {
      if (e.detail === semester.semester_id) {
        setName(semester.semester_name);
        setYear(String(semester.academic_year));
        setOpen(true);
      }
    };

    window.addEventListener('edit-semester', handler);
    return () => window.removeEventListener('edit-semester', handler);
  }, [semester]);

  const saveSemester = e => {
    e.preventDefault();

    act(async () => {
      await api(`/semesters/${semester.semester_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          semester_name: name,
          academic_year: year
        })
      });
    });
  };

  const deleteSemester = () => {
    if (!window.confirm(
      `Delete ${semester.semester_name} and all its subjects?`
    )) return;

    act(async () => {
      await api(`/semesters/${semester.semester_id}`, {
        method: 'DELETE'
      });
    });
  };

  const addSubject = async data => {
    await api(`/semesters/${semester.semester_id}/subjects`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  };

  const updateSubject = async (id,data) => {
    await api(`/subjects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  };

  const removeSubject = id => {
    if (!window.confirm('Delete this subject?')) return;

    act(() => api(`/subjects/${id}`, {
      method: 'DELETE'
    }));
  };

  if (!open) return null;

  return (
    <div className="semester-editor">
      <div className="panel-head">
        <div>
          <h3>Edit semester</h3>
          <p>Manage this semester and its subjects.</p>
        </div>
        <button
          className="secondary"
          type="button"
          onClick={() => setOpen(false)}
        >
          Close
        </button>
      </div>

      <form className="inline-form" onSubmit={saveSemester}>
        <Field label="Semester name">
          <input
            required
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </Field>

        <Field label="Academic year">
          <input
            required
            value={year}
            onChange={e => setYear(e.target.value)}
          />
        </Field>

        <button className="primary">Save semester details</button>
      </form>

      <div className="editor-subject-heading">
        <h3>Manage subjects</h3>
        <button
          className="secondary"
          type="button"
          onClick={() => {
            setAdding(!adding);
            setEditingSubject(null);
          }}
        >
          <Plus size={15}/> Add subject
        </button>
      </div>

      {adding && (
        <SubjectForm
          semester={semester}
          onCancel={() => setAdding(false)}
          onSave={data => act(async () => {
            await addSubject(data);
            setAdding(false);
          })}
        />
      )}

      {semester.subjects.map(subject => (
        <div className="editor-subject" key={subject.subject_id}>
          {editingSubject === subject.subject_id ? (
            <SubjectForm
              semester={semester}
              subject={subject}
              onCancel={() => setEditingSubject(null)}
              onSave={data => act(async () => {
                await updateSubject(subject.subject_id,data);
                setEditingSubject(null);
              })}
            />
          ) : (
            <>
              <div>
                <b>{subject.subject_name}</b>
                <small>
                  {subject.subject_code || 'No code'} ·
                  {' '}{subject.credit_hours} credits ·
                  {' '}{subject.grade || 'Not graded'}
                </small>
              </div>

              <div className="editor-subject-actions">
                <button
                  type="button"
                  className="scale-action-btn edit"
                  onClick={() => {
                    setEditingSubject(subject.subject_id);
                    setAdding(false);
                  }}
                >
                  <Pencil size={15}/> Edit
                </button>

                <button
                  type="button"
                  className="scale-action-btn delete"
                  onClick={() => removeSubject(subject.subject_id)}
                >
                  <Trash2 size={15}/> Delete
                </button>
              </div>
            </>
          )}
        </div>
      ))}

      <div className="semester-editor-footer">
        <button
          type="button"
          className="text-danger"
          onClick={deleteSemester}
        >
          <Trash2 size={15}/> Delete this semester
        </button>
      </div>
    </div>
  );
}
function SubjectForm({semester,subject,onSave,onCancel}) {
  const [name,setName] = useState(subject?.subject_name || '');
  const [code,setCode] = useState(subject?.subject_code || '');
  const [credits,setCredits] = useState(
    String(subject?.credit_hours ?? 3)
  );
  const [grade,setGrade] = useState(subject?.grade || '');

  const grades = semester.scale_items?.map(x => x.grade) ||
    ['A','A-','B+','B','B-','C+','C','D','F'];

  const submit = e => {
    e.preventDefault();

    onSave({
      subject_name: name,
      subject_code: code,
      credit_hours: Number(credits),
      grade
    });
  };

  return (
    <form className="subject-form" onSubmit={submit}>
      <Field label="Subject name">
        <input
          required
          value={name}
          onChange={e => setName(e.target.value)}
        />
      </Field>

      <Field label="Subject code">
        <input
          value={code}
          onChange={e => setCode(e.target.value)}
        />
      </Field>

      <Field label="Credit hours">
        <input
          required
          type="number"
          min="0.5"
          step="0.5"
          value={credits}
          onChange={e => setCredits(e.target.value)}
        />
      </Field>

      <Field label="Grade">
        <select
          value={grade}
          onChange={e => setGrade(e.target.value)}
        >
          <option value="">Not graded yet</option>
          {grades.map(g => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      </Field>

      <button className="primary">
        {subject ? 'Save changes' : 'Add subject'}
      </button>

      <button
        type="button"
        className="secondary"
        onClick={onCancel}
      >
        Cancel
      </button>
    </form>
  );
}
function AddSubject({semester,act}){const[open,setOpen]=useState(false),[code,setCode]=useState(''),[name,setName]=useState(''),[credits,setCredits]=useState('3'),[grade,setGrade]=useState('');const grades=semester.scale_items?.map(x=>x.grade)||['A','A-','B+','B','B-','C+','C','D','F'];const submit=e=>{e.preventDefault();act(async()=>{await api(`/semesters/${semester.semester_id}/subjects`,{method:'POST',body:JSON.stringify({subject_code:code,subject_name:name,credit_hours:Number(credits),grade})});setName('');setCode('');setGrade('');setOpen(false)})};return <>{open?<form className="subject-form" onSubmit={submit}><Field label="Subject name"><input required value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Database Systems"/></Field><Field label="Subject code"><input value={code} onChange={e=>setCode(e.target.value)} placeholder="e.g. XDCS2054N"/></Field><Field label="Credit hours"><input required type="number" min="0.5" step="0.5" value={credits} onChange={e=>setCredits(e.target.value)}/></Field><Field label="Grade"><select value={grade} onChange={e=>setGrade(e.target.value)}><option value="">Not graded yet</option>{grades.map(g=><option key={g}>{g}</option>)}</select></Field><button className="primary">Save subject</button><button type="button" className="secondary" onClick={()=>setOpen(false)}>Cancel</button></form>:<button className="add-subject" onClick={()=>setOpen(true)}><Plus size={16}/> Add subject to {semester.semester_name}</button>}</>}
function Tools({ semesters, scales, act }) {
  const [semester, setSemester] = useState('');
  const [selected, setSelected] = useState({});
  const [target, setTarget] = useState('3.50');
  const [remaining, setRemaining] = useState('30');
  const [sim, setSim] = useState(null);
  const [goal, setGoal] = useState(null);

  useEffect(() => {
    if (semesters.length && !semester) {
      setSemester(String(semesters[0].semester_id));
    }
  }, [semesters]);

  const current = semesters.find(
    s => String(s.semester_id) === semester
  );

  const simulate = () =>
    act(async () => {
      const grades = Object.entries(selected).map(
        ([subject_id, grade]) => ({
          subject_id: Number(subject_id),
          grade
        })
      );

      const r = await api('/simulator/gpa', {
        method: 'POST',
        body: JSON.stringify({
          semester_id: Number(semester),
          grades
        })
      });

      setSim(r);
    });

  const calcGoal = () =>
    act(async () => {
      const r = await api('/simulator/target-cgpa', {
        method: 'POST',
        body: JSON.stringify({
          target_cgpa: Number(target),
          remaining_credits: Number(remaining)
        })
      });

      setGoal(r);
    });

  return (
    <>
      <PageTitle
        eyebrow="ACADEMIC PLANNING"
        title="GPA tools"
        text="Explore possible outcomes and plan your academic goals."
      />

      <div className="tool-grid">
        {/* WHAT-IF GPA SIMULATOR */}
        <section className="panel tool-card">
          <div className="tool-heading">
            <div className="tool-icon violet">
              <Calculator />
            </div>

            <div>
              <h3>What-if GPA simulator</h3>
              <p>
                Try different grades without changing your saved results.
              </p>
            </div>
          </div>

          {semesters.length ? (
            <>
              <Field label="Choose semester">
                <select
                  value={semester}
                  onChange={e => {
                    setSemester(e.target.value);
                    setSim(null);
                    setSelected({});
                  }}
                >
                  {semesters.map(s => (
                    <option
                      key={s.semester_id}
                      value={s.semester_id}
                    >
                      {s.semester_name} · {s.academic_year}
                    </option>
                  ))}
                </select>
              </Field>

              {current?.subjects?.length ? (
                <div className="sim-subjects">
                  {current.subjects.map(s => (
                    <div className="sim-row" key={s.subject_id}>
                      <div>
                        <b>{s.subject_name}</b>
                        <small>
                          {s.credit_hours} credits · current:{' '}
                          {s.grade || 'Not graded'}
                        </small>
                      </div>

                      <select
                        value={
                          selected[s.subject_id] ?? s.grade ?? ''
                        }
                        onChange={e =>
                          setSelected({
                            ...selected,
                            [s.subject_id]: e.target.value
                          })
                        }
                      >
                        <option value="">No grade</option>

                        {(
                          current.scale_items ||
                          ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F']
                            .map(grade => ({ grade }))
                        ).map(x => (
                          <option key={x.grade}>
                            {x.grade}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">
                  Add subjects to this semester first.
                </p>
              )}

              <button
                className="primary full"
                onClick={simulate}
                disabled={!current?.subjects?.length}
              >
                Calculate simulated GPA
              </button>

              {sim && (
                <div className="result-box">
                  <span>SIMULATED GPA</span>
                  <strong>{fmt(sim.gpa)}</strong>
                  <small>
                    {sim.credits} graded credits · {sim.weightedPoints}{' '}
                    weighted points
                  </small>
                </div>
              )}
            </>
          ) : (
            <Empty
              title="Add a semester first"
              text="The simulator needs subjects and credit hours to calculate a result."
            />
          )}
        </section>

        {/* TARGET CGPA CALCULATOR */}
        <section className="panel tool-card">
          <div className="tool-heading">
            <div className="tool-icon green">
              <Target />
            </div>

            <div>
              <h3>Target CGPA calculator</h3>
              <p>
                Find the average GPA needed to reach your desired CGPA.
              </p>
            </div>
          </div>

          <div className="form-stack">
            <Field label="Desired CGPA">
              <input
                type="number"
                min="0"
                max="4"
                step="0.01"
                value={target}
                onChange={e => setTarget(e.target.value)}
              />
            </Field>

            <Field label="Remaining credit hours">
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={remaining}
                onChange={e => setRemaining(e.target.value)}
              />
            </Field>

            <button
              className="primary full"
              onClick={calcGoal}
            >
              Calculate required GPA
            </button>
          </div>

          {goal && (
            <div
              className={`result-box ${
                goal.achievable ? '' : 'warning'
              }`}
            >
              <span>REQUIRED FUTURE GPA</span>
              <strong>{fmt(goal.requiredGpa)}</strong>

              <b>
                {goal.achievable
                  ? 'Target is achievable'
                  : 'Target is not achievable'}
              </b>

              <small>
                Current CGPA: {fmt(goal.currentCgpa)} · Completed credits:{' '}
                {goal.completedCredits}
              </small>

              <small>
                Maximum possible final CGPA:{' '}
                {fmt(goal.maximumPossibleCgpa)}
              </small>
            </div>
          )}
        </section>
      </div>

      {/* GRADING SCALE MANAGEMENT */}
      <div className="grading-scale-section">
        <Scales scales={scales} act={act} />
      </div>
    </>
  );
}
function Analytics({analytics,semesters}) {
  const data = analytics.semesters;

  const subjects = semesters
    .flatMap(s => s.subjects || [])
    .filter(s => s.grade_point != null);

  const gradePriority = [
    'A+', 'A', 'A-', 'B+', 'B', 'B-',
    'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F'
  ];

  const priority = new Map(
    gradePriority.map((grade, index) => [grade, index])
  );

  const distribution = Object.values(
    subjects.reduce((result, subject) => {
      const grade = subject.grade;

      if (!result[grade]) {
        result[grade] = {
          grade,
          count: 0,
          totalPoints: 0
        };
      }

      result[grade].count += 1;
      result[grade].totalPoints += Number(subject.grade_point);

      return result;
    }, {})
  )
  .map(item => ({
    ...item,
    averagePoint: item.totalPoints / item.count
  }))
  .sort((a, b) =>
    b.averagePoint - a.averagePoint ||
    (priority.get(a.grade) ?? 999) -
    (priority.get(b.grade) ?? 999) ||
    a.grade.localeCompare(b.grade)
  );

  return (
    <>
      <PageTitle
        eyebrow="PERFORMANCE INSIGHTS"
        title="Analytics"
        text="Understand your academic performance across semesters."
      />

      <div className="stats-grid three">
        <Stat
          icon={GraduationCap}
          label="Current CGPA"
          value={fmt(analytics.cgpa)}
          sub="Cumulative weighted average"
          tone="violet"
        />
        <Stat
          icon={Layers}
          label="Total credits"
          value={analytics.totalCredits}
          sub="Credits with grades"
          tone="green"
        />
        <Stat
          icon={BookOpen}
          label="Graded subjects"
          value={subjects.length}
          sub="Across all semesters"
          tone="blue"
        />
      </div>

      <div className="dashboard-grid analytics-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>GPA and CGPA trend</h3>
              <p>Semester-by-semester performance</p>
            </div>
          </div>

          {data.length ? (
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false}/>
                  <XAxis dataKey="semester_name" tick={{fontSize:11}}/>
                  <YAxis domain={[0,4]}/>
                  <Tooltip/>
                  <Line dataKey="gpa" name="GPA" stroke="#6878e8" strokeWidth={3}/>
                  <Line dataKey="cgpa" name="CGPA" stroke="#16a085" strokeWidth={3}/>
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty
              title="No analytics yet"
              text="Add graded subjects to see your performance."
            />
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Grade distribution</h3>
              <p>Number of subjects per grade</p>
            </div>
          </div>

          {distribution.length ? (
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false}/>
                  <XAxis dataKey="grade"/>
                  <YAxis allowDecimals={false}/>
                  <Tooltip/>
                  <Bar dataKey="count" fill="#7a86e8" radius={[6,6,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty
              title="No grades recorded"
              text="Add grades to your subjects to see distribution."
            />
          )}
        </section>
      </div>
    </>
  );
}
function Scales({ scales, act }) {
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('My grading scale');

  const defaultRows = [
    { grade: 'A', grade_point: '4.00' },
    { grade: 'A-', grade_point: '3.67' },
    { grade: 'B+', grade_point: '3.33' },
    { grade: 'B', grade_point: '3.00' },
    { grade: 'C', grade_point: '2.00' },
    { grade: 'F', grade_point: '0.00' }
  ];

  const [rows, setRows] = useState(defaultRows);

  // Open form to create a new grading scale
  const openCreate = () => {
    setEditingId(null);
    setName('My grading scale');
    setRows(defaultRows.map(r => ({ ...r })));
    setShow(true);
  };

  // Open form to edit an existing grading scale
  const openEdit = (scale) => {
    setEditingId(scale.scale_id);
    setName(scale.scale_name);

    setRows(
      scale.items.map(item => ({
        grade: item.grade,
        grade_point: item.grade_point == null
          ? 'NO_POINTS'
          : String(item.grade_point)
      }))
    );

    setShow(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Save a new or edited grading scale
  const submit = (e) => {
    e.preventDefault();

    const cleanName = name.trim();

    const cleanRows = rows.map(r => ({
      grade: r.grade.trim(),
      grade_point:
        r.grade_point === 'NO_POINTS'
          ? null
          : r.grade_point.trim() === ''
            ? NaN
            : Number(r.grade_point)
    }));

    if (!cleanName || cleanRows.length === 0) {
      alert('Please provide a scale name and at least one grade.');
      return;
    }

    if (cleanRows.some(r =>
      !r.grade ||
      (
        r.grade_point !== null &&
        (
          !Number.isFinite(r.grade_point) ||
          r.grade_point < 0 ||
          r.grade_point > 4
        )
      )
    )) {
      alert('Please enter a valid grade and grade point between 0 and 4, or select No Points.');
      return;
    }

    if (
      new Set(cleanRows.map(r => r.grade.toUpperCase())).size !==
      cleanRows.length
    ) {
      alert('Duplicate grades are not allowed.');
      return;
    }

    act(async () => {
      await api(
        editingId
          ? `/grading-scales/${editingId}`
          : '/grading-scales',
        {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify({
            scale_name: cleanName,
            items: cleanRows
          })
        }
      );

      setShow(false);
      setEditingId(null);
    });
  };

  // Change the default grading scale
  const setDefaultScale = (scale) => {
    if (Number(scale.is_default) === 1) return;

    const confirmed = window.confirm(
      `Set "${scale.scale_name}" as your default grading scale?`
    );

    if (!confirmed) return;

    act(() =>
      api(`/grading-scales/${scale.scale_id}/default`, {
        method: 'PUT'
      })
    );
  };

  // Delete a custom grading scale
  const deleteScale = (scale) => {
    if (Number(scale.is_default) === 1) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${scale.scale_name}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    act(async () => {
      await api(`/grading-scales/${scale.scale_id}`, {
        method: 'DELETE'
      });
    });
  };

  return (
    <>
      <PageTitle
        eyebrow="PERSONAL SETTINGS"
        title="Grading scales"
        text="Create and customise grading scales to match your institution's academic system."
        action={
          <button className="primary" onClick={openCreate}>
            <Plus size={17} />
            Create scale
          </button>
        }
      />

      {/* Create and Edit Form */}
      {show && (
        <form className="panel scale-form" onSubmit={submit}>
          <div className="scale-form-heading">
            <div>
              <h3>
                {editingId ? 'Edit grading scale' : 'Create grading scale'}
              </h3>
              <p>
                {editingId
                  ? 'Update the name and grade-point values of this scale.'
                  : 'Add your own grades and corresponding grade points.'}
              </p>
            </div>
          </div>

          <Field label="Scale name">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              required
              maxLength={100}
              placeholder="e.g. University 4.0 Scale"
            />
          </Field>

          <div className="scale-table-heading">
            <span>Grade</span>
            <span>Grade point</span>
            <span>Action</span>
          </div>

          <div className="scale-rows">
            {rows.map((r, i) => (
              <div className="scale-row" key={i}>
                <input
                  aria-label="Grade"
                  value={r.grade}
                  placeholder="e.g. A"
                  onChange={e =>
                    setRows(rows.map((x, j) =>
                      j === i
                        ? { ...x, grade: e.target.value }
                        : x
                    ))
                  }
                  required
                />

                <div className="grade-point-field">
                  <select
                    aria-label="Grade point condition"
                    value={
                      r.grade_point === 'NO_POINTS'
                        ? 'NO_POINTS'
                        : 'POINTS'
                    }
                    onChange={e =>
                      setRows(rows.map((x, j) =>
                        j === i
                          ? {
                              ...x,
                              grade_point:
                                e.target.value === 'NO_POINTS'
                                  ? 'NO_POINTS'
                                  : x.grade_point === 'NO_POINTS'
                                    ? '0.00'
                                    : x.grade_point
                            }
                          : x
                      ))
                    }
                  >
                    <option value="POINTS">Points</option>
                    <option value="NO_POINTS">No Points</option>
                  </select>

                  {r.grade_point === 'NO_POINTS' ? (
                    <span className="no-points-label">
                      Not counted in GPA/CGPA
                    </span>
                  ) : (
                    <input
                      aria-label="Grade point"
                      type="number"
                      min="0"
                      max="4"
                      step="0.01"
                      value={r.grade_point}
                      onChange={e =>
                        setRows(rows.map((x, j) =>
                          j === i
                            ? { ...x, grade_point: e.target.value }
                            : x
                        ))
                      }
                      placeholder="e.g. 4.00"
                      required
                    />
                  )}
                </div>

                <button
                  type="button"
                  className="icon-btn danger"
                  title="Remove grade"
                  onClick={() =>
                    setRows(rows.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="secondary"
            onClick={() =>
              setRows([
                ...rows,
                { grade: '', grade_point: '0.00' }
              ])
            }
          >
            <Plus size={15} />
            Add grade
          </button>

          <div className="scale-form-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setShow(false);
                setEditingId(null);
              }}
            >
              Cancel
            </button>

            <button type="submit" className="primary">
              {editingId ? 'Save changes' : 'Create grading scale'}
            </button>
          </div>
        </form>
      )}

      {/* Grading Scale Cards */}
      <div className="scale-grid">
        {scales.map(s => (
          <div className="panel scale-card" key={s.scale_id}>
            <div className="scale-card-header">
              <div className="scale-card-info">
                <h3>{s.scale_name}</h3>
                <p>{s.items.length} grade entries</p>
              </div>

              <div className="scale-card-actions">
                {Number(s.is_default) === 1 ? (
                  <span className="tag">Default</span>
                ) : (
                  <>
                    <span className="tag">Custom</span>
                    <button
                      type="button"
                      className="scale-action-btn"
                      onClick={() => setDefaultScale(s)}
                      title="Set as default grading scale"
                    >
                      Set as Default
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="scale-action-btn edit"
                  onClick={() => openEdit(s)}
                  title="Edit grading scale"
                >
                  <Pencil size={15} />
                  <span>Edit</span>
                </button>

                {Number(s.is_default) !== 1 && (
                  <button
                    type="button"
                    className="scale-action-btn delete"
                    onClick={() => deleteScale(s)}
                    title="Delete grading scale"
                  >
                    <Trash2 size={15} />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grade-grid">
              {s.items.map(i => (
                <div className="grade-chip" key={i.item_id}>
                  <b>{i.grade}</b>
                  <span>
                    {i.grade_point == null
                      ? 'No Points'
                      : fmt(i.grade_point)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="helper-note">
        A grading scale is selected when you create a semester.
        Existing semester grades are retained as saved grade-point values.
        Editing a scale changes its available grade entries, not previously
        saved grade-point values.
      </p>
    </>
  );
}
function AcademicWork({ semesters, act }) {
  const [files, setFiles] = useState([]);
  const [uploadSemester, setUploadSemester] = useState('');
  const [filterSemester, setFilterSemester] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [workCategory, setWorkCategory] = useState('Assignment');
  const [workStatus, setWorkStatus] = useState('In Progress');
  const [dueDate, setDueDate] = useState('');
  const [file, setFile] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [editing, setEditing] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uploadSemester && semesters.length) {
      setUploadSemester(String(semesters[0].semester_id));
    }
  }, [semesters, uploadSemester]);

  const loadFiles = async () => {
    try {
      setLoading(true);
      const result = await api('/academic-files');
      setFiles(result);
    } catch (error) {
      console.error('Could not load academic files:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, []);

  const bytes = value => {
    if (!value) return '0 B';

    const units = ['B', 'KB', 'MB', 'GB'];
    let size = Number(value);
    let index = 0;

    while (size >= 1024 && index < units.length - 1) {
      size /= 1024;
      index++;
    }

    return `${size.toFixed(1)} ${units[index]}`;
  };

  const getSemesterName = id => {
    const semester = semesters.find(
      s => Number(s.semester_id) === Number(id)
    );

    return semester
      ? `${semester.semester_name} · ${semester.academic_year}`
      : 'Semester';
  };

  const getFileIcon = filename => {
    const extension = filename?.split('.').pop()?.toLowerCase();

    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension)) {
      return FileImage;
    }

    if (['xls', 'xlsx', 'csv'].includes(extension)) {
      return FileSpreadsheet;
    }

    if (['zip', 'rar', '7z'].includes(extension)) {
      return FileArchive;
    }

    return FileText;
  };

  const chooseFile = selectedFile => {
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const upload = e => {
    e.preventDefault();

    if (!file) {
      alert('Please choose a file first.');
      return;
    }

    if (!uploadSemester) {
      alert('Please select a semester.');
      return;
    }

    if (!title.trim()) {
      alert('Please enter a work title.');
      return;
    }

    act(async () => {
      const data = new FormData();

      data.append('file', file);
      data.append('semester_id', uploadSemester);
      data.append('title', title.trim());
      data.append('description', description);
      data.append('category', workCategory);
      data.append('status', workStatus);

      if (dueDate) {
        data.append('due_date', dueDate);
      }

      await api('/academic-files', {
        method: 'POST',
        body: data
      });

      setTitle('');
      setDescription('');
      setDueDate('');
      setFile(null);
      setWorkCategory('Assignment');
      setWorkStatus('In Progress');
      setFileInputKey(key => key + 1);

      await loadFiles();
    });
  };

  const update = (item, values) => {
    act(async () => {
      await api(`/academic-files/${item.file_id}`, {
        method: 'PUT',
        body: JSON.stringify(values)
      });

      setEditing(null);
      await loadFiles();
    });
  };

  const remove = item => {
    if (!window.confirm(
      `Delete "${item.title}" and its uploaded file?`
    )) return;

    act(async () => {
      await api(`/academic-files/${item.file_id}`, {
        method: 'DELETE'
      });

      await loadFiles();
    });
  };

  const download = async item => {
    try {
      const base = (
        import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
      ).replace(/\/$/, '');

      const response = await fetch(
        `${base}/academic-files/${item.file_id}/download`,
        {
          headers: {
            Authorization: `Bearer ${token()}`
          }
        }
      );

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Download failed.');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = item.file_name;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      alert(error.message || 'Could not download this file.');
    }
  };

  const filtered = files.filter(item => {
    const matchesSearch =
      `${item.title} ${item.file_name} ${item.description || ''}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesSemester =
      !filterSemester ||
      String(item.semester_id) === filterSemester;

    const matchesStatus =
      !status || item.status === status;

    const matchesCategory =
      !category || item.category === category;

    return (
      matchesSearch &&
      matchesSemester &&
      matchesStatus &&
      matchesCategory
    );
  });

  const totalFiles = files.length;
  const inProgress = files.filter(
    item => item.status === 'In Progress'
  ).length;
  const completed = files.filter(
    item => item.status === 'Completed'
  ).length;
  const assignments = files.filter(
    item => item.category === 'Assignment'
  ).length;

  return (
    <>
      <PageTitle
        eyebrow="YOUR STUDY WORKSPACE"
        title="Academic Work"
        text="Organise your assignments, projects, notes and learning materials in one place."
      />

      {/* Overview cards */}
      <div className="academic-overview">
        <div className="academic-stat-card">
          <div className="academic-stat-icon purple">
            <FolderOpen size={20} />
          </div>
          <div>
            <span>Total files</span>
            <strong>{totalFiles}</strong>
            <small>Stored documents</small>
          </div>
        </div>

        <div className="academic-stat-card">
          <div className="academic-stat-icon orange">
            <Clock3 size={20} />
          </div>
          <div>
            <span>In progress</span>
            <strong>{inProgress}</strong>
            <small>Work to complete</small>
          </div>
        </div>

        <div className="academic-stat-card">
          <div className="academic-stat-icon green">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span>Completed</span>
            <strong>{completed}</strong>
            <small>Finished work</small>
          </div>
        </div>

        <div className="academic-stat-card">
          <div className="academic-stat-icon blue">
            <BookOpen size={20} />
          </div>
          <div>
            <span>Assignments</span>
            <strong>{assignments}</strong>
            <small>Assignment files</small>
          </div>
        </div>
      </div>

      {/* Upload section */}
      <section className="panel academic-upload-panel">
        <div className="academic-section-heading">
          <div>
            <span className="eyebrow">ADD NEW DOCUMENT</span>
            <h3>Upload academic work</h3>
            <p>Save your academic documents and keep them organised.</p>
          </div>

          <div className="academic-heading-icon">
            <CloudUpload size={23} />
          </div>
        </div>

        <form onSubmit={upload}>
          <div className="academic-form-grid">
            <Field label="Semester">
              <select
                required
                value={uploadSemester}
                onChange={e => setUploadSemester(e.target.value)}
              >
                <option value="">Select semester</option>
                {semesters.map(s => (
                  <option
                    key={s.semester_id}
                    value={s.semester_id}
                  >
                    {s.semester_name} · {s.academic_year}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Work title">
              <input
                required
                maxLength="150"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Database Systems Assignment 1"
              />
            </Field>

            <Field label="Category">
              <select
                value={workCategory}
                onChange={e => setWorkCategory(e.target.value)}
              >
                {[
                  'Assignment',
                  'Project',
                  'Notes',
                  'Presentation',
                  'Other'
                ].map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Work status">
              <select
                value={workStatus}
                onChange={e => setWorkStatus(e.target.value)}
              >
                <option>In Progress</option>
                <option>Completed</option>
              </select>
            </Field>

            <Field label="Due date (optional)">
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
              />
            </Field>

            <Field label="Description (optional)">
              <input
                maxLength="1000"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Add a short description"
              />
            </Field>
          </div>

          <div
            className={`academic-dropzone ${dragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={e => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={e => {
              e.preventDefault();
              setDragging(false);
            }}
            onDrop={e => {
              e.preventDefault();
              setDragging(false);
              chooseFile(e.dataTransfer.files?.[0]);
            }}
          >
            <input
              key={fileInputKey}
              type="file"
              id="academic-file-input"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.png,.jpg,.jpeg"
              onChange={e => chooseFile(e.target.files?.[0])}
            />

            <div className="academic-drop-icon">
              {file ? <FileText size={25} /> : <CloudUpload size={27} />}
            </div>

            <div className="academic-drop-copy">
              {file ? (
                <>
                  <strong>{file.name}</strong>
                  <span>{bytes(file.size)} · Ready to upload</span>
                </>
              ) : (
                <>
                  <strong>Drag and drop your file here</strong>
                  <span>or click below to browse your device</span>
                </>
              )}

              <label htmlFor="academic-file-input">
                {file ? 'Choose another file' : 'Browse files'}
              </label>
            </div>
          </div>

          <div className="academic-upload-footer">
            <span>
              Supported: PDF, Word, PowerPoint, Excel, ZIP and images · Max 15 MB
            </span>

            <button
              className="primary"
              type="submit"
              disabled={!semesters.length}
            >
              <Plus size={16} />
              Upload document
            </button>
          </div>
        </form>
      </section>

      {/* Academic library */}
      <section className="panel academic-library-panel">
        <div className="academic-library-heading">
          <div>
            <span className="eyebrow">YOUR DOCUMENT COLLECTION</span>
            <h3>Academic library</h3>
            <p>
              Browse and manage all your stored academic materials.
            </p>
          </div>

          <span className="academic-file-count">
            {filtered.length} {filtered.length === 1 ? 'file' : 'files'}
          </span>
        </div>

        {/* Search and filters */}
        <div className="academic-toolbar">
          <label className="academic-search-box">
            <Search size={17} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search files, titles or descriptions..."
            />
          </label>

          <select
            value={filterSemester}
            onChange={e => setFilterSemester(e.target.value)}
          >
            <option value="">All semesters</option>
            {semesters.map(s => (
              <option
                key={s.semester_id}
                value={s.semester_id}
              >
                {s.semester_name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            <option>In Progress</option>
            <option>Completed</option>
          </select>

          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {[
              'Assignment',
              'Project',
              'Notes',
              'Presentation',
              'Other'
            ].map(x => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>

        {/* File collection */}
        {loading ? (
          <div className="academic-library-empty">
            <RefreshCw className="academic-loading-icon" size={25} />
            <strong>Loading your academic files...</strong>
            <span>Please wait a moment.</span>
          </div>
        ) : filtered.length ? (
          <div className="academic-modern-file-list">
            {filtered.map(item => {
              const Icon = getFileIcon(item.file_name);

              return (
                <article
                  className="academic-modern-file"
                  key={item.file_id}
                >
                  {editing === item.file_id ? (
                    <AcademicFileEditor
                      item={item}
                      onCancel={() => setEditing(null)}
                      onSave={values => update(item, values)}
                    />
                  ) : (
                    <>
                      <div className="academic-modern-file-main">
                        <div className="academic-modern-file-icon">
                          <Icon size={23} />
                        </div>

                        <div className="academic-modern-file-info">
                          <div className="academic-modern-file-title">
                            <h4>{item.title}</h4>

                            <span className={`academic-status ${
                              item.status === 'Completed'
                                ? 'completed'
                                : 'progress'
                            }`}>
                              {item.status === 'Completed'
                                ? <CheckCircle2 size={13} />
                                : <Clock3 size={13} />}
                              {item.status}
                            </span>
                          </div>

                          <p className="academic-modern-filename">
                            {item.file_name}
                          </p>

                          {item.description && (
                            <p className="academic-modern-description">
                              {item.description}
                            </p>
                          )}

                          <div className="academic-modern-meta">
                            <span>{item.category}</span>
                            <span>{getSemesterName(item.semester_id)}</span>
                            <span>{bytes(item.file_size)}</span>

                            <span>
                              <CalendarDays size={13} />
                              {item.due_date
                                ? `Due ${String(item.due_date).slice(0, 10)}`
                                : 'No due date'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="academic-modern-actions">
                        <button
                          type="button"
                          title="Edit file details"
                          onClick={() => setEditing(item.file_id)}
                        >
                          <Pencil size={16} />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          title="Download file"
                          onClick={() => download(item)}
                        >
                          <Download size={16} />
                          <span>Download</span>
                        </button>

                        <button
                          type="button"
                          className="delete"
                          title="Delete file"
                          onClick={() => remove(item)}
                        >
                          <Trash2 size={16} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="academic-library-empty">
            <div className="academic-empty-icon">
              <FolderOpen size={30} />
            </div>

            <strong>
              {files.length
                ? 'No matching documents'
                : 'Your academic library is empty'}
            </strong>

            <span>
              {files.length
                ? 'Try changing your search or filters.'
                : 'Upload your first assignment, project or study material to get started.'}
            </span>

            {files.length > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setSearch('');
                  setFilterSemester('');
                  setStatus('');
                  setCategory('');
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}
function AcademicFileEditor({ item, onCancel, onSave }) {
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description || '');
  const [category, setCategory] = useState(item.category);
  const [status, setStatus] = useState(item.status);
  const [dueDate, setDueDate] = useState(
    item.due_date ? String(item.due_date).slice(0, 10) : ''
  );

  return (
    <form
      className="academic-modern-editor"
      onSubmit={e => {
        e.preventDefault();

        onSave({
          title: title.trim(),
          description,
          category,
          status,
          due_date: dueDate || null
        });
      }}
    >
      <div className="academic-editor-heading">
        <div>
          <span className="eyebrow">DOCUMENT SETTINGS</span>
          <h4>Edit academic work</h4>
        </div>

        <button
          type="button"
          className="academic-editor-close"
          onClick={onCancel}
        >
          <X size={18} />
        </button>
      </div>

      <div className="academic-form-grid">
        <Field label="Work title">
          <input
            required
            maxLength="150"
            value={title}
            onChange={e => setTitle(e.target.value)}
          />
        </Field>

        <Field label="Category">
          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            {[
              'Assignment',
              'Project',
              'Notes',
              'Presentation',
              'Other'
            ].map(x => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>

        <Field label="Status">
          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
          >
            <option>In Progress</option>
            <option>Completed</option>
          </select>
        </Field>

        <Field label="Due date">
          <input
            type="date"
            value={dueDate}
            onChange={e => setDueDate(e.target.value)}
          />
        </Field>

        <Field label="Description">
          <input
            maxLength="1000"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </Field>
      </div>

      <div className="academic-editor-actions">
        <button
          type="button"
          className="secondary"
          onClick={onCancel}
        >
          Cancel
        </button>

        <button type="submit" className="primary">
          <CheckCircle2 size={16} />
          Save changes
        </button>
      </div>
    </form>
  );
}
function Reports({analytics,semesters}) {
  const exportPdf = () => {
    const doc = new jsPDF();

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const tableWidth = pageWidth - margin * 2;

    // Report heading
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('Smart Academic Performance Tracker', margin, 20);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text('Academic Performance Report', margin, 29);
    doc.text(
      `Generated: ${new Date().toLocaleDateString()}`,
      margin,
      36
    );

    // Summary section
    const summaryY = 45;
    const cardGap = 5;
    const cardWidth = (tableWidth - cardGap * 2) / 3;

    const summary = [
      ['Cumulative CGPA', fmt(analytics.cgpa)],
      ['Graded Credits', String(analytics.totalCredits)],
      ['Semesters', String(semesters.length)]
    ];

    summary.forEach((item, index) => {
      const x = margin + index * (cardWidth + cardGap);

      doc.setDrawColor(210, 215, 225);
      doc.roundedRect(x, summaryY, cardWidth, 22, 2, 2);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(item[0], x + 3, summaryY + 7);

      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text(item[1], x + 3, summaryY + 16);
    });

    let y = summaryY + 34;

    semesters.forEach(semester => {
      if (y > pageHeight - 45) {
        doc.addPage();
        y = 20;
      }

      // Semester heading
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(
        `${semester.semester_name} (${semester.academic_year})`,
        margin,
        y
      );

      doc.setFontSize(10);
      doc.text(
        `Semester GPA: ${fmt(semester.gpa)}`,
        pageWidth - margin,
        y,
        { align: 'right' }
      );

      y += 7;

      // Table columns
      const columns = [
        { title: 'Subject Name', width: 65 },
        { title: 'Subject Code', width: 35 },
        { title: 'Credits', width: 22 },
        { title: 'Grade', width: 25 },
        { title: 'Grade Point', width: 33 }
      ];

      const drawRow = (values, isHeader = false) => {
        const lines = values.map((value, index) =>
          doc.splitTextToSize(
            String(value),
            columns[index].width - 4
          )
        );

        const rowHeight = Math.max(
          9,
          ...lines.map(line => line.length * 4 + 4)
        );

        if (y + rowHeight > pageHeight - 20) {
          doc.addPage();
          y = 20;
        }

        let x = margin;

        columns.forEach((column, index) => {
          if (isHeader) {
            doc.setFillColor(238, 241, 248);
            doc.setFont('helvetica', 'bold');
          } else {
            doc.setFont('helvetica', 'normal');
          }

          doc.setDrawColor(210, 215, 225);

          if (isHeader) {
            doc.rect(x, y, column.width, rowHeight, 'FD');
          } else {
            doc.rect(x, y, column.width, rowHeight, 'S');
          }

          doc.setFontSize(8);
          doc.text(lines[index], x + 2, y + 5);

          x += column.width;
        });

        y += rowHeight;
      };

      drawRow(
        columns.map(column => column.title),
        true
      );

      semester.subjects.forEach(subject => {
        const gradePoint =
          subject.grade_point == null
            ? (subject.grade ? 'No Points' : '—')
            : fmt(subject.grade_point);

        drawRow([
          subject.subject_name,
          subject.subject_code || '—',
          subject.credit_hours,
          subject.grade || 'Not graded',
          gradePoint
        ]);
      });

      y += 10;
    });

    // Page numbers
    const totalPages = doc.internal.getNumberOfPages();

    for (let page = 1; page <= totalPages; page++) {
      doc.setPage(page);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');

      doc.text(
        `SAPT Academic Report | Page ${page} of ${totalPages}`,
        pageWidth / 2,
        pageHeight - 8,
        { align: 'center' }
      );
    }

    doc.save('SAPT-Academic-Report.pdf');
  };

  return (
    <>
      <PageTitle
        eyebrow="YOUR DOCUMENTS"
        title="Reports"
        text="Export a summary of your academic records as a PDF."
      />

      <div className="panel report-card">
        <div className="report-icon">
          <FileText size={30}/>
        </div>

        <div className="report-copy">
          <h3>Academic performance report</h3>
          <p>
            Includes your overall CGPA, credit hours,
            semester GPAs and subject-level grades.
          </p>

          <div className="report-meta">
            <span>{semesters.length} semesters</span>
            <span>{analytics.totalCredits} graded credits</span>
            <span>PDF format</span>
          </div>
        </div>

        <button className="primary" onClick={exportPdf}>
          <Download size={17}/>
          Export PDF
        </button>
      </div>

      <div className="panel report-preview">
        <div className="panel-head">
          <div>
            <h3>Report preview</h3>
            <p>Summary of information included in your export</p>
          </div>
        </div>

        <div className="report-stats">
          <div>
            <span>CGPA</span>
            <b>{fmt(analytics.cgpa)}</b>
          </div>
          <div>
            <span>Credits</span>
            <b>{analytics.totalCredits}</b>
          </div>
          <div>
            <span>Semesters</span>
            <b>{semesters.length}</b>
          </div>
        </div>
      </div>
    </>
  );
}
function Profile({user,act,setUser}){const[name,setName]=useState(user.name||''),[university,setUniversity]=useState(''),[course,setCourse]=useState('');useEffect(()=>{api('/profile').then(p=>{setName(p.name||'');setUniversity(p.university||'');setCourse(p.course||'')}).catch(()=>{})},[]);return <><PageTitle eyebrow="ACCOUNT" title="Profile" text="Manage your personal and academic information."/><form className="panel profile-form" onSubmit={e=>{e.preventDefault();act(async()=>{await api('/profile',{method:'PUT',body:JSON.stringify({name,university,course})});setUser({...user,name})})}}><div className="profile-avatar">{name?.[0]?.toUpperCase()}</div><Field label="Full name"><input value={name} onChange={e=>setName(e.target.value)} required/></Field><Field label="Email address"><input value={user.email} disabled/></Field><Field label="University / College"><input value={university} onChange={e=>setUniversity(e.target.value)} placeholder="Your institution"/></Field><Field label="Course / Programme"><input value={course} onChange={e=>setCourse(e.target.value)} placeholder="e.g. Diploma in Computing Studies"/></Field><button className="primary">Save profile</button></form></>}
function PageTitle({eyebrow,title,text,action}){return <div className="page-title"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p></div>{action}</div>}
export default App;
