import { useEffect, useState } from "react";
import {
  Activity, ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2,
  ChevronDown, ChevronRight, Circle, Clock3, Code2, Compass, Flame,
  GraduationCap, LayoutDashboard, LoaderCircle, LockKeyhole, Play,
  RefreshCw, Sparkles, TerminalSquare, Trophy, ShieldCheck
} from "lucide-react";
import { Link, NavLink, Outlet, Route, Routes, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { api } from "./api";
import CodeEditor from "./components/CodeEditor";
import { AdminLoginPage, default as AdminConsoleGate } from "./AdminConsole";

const COURSE_SLUG = "python-foundations";

function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state">
      <div className="error-icon"><RefreshCw size={18} /></div>
      <div>
        <strong>Не удалось загрузить данные</strong>
        <p>{message}</p>
        {onRetry && <button className="text-button" onClick={onRetry}>Повторить запрос</button>}
      </div>
    </div>
  );
}

function LoadingState() {
  return <div className="loading-state"><LoaderCircle className="spin" size={22} /> Загружаем учебный маршрут…</div>;
}

function StatusIcon({ status }) {
  if (status === "mastered") return <CheckCircle2 size={17} className="status-mastered" />;
  if (status === "in_progress") return <Circle size={17} className="status-progress" />;
  return <Circle size={17} className="status-pending" />;
}

function Sidebar() {
  const [course, setCourse] = useState(null);
  useEffect(() => {
    api.course(COURSE_SLUG).then(setCourse).catch(() => {});
  }, []);

  return (
    <aside className="sidebar">
      <Link to="/" className="brand">
        <span className="brand-mark"><Code2 size={21} strokeWidth={2.5} /></span>
        <span className="brand-name">pyteacher<span>.</span></span>
      </Link>
      <div className="side-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
      <nav className="side-nav">
        <NavLink to="/" end className={({ isActive }) => "side-link" + (isActive ? " active" : "")}>
          <LayoutDashboard size={18} /> <span>Мой кабинет</span>
        </NavLink>
        <NavLink to={"/course/" + COURSE_SLUG} className={({ isActive }) => "side-link" + (isActive ? " active" : "")}>
          <BookOpen size={18} /> <span>Учебная программа</span>
        </NavLink>
        <NavLink to="/admin" className={({ isActive }) => "side-link" + (isActive ? " active" : "")}>
          <ShieldCheck size={18} /> <span>Админ-панель</span>
        </NavLink>
      </nav>
      <div className="side-divider" />
      <div className="side-label side-course-label">
        <span>МОЙ МАРШРУТ</span>
        <ChevronDown size={13} />
      </div>
      {course ? (
        <div className="sidebar-course">
          <div className="sidebar-course-icon"><GraduationCap size={17} /></div>
          <div className="sidebar-course-text">
            <strong>{course.title}</strong>
            <span>{course.mastered_lessons} из {course.total_lessons} уроков</span>
          </div>
        </div>
      ) : (
        <div className="sidebar-course muted"><div className="sidebar-course-icon"><GraduationCap size={17} /></div><span>Python Foundations</span></div>
      )}
      <div className="sidebar-bottom">
        <div className="sidebar-tip">
          <div className="tip-glow"><Sparkles size={16} /></div>
          <strong>Маленький шаг каждый день</strong>
          <p>Регулярная практика важнее длинных марафонов.</p>
        </div>
        <div className="profile-row">
          <div className="profile-avatar">У</div>
          <div className="profile-info"><strong>Ученик</strong><span>Intern track</span></div>
          <span className="profile-dot" />
        </div>
      </div>
    </aside>
  );
}

function AppLayout() {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-context"><span className="topbar-dot" /> Пространство обучения</div>
          <div className="topbar-right">
            <span className="topbar-level">INTERN PATH</span>
            <div className="topbar-avatar">У</div>
          </div>
        </header>
        <main className="main-content"><Outlet /></main>
        <footer className="app-footer"><span>PYTEACHER</span><span>Учись. Практикуйся. Расти.</span></footer>
      </div>
    </div>
  );
}

function ProgressRing({ value = 0 }) {
  return (
    <div className="progress-ring" style={{ "--progress": (value * 3.6) + "deg" }}>
      <div className="progress-ring-inner">
        <strong>{value}%</strong>
        <span>пройдено</span>
      </div>
    </div>
  );
}

