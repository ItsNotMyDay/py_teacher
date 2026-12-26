import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight,
  CircleHelp, Code2, FilePlus2, FileText, FolderTree, GraduationCap,
  LayoutDashboard, LoaderCircle, LogOut, Plus, Save, ShieldCheck,
  TerminalSquare, Trash2, Users, X
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import "./admin.css";

const TOKEN_KEY = "pyteacher_admin_token";

async function adminRequest(path, token, options = {}) {
  const response = await fetch("/api" + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    let message = "Не удалось выполнить запрос";
    try {
      const payload = await response.json();
      message = payload.detail || message;
    } catch {
      // Ignore non-JSON responses.
    }
    throw new Error(message);
  }
  if (response.status === 204) return null;
  return response.json();
}

function Loading({ label = "Загружаем консоль…" }) {
  return <div className="admin-loading"><LoaderCircle size={20} className="spin" />{label}</div>;
}

function Notice({ tone = "error", children, onClose }) {
  return <div className={"admin-notice " + tone}><span>{children}</span>{onClose && <button type="button" onClick={onClose}><X size={15} /></button>}</div>;
}

function Field({ label, hint, children, className = "" }) {
  return <label className={"admin-field " + className}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function TextInput(props) {
  return <input className="admin-input" {...props} />;
}

function TextArea(props) {
  return <textarea className="admin-textarea" {...props} />;
}

function ActionButton({ children, variant = "primary", ...props }) {
  return <button className={"admin-button " + variant} {...props}>{children}</button>;
}

function StatCard({ icon: Icon, label, value, note, tint }) {
  return <div className="admin-stat-card"><div className={"admin-stat-icon " + tint}><Icon size={18} /></div><span className="admin-stat-label">{label}</span><strong>{value}</strong><small>{note}</small></div>;
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await adminRequest("/auth/login", null, {
        method: "POST",
        body: JSON.stringify({ username, password })
      });
      if (response.user.role !== "admin") throw new Error("У этой учётной записи нет доступа администратора.");
      sessionStorage.setItem(TOKEN_KEY, response.access_token);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-login-page">
      <div className="admin-login-orbit orbit-a" /><div className="admin-login-orbit orbit-b" />
      <div className="admin-login-card">
        <Link to="/" className="admin-login-brand"><span><Code2 size={21} /></span><strong>pyteacher<span>.</span></strong></Link>
        <div className="admin-login-icon"><ShieldCheck size={23} /></div>
        <div className="admin-login-eyebrow">ADMIN ACCESS</div>
        <h1>Консоль управления</h1>
        <p>Войдите под учётной записью администратора, чтобы управлять учебным содержимым.</p>
        <form onSubmit={submit} className="admin-login-form">
          <Field label="Логин"><TextInput autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ADMIN_USERNAME" required /></Field>
          <Field label="Пароль"><TextInput type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Введите пароль" required /></Field>
          {error && <Notice>{error}</Notice>}
          <ActionButton type="submit" disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <ShieldCheck size={16} />}Войти в консоль</ActionButton>
        </form>
        <Link to="/" className="admin-login-back"><ArrowLeft size={14} /> Вернуться к обучению</Link>
      </div>
      <div className="admin-login-foot">PYTEACHER · CONTENT MANAGEMENT</div>
    </div>
  );
}

function flattenTopics(topics, depth = 0, output = []) {
  for (const topic of topics || []) {
    output.push({ ...topic, depth });
    flattenTopics(topic.children, depth + 1, output);
  }
  return output;
}

function findTopic(topics, id) {
  for (const topic of topics || []) {
    if (topic.id === id) return topic;
    const nested = findTopic(topic.children, id);
    if (nested) return nested;
  }
  return null;
}

function findLesson(topics, id) {
  for (const topic of topics || []) {
    const lesson = (topic.lessons || []).find((item) => item.id === id);
    if (lesson) return lesson;
    const nested = findLesson(topic.children, id);
    if (nested) return nested;
  }
  return null;
}