function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = () => api.dashboard().then(setData).catch((err) => setError(err.message));
  useEffect(() => { load(); }, []);

  if (error) return <ErrorState message={error} onRetry={() => { setError(""); load(); }} />;
  if (!data) return <LoadingState />;

  const course = data.courses[0];
  const recommendation = data.recommendation;
  const topics = course?.topics || [];

  return (
    <div className="page dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> ТВОЙ ПРОГРЕСС</div>
          <h1>Добро пожаловать<br /><span>в свою зону роста.</span></h1>
          <p className="page-lead">Каждая решённая задача — ещё один шаг к уверенному Python-разработчику.</p>
        </div>
        <div className="heading-stamp"><span className="stamp-icon"><GraduationCap size={19} /></span><span>LEARNING<br />JOURNEY</span></div>
      </div>

      <section className="hero-card">
        <div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
        <div className="hero-content">
          <div className="hero-kicker"><span className="hero-kicker-dot" /> ТВОЙ СЛЕДУЮЩИЙ ШАГ</div>
          <h2>{recommendation ? recommendation.title : "Маршрут завершён!"}</h2>
          <p>{recommendation ? recommendation.summary : "Ты освоил все уроки текущей программы. Отличная работа!"}</p>
          <div className="hero-meta"><span><Clock3 size={14} /> {recommendation ? recommendation.estimated_minutes + " минут" : "Поздравляем"}</span><span className="meta-divider" /><span><Flame size={14} /> Практика сегодня</span></div>
          {recommendation && <Link className="hero-button" to={"/lesson/" + recommendation.id}>Продолжить обучение <ArrowRight size={16} /></Link>}
          {!recommendation && <Link className="hero-button" to={"/course/" + COURSE_SLUG}>Повторить программу <ArrowRight size={16} /></Link>}
        </div>
        <div className="hero-progress">
          <ProgressRing value={data.stats.progress_percent} />
          <span>ОБЩИЙ ПРОГРЕСС</span>
        </div>
      </section>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon mint"><CheckCircle2 size={18} /></div>
          <div className="stat-main"><strong>{data.stats.mastered_lessons}<span>/{data.stats.total_lessons}</span></strong><small>Уроков освоено</small></div>
          <div className="stat-foot">Цель — весь маршрут</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon violet"><TerminalSquare size={18} /></div>
          <div className="stat-main"><strong>{data.stats.submissions}</strong><small>Запусков кода</small></div>
          <div className="stat-foot">Каждая попытка — опыт</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber"><Trophy size={18} /></div>
          <div className="stat-main"><strong>{data.stats.progress_percent}%</strong><small>Путь пройден</small></div>
          <div className="stat-foot">Двигайся в своём темпе</div>
        </div>
      </div>

      <div className="content-grid dashboard-grid">
        <section className="panel curriculum-panel">
          <div className="panel-heading">
            <div><div className="section-eyebrow">ROADMAP</div><h3>Карта знаний</h3></div>
            <Link to={"/course/" + COURSE_SLUG} className="subtle-link">Вся программа <ArrowRight size={14} /></Link>
          </div>
          {course ? (
            <div className="curriculum-list">
              {topics.map((topic, index) => (
                <div className="curriculum-topic" key={topic.id}>
                  <div className="topic-index">{String(index + 1).padStart(2, "0")}</div>
                  <div className="topic-content">
                    <div className="topic-title-row"><strong>{topic.title}</strong><span>{topic.lessons.filter((lesson) => lesson.status === "mastered").length}/{topic.lessons.length}</span></div>
                    <div className="topic-description">{topic.description}</div>
                    <div className="topic-lessons">
                      {topic.lessons.map((lesson) => (
                        <Link to={"/lesson/" + lesson.id} className="topic-lesson" key={lesson.id}>
                          <StatusIcon status={lesson.status} />
                          <span>{lesson.title}</span>
                          <small>{lesson.estimated_minutes} мин</small>
                          <ChevronRight size={14} className="lesson-chevron" />
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="empty-note">Пока нет доступных курсов.</p>}
        </section>

        <aside className="right-column">
          <section className="panel activity-panel">
            <div className="panel-heading compact">
              <div><div className="section-eyebrow">RECENT</div><h3>Последняя активность</h3></div>
              <Activity size={17} className="panel-heading-icon" />
            </div>
            {data.activity.length ? (
              <div className="activity-list">
                {data.activity.slice(0, 5).map((item) => (
                  <div className="activity-item" key={item.id}>
                    <div className={"activity-mark " + (item.passed ? "success" : "failed")}>{item.passed ? <Check size={13} /> : <Circle size={8} />}</div>
                    <div className="activity-copy"><strong>{item.lesson_title}</strong><span>{item.passed ? "Задание принято" : "Нужна ещё одна попытка"}</span></div>
                    <time>{item.created_at ? new Date(item.created_at).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) : ""}</time>
                  </div>
                ))}
              </div>
            ) : (
              <div className="activity-empty"><span><Activity size={18} /></span><strong>Здесь появится твой прогресс</strong><p>Запусти первое решение — и история обучения начнёт заполняться.</p></div>
            )}
          </section>
          <section className="quote-card">
            <div className="quote-mark">“</div>
            <p>Сначала научись решать маленькие задачи. Из них постепенно складываются большие проекты.</p>
            <span>PYTEACHER NOTE</span>
          </section>
        </aside>
      </div>
    </div>
  );
}

function TopicTree({ topics }) {
  return (
    <div className="course-topic-list">
      {topics.map((topic, index) => (
        <section className="course-topic" key={topic.id}>
          <div className="course-topic-heading">
            <div className="topic-index">{String(index + 1).padStart(2, "0")}</div>
            <div><h3>{topic.title}</h3><p>{topic.description}</p></div>
            <span className="topic-count">{topic.lessons.length} урока</span>
          </div>
          <div className="course-lesson-list">
            {topic.lessons.map((lesson, lessonIndex) => (
              <Link to={"/lesson/" + lesson.id} className="course-lesson-row" key={lesson.id}>
                <span className="lesson-number">{String(lessonIndex + 1).padStart(2, "0")}</span>
                <span className="course-lesson-copy"><strong>{lesson.title}</strong><small>{lesson.summary}</small></span>
                <span className={"status-pill " + lesson.status}><StatusIcon status={lesson.status} />{lesson.status === "mastered" ? "Освоено" : lesson.status === "in_progress" ? "В процессе" : "Не начато"}</span>
                <ChevronRight size={17} className="lesson-chevron" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function CoursePage() {
  const { slug } = useParams();
  const [course, setCourse] = useState(null);
  const [error, setError] = useState("");
  const load = () => api.course(slug).then(setCourse).catch((err) => setError(err.message));
  useEffect(() => { load(); }, [slug]);
  if (error) return <ErrorState message={error} onRetry={() => { setError(""); load(); }} />;
  if (!course) return <LoadingState />;

  return (
    <div className="page course-page">
      <Link to="/" className="back-link"><ArrowLeft size={15} /> Мой кабинет</Link>
      <div className="course-hero">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> УЧЕБНАЯ ПРОГРАММА</div>
          <h1>{course.title}</h1>
          <p className="page-lead">{course.description}</p>
          <div className="course-tags"><span><GraduationCap size={14} /> {course.level}</span><span><BookOpen size={14} /> {course.total_lessons} уроков</span><span><Clock3 size={14} /> Свой темп</span></div>
        </div>
        <div className="course-progress-box"><ProgressRing value={course.progress_percent} /><small>ПРОГРЕСС КУРСА</small><span>{course.mastered_lessons} из {course.total_lessons} уроков</span></div>
      </div>
      <div className="panel course-map-panel">
        <div className="panel-heading"><div><div className="section-eyebrow">LEARNING PATH</div><h3>Твой маршрут по темам</h3></div><span className="course-map-note">От простого к сложному</span></div>
        <TopicTree topics={course.topics} />
      </div>
    </div>
  );
}

function LessonPage() {
  const { lessonId } = useParams();
  const [data, setData] = useState(null);
  const [code, setCode] = useState("");
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const load = () => api.lesson(lessonId).then((payload) => {
    setData(payload);
    setCode(payload.exercise?.starter_code || "");
    setResult(null);
  }).catch((err) => setError(err.message));
  useEffect(() => { load(); }, [lessonId]);

  const submit = async () => {
    if (!data?.exercise) return;
    setSubmitting(true);
    setResult(null);
    setError("");
    try {
      const response = await api.submit(data.exercise.id, code);
      setResult(response);
      setData((current) => current ? {
        ...current,
        progress: response.progress
      } : current);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (error && !data) return <ErrorState message={error} onRetry={() => { setError(""); load(); }} />;
  if (!data) return <LoadingState />;

  const lesson = data.lesson;
  return (
    <div className="page lesson-page">
      <div className="lesson-breadcrumb">
        <Link to={"/course/" + COURSE_SLUG}><ArrowLeft size={14} /> Программа</Link>
        <ChevronRight size={13} />
        <span>{lesson.topic_title}</span>
      </div>
      <div className="lesson-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> УРОК · {lesson.estimated_minutes} МИНУТ</div>
          <h1>{lesson.title}</h1>
          <p className="page-lead">{lesson.summary}</p>
        </div>
        <div className={"lesson-completion " + (data.progress.status === "mastered" ? "complete" : "")}>
          {data.progress.status === "mastered" ? <CheckCircle2 size={16} /> : <Circle size={16} />}
          {data.progress.status === "mastered" ? "Урок освоен" : data.progress.status === "in_progress" ? "В процессе" : "Не начат"}
        </div>
      </div>

      <div className="lesson-workspace">
        <section className="panel theory-panel">
          <div className="workspace-heading"><div className="workspace-icon theory"><BookOpen size={17} /></div><div><span>ЧАСТЬ 01</span><strong>Теория</strong></div><span className="workspace-time"><Clock3 size={13} /> {lesson.estimated_minutes} мин</span></div>
          <article className="markdown-content"><ReactMarkdown>{lesson.content}</ReactMarkdown></article>
          <div className="theory-bottom"><span className="theory-done-icon"><Check size={13} /></span><span>Изучай в своём темпе — можно вернуться к теории в любой момент.</span></div>
        </section>

        <section className="practice-column">
          {data.exercise ? (
            <div className="panel practice-panel">
              <div className="workspace-heading"><div className="workspace-icon practice"><Code2 size={17} /></div><div><span>ЧАСТЬ 02</span><strong>Практика</strong></div><span className="exercise-level">{data.exercise.level}</span></div>
              <div className="exercise-copy">
                <h3>{data.exercise.title}</h3>
                <p>{data.exercise.instructions}</p>
                <div className="task-hint"><Sparkles size={14} /><span>Решение проверяется автоматически по результату выполнения.</span></div>
              </div>
              <CodeEditor value={code} onChange={setCode} height="340px" />
              <div className="editor-footer">
                <span><span className="editor-ready-dot" /> Python 3.12 · Sandbox</span>
                <span>{code.length.toLocaleString("ru-RU")} символов</span>
              </div>
              <div className="submit-row">
                <span className="attempt-count">Попыток: {data.progress.attempts}</span>
                <button className="run-button" onClick={submit} disabled={submitting}>
                  {submitting ? <LoaderCircle size={16} className="spin" /> : <Play size={15} fill="currentColor" />}
                  {submitting ? "Проверяем…" : "Запустить проверку"}
                </button>
              </div>
              {error && <div className="inline-error">{error}</div>}
              {result && (
                <div className={"result-panel " + (result.passed ? "passed" : "not-passed")}>
                  <div className="result-heading">
                    <span className="result-state-icon">{result.passed ? <CheckCircle2 size={18} /> : <TerminalSquare size={18} />}</span>
                    <div><strong>{result.passed ? "Задание принято" : "Есть что улучшить"}</strong><p>{result.feedback}</p></div>
                  </div>
                  <div className="output-label">ВЫВОД ПРОГРАММЫ</div>
                  <pre className="output-console">{result.stdout || "Программа ничего не вывела."}</pre>
                  {result.stderr && <><div className="output-label error-label">ОШИБКА</div><pre className="output-console error-console">{result.stderr}</pre></>}
                  {result.output_limited && <p className="output-note">Вывод ограничен по размеру.</p>}
                  {!result.passed && result.reference_code && (
                    <div className="reference-block">
                      <div className="reference-heading"><div><LockKeyhole size={14} /><strong>Эталонное решение</strong></div><span>VIEWER · READ ONLY</span></div>
                      <p>Сравните свой подход с одним из корректных вариантов решения.</p>
                      <CodeEditor value={result.reference_code} readOnly height="190px" label="Reference solution viewer" />
                      <div className="expected-output"><span>ОЖИДАЕМЫЙ ВЫВОД</span><code>{result.expected_output}</code></div>
                    </div>
                  )}
                  {result.passed && data.navigation.next && <Link to={"/lesson/" + data.navigation.next.id} className="next-lesson-button">Следующий урок <ArrowRight size={15} /></Link>}
                </div>
              )}
            </div>
          ) : (
            <div className="panel no-exercise"><Code2 size={24} /><h3>Практика скоро появится</h3><p>Для этого урока пока не опубликовано задание.</p></div>
          )}
          <div className="lesson-navigation">
            {data.navigation.previous ? <Link to={"/lesson/" + data.navigation.previous.id}><ArrowLeft size={15} /><span><small>ПРЕДЫДУЩИЙ УРОК</small>{data.navigation.previous.title}</span></Link> : <span />}
            {data.navigation.next ? <Link to={"/lesson/" + data.navigation.next.id}><span><small>СЛЕДУЮЩИЙ УРОК</small>{data.navigation.next.title}</span><ArrowRight size={15} /></Link> : <Link to={"/course/" + COURSE_SLUG}><span><small>МАРШРУТ</small>К программе</span><ArrowRight size={15} /></Link>}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminConsoleGate />} />
      <Route element={<AppLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/course/:slug" element={<CoursePage />} />
        <Route path="/lesson/:lessonId" element={<LessonPage />} />
        <Route path="*" element={<Dashboard />} />
      </Route>
    </Routes>
  );
}