function AdminConsole({ token, user, onLogout }) {
  const [activeView, setActiveView] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [courses, setCourses] = useState([]);
  const [activeCourseId, setActiveCourseId] = useState(null);
  const [courseDetail, setCourseDetail] = useState(null);
  const [selection, setSelection] = useState({ type: "course", id: null });
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadOverview() {
    const data = await adminRequest("/admin/overview", token);
    setOverview(data);
  }

  async function loadCourses(preferredId = activeCourseId) {
    const data = await adminRequest("/admin/courses", token);
    setCourses(data);
    const nextId = data.some((course) => course.id === preferredId) ? preferredId : (data[0]?.id ?? null);
    setActiveCourseId(nextId);
    if (!nextId) {
      setCourseDetail(null);
      setSelection({ type: "course", id: null, create: true });
    }
  }

  async function loadCourse(courseId) {
    if (!courseId) {
      setCourseDetail(null);
      return;
    }
    const data = await adminRequest("/admin/courses/" + courseId, token);
    setCourseDetail(data);
  }

  async function refreshContent(courseId = activeCourseId) {
    await Promise.all([loadCourses(courseId), loadOverview()]);
    if (courseId) await loadCourse(courseId);
  }

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [stats, items] = await Promise.all([
          adminRequest("/admin/overview", token),
          adminRequest("/admin/courses", token)
        ]);
        if (cancelled) return;
        setOverview(stats);
        setCourses(items);
        const firstId = items[0]?.id ?? null;
        setActiveCourseId(firstId);
        setSelection({ type: "course", id: firstId, create: !firstId });
        if (firstId) {
          const detail = await adminRequest("/admin/courses/" + firstId, token);
          if (!cancelled) setCourseDetail(detail);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => { cancelled = true; };
  }, [token]);

  const topicsFlat = useMemo(() => flattenTopics(courseDetail?.topics || []), [courseDetail]);
  const selectedTopic = selection.type === "topic" ? findTopic(courseDetail?.topics, selection.id) : null;
  const selectedLesson = selection.type === "lesson" ? findLesson(courseDetail?.topics, selection.id) : null;

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }

  async function selectCourse(id) {
    setActiveCourseId(id);
    setSelection({ type: "course", id });
    setError("");
    try {
      await loadCourse(id);
    } catch (err) {
      setError(err.message);
    }
  }

  function newCourse() {
    setActiveCourseId(null);
    setCourseDetail(null);
    setSelection({ type: "course", id: null, create: true });
    setActiveView("content");
  }

  function newTopic(parentId = null) {
    if (activeCourseId) setSelection({ type: "topic", id: null, create: true, parentId });
  }

  function newLesson(topicId) {
    setSelection({ type: "lesson", id: null, create: true, topicId });
  }

  async function saveCourse(form) {
    const path = selection.create ? "/admin/courses" : "/admin/courses/" + selection.id;
    const response = await adminRequest(path, token, {
      method: selection.create ? "POST" : "PUT",
      body: JSON.stringify(form)
    });
    setActiveCourseId(response.id);
    setSelection({ type: "course", id: response.id });
    await refreshContent(response.id);
    notify(selection.create ? "Курс создан" : "Изменения курса сохранены");
  }

  async function saveTopic(form) {
    const path = selection.create ? "/admin/courses/" + activeCourseId + "/topics" : "/admin/topics/" + selection.id;
    const response = await adminRequest(path, token, {
      method: selection.create ? "POST" : "PUT",
      body: JSON.stringify(form)
    });
    await refreshContent(activeCourseId);
    setSelection({ type: "topic", id: response.id });
    notify(selection.create ? "Тема создана" : "Тема обновлена");
  }

  async function saveLesson(form) {
    const path = selection.create ? "/admin/topics/" + selection.topicId + "/lessons" : "/admin/lessons/" + selection.id;
    const response = await adminRequest(path, token, {
      method: selection.create ? "POST" : "PUT",
      body: JSON.stringify(form)
    });
    await refreshContent(activeCourseId);
    setSelection({ type: "lesson", id: response.id });
    notify(selection.create ? "Урок создан" : "Урок сохранён");
  }

  async function saveExercise(form, exerciseId) {
    const path = exerciseId ? "/admin/exercises/" + exerciseId : "/admin/lessons/" + selection.id + "/exercise";
    const response = await adminRequest(path, token, {
      method: exerciseId ? "PUT" : "POST",
      body: JSON.stringify(form)
    });
    await refreshContent(activeCourseId);
    setSelection({ type: "lesson", id: selection.id });
    notify(exerciseId ? "Задание обновлено" : "Задание создано");
    return response;
  }

  async function removeSelected() {
    const labels = { course: "курс", topic: "тему со всеми вложенными уроками", lesson: "урок и задание" };
    const paths = {
      course: "/admin/courses/" + selection.id,
      topic: "/admin/topics/" + selection.id,
      lesson: "/admin/lessons/" + selection.id
    };
    if (!selection.id || !paths[selection.type]) return;
    if (!window.confirm("Удалить " + labels[selection.type] + "? Это действие нельзя отменить.")) return;
    try {
      await adminRequest(paths[selection.type], token, { method: "DELETE" });
      if (selection.type === "course") {
        const remainingCourses = await adminRequest("/admin/courses", token);
        setCourses(remainingCourses);
        const nextCourseId = remainingCourses[0]?.id ?? null;
        setActiveCourseId(nextCourseId);
        setSelection({ type: "course", id: nextCourseId, create: !nextCourseId });
        await loadCourse(nextCourseId);
        await loadOverview();
      } else {
        const deletedLessonId = selection.id;
        await refreshContent(activeCourseId);
        if (selection.type === "topic") setSelection({ type: "course", id: activeCourseId });
        if (selection.type === "lesson") {
          const parent = topicsFlat.find((topic) => topic.lessons.some((lesson) => lesson.id === deletedLessonId));
          setSelection({ type: "topic", id: parent?.id ?? null });
        }
      }
      notify("Материал удалён");
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeExercise(exerciseId) {
    if (!window.confirm("Удалить задание?")) return;
    try {
      await adminRequest("/admin/exercises/" + exerciseId, token, { method: "DELETE" });
      await refreshContent(activeCourseId);
      setSelection((current) => ({ ...current, revision: (current.revision || 0) + 1 }));
      notify("Задание удалено");
    } catch (err) {
      setError(err.message);
    }
  }

  function renderTopic(topic, depth = 0) {
    return (
      <div className="admin-tree-branch" key={topic.id}>
        <button type="button" className={"admin-tree-topic " + (selection.type === "topic" && selection.id === topic.id ? "selected" : "")} style={{ "--depth": depth }} onClick={() => setSelection({ type: "topic", id: topic.id })}>
          <FolderTree size={15} /><span>{topic.title}</span><small>{(topic.lessons || []).length}</small>
        </button>
        <div className="admin-tree-tools">
          <button type="button" title="Добавить подтему" onClick={() => newTopic(topic.id)}><Plus size={12} /> Подтема</button>
          <button type="button" title="Добавить урок" onClick={() => newLesson(topic.id)}><FilePlus2 size={12} /> Урок</button>
        </div>
        {(topic.lessons || []).map((lesson) => (
          <button key={lesson.id} type="button" className={"admin-tree-lesson " + (selection.type === "lesson" && selection.id === lesson.id ? "selected" : "")} style={{ "--depth": depth }} onClick={() => setSelection({ type: "lesson", id: lesson.id })}>
            <FileText size={14} /><span>{lesson.title}</span>{lesson.exercise && <span className="admin-tree-exercise-dot" title="Есть задание" />}
          </button>
        ))}
        {(topic.children || []).map((child) => renderTopic(child, depth + 1))}
      </div>
    );
  }

  if (loading) return <Loading />;
  if (error && !overview) return <div className="admin-page"><Notice>{error}</Notice></div>;

  return (
    <div className="admin-page">
      <div className="admin-top-heading">
        <div><div className="admin-eyebrow"><span /> CONTENT MANAGEMENT</div><h1>Консоль <span>администратора.</span></h1><p>Управление учебной программой, уроками и заданиями PyTeacher.</p></div>
        <div className="admin-session"><div className="admin-session-avatar">{(user.display_name || user.username).slice(0, 1).toUpperCase()}</div><div><strong>{user.display_name}</strong><small>Администратор</small></div><button type="button" onClick={onLogout} title="Выйти"><LogOut size={17} /></button></div>
      </div>
      <div className="admin-nav">
        <button className={activeView === "overview" ? "active" : ""} onClick={() => setActiveView("overview")}><LayoutDashboard size={16} />Обзор</button>
        <button className={activeView === "content" ? "active" : ""} onClick={() => setActiveView("content")}><FolderTree size={16} />Учебный контент</button>
        <Link to="/"><ArrowLeft size={15} />К обучению</Link>
      </div>
      {error && <Notice onClose={() => setError("")}>{error}</Notice>}
      {toast && <Notice tone="success" onClose={() => setToast("")}><Check size={14} /> {toast}</Notice>}

      {activeView === "overview" && overview && (
        <section className="admin-overview">
          <div className="admin-section-heading"><div><span>OVERVIEW</span><h2>Состояние платформы</h2></div><ActionButton variant="light" onClick={() => Promise.all([loadOverview(), loadCourses()]).catch((err) => setError(err.message))}><Activity size={15} />Обновить</ActionButton></div>
          <div className="admin-stats-grid">
            <StatCard icon={Users} label="Пользователи" value={overview.stats.users} note="Все зарегистрированные" tint="blue" />
            <StatCard icon={GraduationCap} label="Курсы" value={overview.stats.courses} note="Учебные программы" tint="violet" />
            <StatCard icon={BookOpen} label="Уроки" value={overview.stats.lessons} note={overview.stats.topics + " тем и подтем"} tint="green" />
            <StatCard icon={TerminalSquare} label="Попытки" value={overview.stats.submissions} note={overview.stats.passed_submissions + " успешных решений"} tint="amber" />
          </div>
          <div className="admin-overview-grid">
            <section className="admin-card admin-recent-card">
              <div className="admin-card-heading"><div><span>ACTIVITY</span><h3>Последние попытки</h3></div><Activity size={18} /></div>
              {overview.recent_submissions.length ? (
                <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Ученик</th><th>Урок</th><th>Результат</th><th>Дата</th></tr></thead><tbody>
                  {overview.recent_submissions.map((item) => <tr key={item.id}><td>{item.username}</td><td>{item.lesson_title}</td><td><span className={"admin-result-pill " + (item.passed ? "passed" : "failed")}>{item.passed ? "Принято" : "Не принято"}</span></td><td>{item.created_at ? new Date(item.created_at).toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}</td></tr>)}
                </tbody></table></div>
              ) : <div className="admin-empty-activity"><Activity size={22} /><strong>Пока нет отправленных решений</strong><span>История попыток появится здесь, когда ученики начнут выполнять задания.</span></div>}
            </section>
            <section className="admin-card admin-pass-card">
              <div className="admin-card-heading"><div><span>ASSESSMENT</span><h3>Успешность решений</h3></div><CircleHelp size={18} /></div>
              <div className="admin-pass-rate"><strong>{overview.stats.pass_rate}%</strong><span>доля успешных попыток</span></div>
              <div className="admin-pass-bar"><span style={{ width: overview.stats.pass_rate + "%" }} /></div>
              <p>Показатель рассчитывается по всем отправленным Preset-решениям. Он помогает находить задания, которые вызывают сложности.</p>
              <ActionButton variant="light" onClick={() => setActiveView("content")}><FolderTree size={15} />Управлять заданиями</ActionButton>
            </section>
          </div>
        </section>
      )}

      {activeView === "content" && (
        <section className="admin-content-layout">
          <aside className="admin-content-sidebar">
            <div className="admin-content-sidebar-head"><div><span>CONTENT TREE</span><strong>Структура программы</strong></div><button type="button" title="Добавить курс" onClick={newCourse}><Plus size={17} /></button></div>
            {!courses.length ? (
              <div className="admin-tree-empty"><FolderTree size={23} /><strong>Курсов ещё нет</strong><span>Создайте первый курс, чтобы начать собирать учебную программу.</span><ActionButton onClick={newCourse}><Plus size={15} />Создать курс</ActionButton></div>
            ) : (
              <>
                <div className="admin-course-switcher"><label htmlFor="admin-course-select">АКТИВНЫЙ КУРС</label><select id="admin-course-select" value={activeCourseId || ""} onChange={(e) => selectCourse(Number(e.target.value))}>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></div>
                {courseDetail && <div className="admin-tree">
                  <button type="button" className={"admin-tree-course " + (selection.type === "course" ? "selected" : "")} onClick={() => setSelection({ type: "course", id: courseDetail.id })}><GraduationCap size={16} /><span>{courseDetail.title}</span></button>
                  <div className="admin-tree-root-actions"><button type="button" onClick={() => newTopic(null)}><Plus size={13} />Добавить тему</button></div>
                  {(courseDetail.topics || []).map((topic) => renderTopic(topic))}
                </div>}
              </>
            )}
          </aside>
          <div className="admin-editor-area">
            {selection.type === "course" && <CourseEditor key={"course-" + (selection.id || "new") + "-" + (courseDetail?.id || "none")} course={selection.id ? courseDetail : null} create={!!selection.create} onSave={saveCourse} onDelete={selection.id ? removeSelected : null} />}
            {selection.type === "topic" && <TopicEditor key={"topic-" + (selection.id || "new") + "-" + (selection.parentId || "root")} topic={selectedTopic} create={!!selection.create} parentId={selection.parentId ?? selectedTopic?.parent_id ?? null} flatTopics={topicsFlat} onSave={saveTopic} onDelete={selection.id ? removeSelected : null} />}
            {selection.type === "lesson" && <LessonEditor key={"lesson-" + (selection.id || "new") + "-" + (selection.revision || 0)} lesson={selectedLesson} create={!!selection.create} onSaveLesson={saveLesson} onSaveExercise={saveExercise} onDeleteLesson={selection.id ? removeSelected : null} onDeleteExercise={removeExercise} />}
          </div>
        </section>
      )}
    </div>
  );
}

function CourseEditor({ course, create, onSave, onDelete }) {
  const [form, setForm] = useState({ slug: course?.slug || "", title: course?.title || "", description: course?.description || "", level: course?.level || "Intern" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  function change(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError("");
    try { await onSave(form); } catch (err) { setError(err.message); } finally { setSaving(false); }
  }
  return (
    <div className="admin-editor-card">
      <div className="admin-editor-title"><div className="admin-editor-title-icon course"><GraduationCap size={19} /></div><div><span>{create ? "NEW COURSE" : "COURSE SETTINGS"}</span><h2>{create ? "Создать курс" : "Настройки курса"}</h2><p>{create ? "Задайте основу новой учебной программы." : "Название, уровень и описание учебного маршрута."}</p></div>{onDelete && <button className="admin-delete-button" type="button" onClick={onDelete}><Trash2 size={15} />Удалить</button>}</div>
      <form className="admin-form-grid" onSubmit={submit}>
        <Field label="Название курса"><TextInput value={form.title} onChange={(e) => change("title", e.target.value)} placeholder="Например, Python: от Intern до Midl" required /></Field>
        <Field label="Slug" hint="Латиница, цифры и дефисы."><TextInput value={form.slug} onChange={(e) => change("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="python-foundations" required /></Field>
        <Field label="Уровень"><select className="admin-select" value={form.level} onChange={(e) => change("level", e.target.value)}>{["Intern", "Junior", "Middle", "Senior", "Midl"].map((item) => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Описание" className="full"><TextArea rows={5} value={form.description} onChange={(e) => change("description", e.target.value)} placeholder="Для кого этот курс, чему он научит и какие навыки даст…" /></Field>
        {error && <div className="admin-form-error full">{error}</div>}
        <div className="admin-form-actions full"><ActionButton type="submit" disabled={saving}>{saving ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />}{create ? "Создать курс" : "Сохранить курс"}</ActionButton></div>
      </form>
    </div>
  );
}

function TopicEditor({ topic, create, parentId, flatTopics, onSave, onDelete }) {
  const [form, setForm] = useState({ title: topic?.title || "", description: topic?.description || "", position: topic?.position ?? 0, parent_id: topic?.parent_id ?? parentId ?? null });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  function change(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError("");
    try { await onSave({ ...form, position: Number(form.position), parent_id: form.parent_id ? Number(form.parent_id) : null }); } catch (err) { setError(err.message); } finally { setSaving(false); }
  }
  return (
    <div className="admin-editor-card">
      <div className="admin-editor-title"><div className="admin-editor-title-icon topic"><FolderTree size={19} /></div><div><span>{create ? "NEW TOPIC" : "TOPIC SETTINGS"}</span><h2>{create ? "Создать тему" : "Редактировать тему"}</h2><p>Темы группируют уроки и могут содержать вложенные подтемы.</p></div>{onDelete && <button className="admin-delete-button" type="button" onClick={onDelete}><Trash2 size={15} />Удалить</button>}</div>
      <form className="admin-form-grid" onSubmit={submit}>
        <Field label="Название темы"><TextInput value={form.title} onChange={(e) => change("title", e.target.value)} placeholder="Например, Основы Python" required /></Field>
        <Field label="Порядок отображения"><TextInput type="number" min="0" value={form.position} onChange={(e) => change("position", e.target.value)} /></Field>
        <Field label="Родительская тема" className="full"><select className="admin-select" value={form.parent_id || ""} onChange={(e) => change("parent_id", e.target.value || null)}><option value="">Корневая тема</option>{flatTopics.filter((item) => item.id !== topic?.id).map((item) => <option key={item.id} value={item.id}>{"— ".repeat(item.depth)}{item.title}</option>)}</select></Field>
        <Field label="Описание" className="full"><TextArea rows={5} value={form.description} onChange={(e) => change("description", e.target.value)} placeholder="Краткое содержание раздела…" /></Field>
        {error && <div className="admin-form-error full">{error}</div>}
        <div className="admin-form-actions full"><ActionButton type="submit" disabled={saving}>{saving ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />}{create ? "Создать тему" : "Сохранить тему"}</ActionButton></div>
      </form>
    </div>
  );
}

function LessonEditor({ lesson, create, onSaveLesson, onSaveExercise, onDeleteLesson, onDeleteExercise }) {
  const [tab, setTab] = useState("theory");
  const [preview, setPreview] = useState(false);
  const [lessonForm, setLessonForm] = useState({
    slug: lesson?.slug || "", title: lesson?.title || "", summary: lesson?.summary || "",
    content: lesson?.content || "", estimated_minutes: lesson?.estimated_minutes ?? 15, position: lesson?.position ?? 0
  });
  const [exercise, setExercise] = useState(lesson?.exercise || null);
  const [exerciseForm, setExerciseForm] = useState({
    title: lesson?.exercise?.title || lesson?.title || "",
    instructions: lesson?.exercise?.instructions || "",
    kind: lesson?.exercise?.kind || "preset",
    task_type: lesson?.exercise?.task_type || "code",
    level: lesson?.exercise?.level || "Intern",
    starter_code: lesson?.exercise?.starter_code || "",
    reference_code: lesson?.exercise?.reference_code || "",
    expected_output: lesson?.exercise?.expected_output || "",
    timeout_seconds: lesson?.exercise?.timeout_seconds ?? 5,
    ai_system_prompt: lesson?.exercise?.ai_system_prompt || "",
    is_active: lesson?.exercise?.is_active ?? true
  });
  const [savingLesson, setSavingLesson] = useState(false);
  const [savingExercise, setSavingExercise] = useState(false);
  const [error, setError] = useState("");

  function lessonChange(key, value) { setLessonForm((current) => ({ ...current, [key]: value })); }
  function exerciseChange(key, value) { setExerciseForm((current) => ({ ...current, [key]: value })); }

  async function submitLesson(event) {
    event.preventDefault(); setSavingLesson(true); setError("");
    try { await onSaveLesson({ ...lessonForm, estimated_minutes: Number(lessonForm.estimated_minutes), position: Number(lessonForm.position) }); } catch (err) { setError(err.message); } finally { setSavingLesson(false); }
  }

  async function submitExercise(event) {
    event.preventDefault(); setSavingExercise(true); setError("");
    try {
      const result = await onSaveExercise({ ...exerciseForm, timeout_seconds: Number(exerciseForm.timeout_seconds), ai_system_prompt: exerciseForm.ai_system_prompt || null }, exercise?.id || null);
      setExercise(result);
    } catch (err) { setError(err.message); } finally { setSavingExercise(false); }
  }

  return (
    <div className="admin-editor-card lesson-admin-editor">
      <div className="admin-editor-title"><div className="admin-editor-title-icon lesson"><FileText size={19} /></div><div><span>{create ? "NEW LESSON" : "LESSON EDITOR"}</span><h2>{create ? "Создать урок" : "Редактировать урок"}</h2><p>Теория, учебная цель и практическое задание.</p></div>{onDeleteLesson && <button className="admin-delete-button" type="button" onClick={onDeleteLesson}><Trash2 size={15} />Удалить урок</button>}</div>
      <div className="admin-editor-tabs"><button type="button" className={tab === "theory" ? "active" : ""} onClick={() => setTab("theory")}><BookOpen size={15} />Теория урока</button><button type="button" className={tab === "exercise" ? "active" : ""} onClick={() => setTab("exercise")}><Code2 size={15} />Практическое задание</button></div>
      {tab === "theory" && (
        <form className="admin-form-grid theory-editor-form" onSubmit={submitLesson}>
          <Field label="Заголовок урока"><TextInput value={lessonForm.title} onChange={(e) => lessonChange("title", e.target.value)} placeholder="Название урока" required /></Field>
          <Field label="Slug" hint="Уникальный адрес урока."><TextInput value={lessonForm.slug} onChange={(e) => lessonChange("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="python-variables" required /></Field>
          <Field label="Краткое описание" className="full"><TextInput value={lessonForm.summary} onChange={(e) => lessonChange("summary", e.target.value)} placeholder="Какую задачу решает этот урок?" /></Field>
          <Field label="Время на изучение, минут"><TextInput type="number" min="1" max="600" value={lessonForm.estimated_minutes} onChange={(e) => lessonChange("estimated_minutes", e.target.value)} /></Field>
          <Field label="Порядок урока"><TextInput type="number" min="0" value={lessonForm.position} onChange={(e) => lessonChange("position", e.target.value)} /></Field>
          <div className="admin-markdown-toolbar full"><div><FileText size={15} /><strong>Markdown</strong><span>Заголовки, списки, ссылки и блоки кода</span></div><div className="admin-preview-switch"><button type="button" className={!preview ? "active" : ""} onClick={() => setPreview(false)}>Редактор</button><button type="button" className={preview ? "active" : ""} onClick={() => setPreview(true)}>Предпросмотр</button></div></div>
          <div className="full">{preview ? <article className="admin-markdown-preview"><ReactMarkdown>{lessonForm.content || "*Пока нет содержимого.*"}</ReactMarkdown></article> : <TextArea className="markdown-source" rows={19} spellCheck={false} value={lessonForm.content} onChange={(e) => lessonChange("content", e.target.value)} placeholder="## Заголовок&#10;&#10;Объясните концепцию и приведите пример." />}</div>
          {error && <div className="admin-form-error full">{error}</div>}
          <div className="admin-form-actions full"><ActionButton type="submit" disabled={savingLesson}>{savingLesson ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />}{create ? "Создать урок" : "Сохранить теорию"}</ActionButton></div>
        </form>
      )}
      {tab === "exercise" && (
        <form className="admin-form-grid exercise-editor-form" onSubmit={submitExercise}>
          {create && <Notice tone="info">Сначала сохраните урок во вкладке «Теория», затем добавьте к нему задание.</Notice>}
          <Field label="Название задания" className="full"><TextInput value={exerciseForm.title} onChange={(e) => exerciseChange("title", e.target.value)} required /></Field>
          <Field label="Тип проверки"><select className="admin-select" value={exerciseForm.kind} onChange={(e) => exerciseChange("kind", e.target.value)}><option value="preset">Preset — сравнение вывода</option><option value="ai_challenge">AI-Challenge — LLM (следующий этап)</option></select></Field>
          <Field label="Тип задания"><select className="admin-select" value={exerciseForm.task_type} onChange={(e) => exerciseChange("task_type", e.target.value)}><option value="code">Code</option><option value="debug">Debug</option><option value="pytest">Pytest</option></select></Field>
          <Field label="Уровень"><select className="admin-select" value={exerciseForm.level} onChange={(e) => exerciseChange("level", e.target.value)}>{["Intern", "Junior", "Middle", "Senior", "Midl"].map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Таймаут, секунд"><TextInput type="number" min="1" max="10" value={exerciseForm.timeout_seconds} onChange={(e) => exerciseChange("timeout_seconds", e.target.value)} /></Field>
          {exerciseForm.task_type === "pytest" && <Notice tone="info">В текущем MVP тип Pytest сохраняется как метаданные. Автоматический запуск тестовых наборов будет добавлен отдельно; сейчас runner проверяет stdout.</Notice>}
          <Field label="Условие задания" className="full"><TextArea rows={4} value={exerciseForm.instructions} onChange={(e) => exerciseChange("instructions", e.target.value)} placeholder="Подробное условие для ученика…" required /></Field>
          <Field label="Стартовый код" className="full"><TextArea className="code-source" rows={7} spellCheck={false} value={exerciseForm.starter_code} onChange={(e) => exerciseChange("starter_code", e.target.value)} placeholder="# Начальный код для ученика" /></Field>
          <Field label="Эталонное решение" className="full"><TextArea className="code-source" rows={8} spellCheck={false} value={exerciseForm.reference_code} onChange={(e) => exerciseChange("reference_code", e.target.value)} placeholder="Код идеального решения…" /></Field>
          <Field label="Ожидаемый stdout" className="full"><TextArea className="code-source" rows={4} spellCheck={false} value={exerciseForm.expected_output} onChange={(e) => exerciseChange("expected_output", e.target.value)} placeholder="Результат выполнения программы" /></Field>
          {exerciseForm.kind === "ai_challenge" && <Field label="System Prompt для LLM" hint="Промпт будет сохранён в БД. LLM-оценка будет подключена на следующем этапе." className="full"><TextArea className="code-source" rows={8} value={exerciseForm.ai_system_prompt} onChange={(e) => exerciseChange("ai_system_prompt", e.target.value)} placeholder="Ты — строгий и справедливый преподаватель Python…" required /></Field>}
          <label className="admin-checkbox full"><input type="checkbox" checked={exerciseForm.is_active} onChange={(e) => exerciseChange("is_active", e.target.checked)} /><span>Задание опубликовано и доступно ученикам</span></label>
          {exercise && <div className="admin-exercise-state full"><span className="admin-state-dot" />Задание сохранено · ID {exercise.id}{onDeleteExercise && <button type="button" onClick={() => onDeleteExercise(exercise.id)}>Удалить задание</button>}</div>}
          {exerciseForm.kind === "ai_challenge" && <Notice tone="info">AI-Challenge можно сохранить как конфигурацию. При отправке учеником backend пока не запустит LLM-проверку.</Notice>}
          {error && <div className="admin-form-error full">{error}</div>}
          <div className="admin-form-actions full"><ActionButton type="submit" disabled={savingExercise || create}>{savingExercise ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />}{exercise ? "Сохранить задание" : "Создать задание"}</ActionButton></div>
        </form>
      )}
    </div>
  );
}

export default function AdminConsoleGate() {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!token) {
      navigate("/admin/login", { replace: true });
      setChecking(false);
      return;
    }
    let cancelled = false;
    adminRequest("/auth/me", token)
      .then((profile) => {
        if (cancelled) return;
        if (profile.role !== "admin") throw new Error("Нет прав администратора");
        setUser(profile);
      })
      .catch(() => {
        sessionStorage.removeItem(TOKEN_KEY);
        if (!cancelled) {
          setToken(null);
          navigate("/admin/login", { replace: true });
        }
      })
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [token]);

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    navigate("/admin/login", { replace: true });
  }

  if (checking || !token || !user) return <Loading label="Проверяем права доступа…" />;
  return <AdminConsole token={token} user={user} onLogout={logout} />;
}
