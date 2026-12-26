import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import Lenis from 'lenis';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Bold,
  BookOpenText,
  Check,
  CircleHelp,
  Clipboard,
  Clock3,
  FileText,
  FlaskConical,
  Highlighter,
  History,
  ImagePlus,
  Italic,
  LayoutDashboard,
  LoaderCircle,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
  TrendingDown,
  TrendingUp,
  Underline,
  Upload,
  Users,
  X
} from 'lucide-react';
import BlurText from './components/BlurText.jsx';
import BranchedMenu from './components/BranchedMenu.jsx';
import BellToggle from './components/BellToggle.jsx';
import FolderFloat from './components/FolderFloat.jsx';
import SpotlightCard from './components/SpotlightCard.jsx';
import CountUp from './components/CountUp.jsx';
import SeismoWave from './components/SeismoWave.jsx';
import {
  buildLocalReport,
  CLASS_KEY,
  createSeedNotes,
  createSeedReports,
  EXAMPLE_ANSWERS,
  EXAMPLE_GUIDE,
  formatDate,
  HISTORY_KEY,
  NOTES_KEY,
  notePlainText,
  PRESET_CLASSES,
  severityLabel
} from './data.js';
import { isSoundOn, playSound, setSoundEnabled } from './sound.js';

const PatternMap = lazy(() => import('./components/PatternMap.jsx'));
const PaperCrumple = lazy(() => import('./components/PaperCrumple.jsx'));

gsap.registerPlugin(useGSAP);

const NOTE_TONES = ['sage', 'cream', 'sky', 'clay'];
const NOTE_FONTS = ['DM Sans', 'Arial', 'Georgia', 'Verdana', 'Trebuchet MS'];

function loadJson(key, fallbackFactory) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallbackFactory();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : fallbackFactory();
  } catch {
    return fallbackFactory();
  }
}

function safeNoteHtml(value = '') {
  if (!value) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(value, 'text/html');
  const allowed = new Set(['P', 'DIV', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'MARK', 'SPAN', 'UL', 'OL', 'LI', 'IMG', 'FONT', 'H1', 'H2', 'BLOCKQUOTE']);
  const safeColor = c => /^(#[0-9a-f]{3,8}|rgba?\([\d.,%\s]+\)|yellow|gold|orange|pink|lightgreen)$/i.test(c.trim());

  function clean(parent) {
    for (const node of [...parent.childNodes]) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (!allowed.has(node.tagName)) {
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG', 'VIDEO', 'AUDIO'].includes(node.tagName)) node.remove();
        else {
          clean(node);
          node.replaceWith(...node.childNodes);
        }
        continue;
      }
      const style = node.getAttribute('style');
      const color = node.getAttribute('color');
      const face = node.getAttribute('face');
      const src = node.getAttribute('src');
      const alt = node.getAttribute('alt');
      for (const attr of [...node.attributes]) node.removeAttribute(attr.name);

      if (node.tagName === 'IMG') {
        if (!src || !/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src)) {
          node.remove();
          continue;
        }
        node.setAttribute('src', src);
        node.setAttribute('alt', alt || 'Note image');
        node.setAttribute('loading', 'lazy');
      } else {
        if (color && safeColor(color)) node.setAttribute('color', color);
        if (node.tagName === 'FONT' && NOTE_FONTS.includes(face)) node.setAttribute('face', face);
        if (style) {
          const probe = doc.createElement('span');
          probe.setAttribute('style', style);
          const decls = [];
          for (const prop of ['color', 'background-color', 'font-family', 'font-size']) {
            const val = probe.style.getPropertyValue(prop).trim();
            if (prop.includes('color') && safeColor(val)) decls.push(`${prop}: ${val}`);
            if (prop === 'font-family' && NOTE_FONTS.some(f => val.toLowerCase().includes(f.toLowerCase()))) decls.push(`${prop}: ${val}`);
            if (prop === 'font-size' && /^(1[0-9]|2[0-8])px$/.test(val)) decls.push(`${prop}: ${val}`);
          }
          if (decls.length) node.setAttribute('style', decls.join('; '));
        }
      }
      clean(node);
    }
  }
  clean(doc.body);
  return doc.body.innerHTML;
}

function DeferredPatternMap({ reducedMotion, patterns, total }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  return (
    <div ref={ref}>
      {visible ? (
        <Suspense fallback={<div className="map-placeholder" aria-hidden="true" />}>
          <PatternMap reducedMotion={reducedMotion} patterns={patterns} total={total} />
        </Suspense>
      ) : (
        <div className="map-placeholder" aria-hidden="true" />
      )}
    </div>
  );
}

function RichNoteEditor({ note, onChange, onImageError }) {
  const editorRef = useRef(null);
  const imageInputRef = useRef(null);
  const savedRange = useRef(null);
  const [font, setFont] = useState('DM Sans');
  const [wordCount, setWordCount] = useState(0);

  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.innerHTML = safeNoteHtml(note.body || '');
    const text = notePlainText(note.body || '').trim();
    setWordCount(text ? text.split(/\s+/).length : 0);
    setFont('DM Sans');
  }, [note.id]);

  function rememberSelection() {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (editor && sel?.rangeCount && editor.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    }
  }

  function restoreSelection() {
    if (!savedRange.current) return;
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(savedRange.current);
  }

  function persist() {
    const editor = editorRef.current;
    if (!editor) return;
    const clean = safeNoteHtml(editor.innerHTML);
    const text = notePlainText(clean).trim();
    setWordCount(text ? text.split(/\s+/).length : 0);
    onChange(clean);
    rememberSelection();
  }

  function exec(cmd, value = null) {
    editorRef.current?.focus();
    restoreSelection();
    document.execCommand(cmd, false, value);
    persist();
  }

  async function insertImage(file) {
    if (!file?.type.startsWith('image/')) return;
    if (file.size > 8 * 1024 * 1024) {
      onImageError('Choose an image smaller than 8 MB.');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const data = canvas.toDataURL('image/jpeg', 0.8);
      editorRef.current?.focus();
      restoreSelection();
      document.execCommand('insertImage', false, data);
      persist();
    } catch {
      onImageError('Could not add that image. Try JPG or PNG.');
    } finally {
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  }

  return (
    <>
      <div className="note-format-bar" role="toolbar" aria-label="Formatting" onMouseDown={rememberSelection}>
        <button type="button" className="format-btn" title="Bold" onMouseDown={e => e.preventDefault()} onClick={() => exec('bold')}><Bold size={15} /></button>
        <button type="button" className="format-btn" title="Italic" onMouseDown={e => e.preventDefault()} onClick={() => exec('italic')}><Italic size={15} /></button>
        <button type="button" className="format-btn" title="Underline" onMouseDown={e => e.preventDefault()} onClick={() => exec('underline')}><Underline size={15} /></button>
        <button type="button" className="format-btn" title="Highlight" onMouseDown={e => e.preventDefault()} onClick={() => exec('hiliteColor', '#f1df9c')}><Highlighter size={15} /></button>
        <select
          className="format-select"
          aria-label="Font family"
          value={font}
          onMouseDown={rememberSelection}
          onChange={e => { setFont(e.target.value); exec('fontName', e.target.value); }}
        >
          {NOTE_FONTS.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
        <button
          type="button"
          className="format-btn"
          title="Insert image"
          onMouseDown={e => { e.preventDefault(); rememberSelection(); }}
          onClick={() => imageInputRef.current?.click()}
        >
          <ImagePlus size={15} /> Image
        </button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={e => insertImage(e.target.files?.[0])}
        />
      </div>

      <div
        ref={editorRef}
        className="note-editable"
        role="textbox"
        aria-multiline="true"
        contentEditable
        suppressContentEditableWarning
        data-placeholder="Write freely — capture a misconception, warm-up prompt, or tomorrow’s reminder…"
        onInput={persist}
        onKeyUp={rememberSelection}
        onMouseUp={rememberSelection}
        onBlur={rememberSelection}
        onPaste={e => {
          const img = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'))?.getAsFile();
          if (img) { e.preventDefault(); insertImage(img); return; }
          const text = e.clipboardData?.getData('text/plain');
          if (text) { e.preventDefault(); document.execCommand('insertText', false, text); persist(); }
        }}
      />
      <div className="note-footer">
        <span>Saved locally on this device</span>
        <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
      </div>
    </>
  );
}

export default function App() {
  const rootRef = useRef(null);
  const [screen, setScreen] = useState('home');
  const [activeClass, setActiveClass] = useState(() => localStorage.getItem(CLASS_KEY) || PRESET_CLASSES[0].name);
  const [reports, setReports] = useState(() => loadJson(HISTORY_KEY, createSeedReports));
  const [notes, setNotes] = useState(() => loadJson(NOTES_KEY, createSeedNotes));
  const [currentReportId, setCurrentReportId] = useState(() => loadJson(HISTORY_KEY, createSeedReports).at(-1)?.id || null);
  const [selectedNoteId, setSelectedNoteId] = useState(() => loadJson(NOTES_KEY, createSeedNotes)[0]?.id || null);

  // Diagnosis form state
  const preset = PRESET_CLASSES.find(c => c.name === activeClass) || PRESET_CLASSES[0];
  const [topic, setTopic] = useState(preset.defaultTopic);
  const [students, setStudents] = useState(preset.students);
  const [guide, setGuide] = useState('');
  const [answers, setAnswers] = useState('');
  const [materials, setMaterials] = useState('');
  const [intervention, setIntervention] = useState('');
  const [processingStage, setProcessingStage] = useState(0);

  // Notes search & crumple discard
  const [noteQuery, setNoteQuery] = useState('');
  const [discardedNote, setDiscardedNote] = useState(null);
  const trashRef = useRef(null);
  const dragArmed = useRef(false);
  const paperReady = useRef(false);

  // UI feedback & preferences
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('faultline-theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const isDark = theme === 'dark';
  const [soundOn, setSoundOn] = useState(isSoundOn);
  const [apiReady, setApiReady] = useState(false);
  const [toast, setToast] = useState(null); // { message, actionLabel?, onAction? }
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('faultline-theme', theme); } catch { /* ignore */ }
  }, [theme]);

  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(reports)); } catch { /* ignore */ }
  }, [reports]);

  useEffect(() => {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); } catch { /* ignore */ }
  }, [notes]);

  useEffect(() => {
    try { localStorage.setItem(CLASS_KEY, activeClass); } catch { /* ignore */ }
  }, [activeClass]);

  useEffect(() => {
    fetch('/api/status')
      .then(r => r.json())
      .then(data => setApiReady(Boolean(data.aiReady)))
      .catch(() => setApiReady(false));
  }, []);

  // Lenis smooth scroll
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    if (reducedMotion) return () => mq.removeEventListener('change', onChange);

    const lenis = new Lenis({ duration: 0.95, smoothWheel: true, syncTouch: false, wheelMultiplier: 0.85 });
    let rafId = 0;
    const raf = time => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      mq.removeEventListener('change', onChange);
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [reducedMotion]);

  // GSAP screen transition
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const el = rootRef.current?.querySelector('.screen-content');
        if (el) {
          gsap.fromTo(
            el,
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out', clearProps: 'transform,opacity' }
          );
        }
        const cards = rootRef.current?.querySelectorAll('.stagger-in');
        if (cards?.length) {
          gsap.fromTo(
            cards,
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.38, stagger: 0.055, ease: 'power2.out', clearProps: 'transform,opacity' }
          );
        }
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [screen, currentReportId], revertOnUpdate: true }
  );

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // PaperCrumple drag-to-trash handler
  useEffect(() => {
    if (!discardedNote) return;
    const finishDrag = e => {
      if (!dragArmed.current) return;
      dragArmed.current = false;
      const rect = trashRef.current?.getBoundingClientRect();
      if (rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        playSound('trash');
        setDiscardedNote(null);
        setToast({ message: 'Note moved to trash.' });
      }
    };
    const onKey = e => {
      if (e.key === 'Escape') restoreDiscardedNote();
    };
    window.addEventListener('pointerup', finishDrag, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerup', finishDrag, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [discardedNote]);

  const currentReport = useMemo(
    () => reports.find(r => r.id === currentReportId) || reports.at(-1) || null,
    [reports, currentReportId]
  );

  const totalAnswers = useMemo(
    () => reports.reduce((sum, r) => sum + (r.responsesReviewed || 0), 0),
    [reports]
  );

  const activeClustersCount = useMemo(
    () => (currentReport?.patterns || []).filter(p => p.type !== 'EXTEND').length,
    [currentReport]
  );

  const avgAccuracy = useMemo(() => {
    if (!currentReport?.questions?.length || !currentReport.responsesReviewed) return 0;
    const sum = currentReport.questions.reduce(
      (acc, q) => acc + (q.correctCount / currentReport.responsesReviewed) * 100,
      0
    );
    return Math.round(sum / currentReport.questions.length);
  }, [currentReport]);

  function showToast(message, actionLabel = null, onAction = null) {
    setToast({ message, actionLabel, onAction });
  }

  function handleSelectClass(cls) {
    playSound('tab');
    setActiveClass(cls.name);
    setTopic(cls.defaultTopic);
    setStudents(cls.students);
  }

  function navigate(next) {
    playSound('nav');
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  async function runDiagnosis(input) {
    playSound('analyze');
    setProcessingStage(0);
    setScreen('processing');
    const started = Date.now();
    const timer = window.setInterval(() => setProcessingStage(s => Math.min(2, s + 1)), 620);

    try {
      let result = null;
      if (apiReady) {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            guide: input.guide,
            responses: input.answers,
            materials: input.materials,
            intervention: input.intervention,
            className: input.className,
            topic: input.topic,
            demo: Boolean(input.demo)
          })
        });
        if (res.ok) result = await res.json();
      }

      if (!result) {
        result = buildLocalReport(input);
      }

      const elapsed = Date.now() - started;
      if (elapsed < 1750) {
        await new Promise(resolve => window.setTimeout(resolve, 1750 - elapsed));
      }

      const saved = {
        ...result,
        id: crypto.randomUUID(),
        className: input.className,
        topic: input.topic || 'Untitled diagnosis',
        intervention: input.intervention || '',
        createdAt: new Date().toISOString()
      };

      setReports(prev => [...prev, saved].slice(-30));
      setCurrentReportId(saved.id);
      setScreen('report');
      playSound('done');
      showToast(result.mode === 'claude' ? 'AI diagnosis ready.' : 'Report ready (local sample mode).');
    } catch {
      setScreen('new');
      showToast('Could not finish analysis. Check your inputs and try again.');
    } finally {
      window.clearInterval(timer);
    }
  }

  function handleExportReport() {
    if (!currentReport) return;
    playSound('save');
    const qs = (currentReport.questions || []).map(
      (q, i) => `Q${i + 1}: ${q.label} — ${q.correctCount}/${currentReport.responsesReviewed} correct${q.flagged ? ` [Review: ${q.flagReason}]` : ''}`
    );
    const pats = (currentReport.patterns || []).flatMap(p => [
      `${p.type} · ${severityLabel(p, currentReport.responsesReviewed)} · ${p.label} (${p.count} students)`,
      p.reasoning,
      `Evidence: ${(p.evidence || []).join(' | ')}`,
      `Targeted move: ${p.teacherMove}`,
      ''
    ]);
    const text = [
      `FAULTLINE · ${currentReport.topic}`,
      currentReport.className,
      `${currentReport.responsesReviewed} answers reviewed`,
      '',
      'QUESTION OVERVIEW',
      ...qs,
      '',
      'WHOLE-CLASS RETEACH',
      currentReport.wholeClassReteach,
      '',
      'MISCONCEPTION CLUSTERS',
      ...pats,
      'EXAM-STYLE PRACTICE PROMPT',
      currentReport.examPractice
    ].join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `faultline-${currentReport.topic.toLowerCase().replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopyMoves() {
    if (!currentReport) return;
    playSound('save');
    const text = [
      `Whole-class reteach: ${currentReport.wholeClassReteach}`,
      ...currentReport.patterns.filter(p => p.type !== 'EXTEND').map(p => `${p.label}: ${p.teacherMove}`),
      `Practice prompt: ${currentReport.examPractice}`
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('Lesson moves copied to clipboard.');
    } catch {
      showToast('Clipboard access unavailable in this browser.');
    }
  }

  function removeReport(report) {
    playSound('delete');
    const idx = reports.findIndex(r => r.id === report.id);
    setReports(prev => prev.filter(r => r.id !== report.id));
    showToast('Report removed.', 'Undo', () => {
      playSound('undo');
      setReports(prev => {
        const next = [...prev];
        next.splice(Math.min(idx, next.length), 0, report);
        return next;
      });
    });
  }

  function createNote() {
    playSound('create');
    const note = {
      id: crypto.randomUUID(),
      title: '',
      body: '',
      color: 'sage',
      updatedAt: new Date().toISOString()
    };
    setNotes(prev => [note, ...prev]);
    setSelectedNoteId(note.id);
    setScreen('notes');
  }

  function deleteNoteWithCrumple(id) {
    const target = notes.find(n => n.id === id);
    if (!target || discardedNote) return;
    playSound('delete');
    setNotes(prev => prev.filter(n => n.id !== id));
    setSelectedNoteId(notes.find(n => n.id !== id)?.id || null);
    paperReady.current = false;
    dragArmed.current = false;
    setDiscardedNote(target);
  }

  function restoreDiscardedNote() {
    if (!discardedNote) return;
    playSound('undo');
    setNotes(prev => [discardedNote, ...prev]);
    setSelectedNoteId(discardedNote.id);
    setDiscardedNote(null);
    showToast('Note restored.');
  }

  const uploadText = (event, setter) => {
    const file = event.target.files?.[0];
    if (!file) return;
    file.text().then(setter).catch(() => {});
  };

  // Compute trends across history
  const trends = useMemo(() => {
    const sorted = [...reports].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const map = new Map();
    for (const rep of sorted) {
      for (const pat of rep.patterns || []) {
        if (pat.type === 'EXTEND') continue;
        const arr = map.get(pat.label) || [];
        arr.push({ count: pat.count, date: rep.createdAt, intervention: rep.intervention });
        map.set(pat.label, arr);
      }
    }
    return [...map.entries()]
      .filter(([, arr]) => arr.length > 1)
      .map(([label, arr]) => ({
        label,
        before: arr.at(-2),
        after: arr.at(-1),
        delta: arr.at(-1).count - arr.at(-2).count
      }));
  }, [reports]);

  const activeNav = screen === 'report' ? 'report' : screen === 'processing' ? 'new' : screen;
  const breadcrumbMap = {
    home: 'Dashboard',
    new: 'New diagnosis',
    processing: 'Analyzing…',
    report: 'Class report',
    history: 'Class history',
    notes: 'Teaching notes'
  };

  const shelfItems = notes.length
    ? notes.slice(0, 5).map(n => ({ label: n.title.trim() || 'Untitled note', value: n.id }))
    : [{ label: 'Start a teaching note', value: '__new__' }];

  const selectedNote = notes.find(n => n.id === selectedNoteId) || null;
  const filteredNotes = [...notes]
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .filter(n => `${n.title} ${notePlainText(n.body || '')}`.toLowerCase().includes(noteQuery.toLowerCase()));

  return (
    <div className="app-shell" ref={rootRef}>
      {/* Sidebar */}
      <aside className="sidebar" aria-label="Main navigation">
        <button className="brand" onClick={() => navigate('home')}>
          <span className="brand-mark">
            <svg width="20" height="20" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <path d="M2 14h5l3-8 4 16 3-8h9" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-name">
            Faultline
            <span>Diagnostic SaaS</span>
          </span>
        </button>

        <div className="nav-label">Workspace</div>
        <div className="animated-side-nav">
          <BranchedMenu
            key={`${activeNav}-${theme}`}
            items={[
              {
                label: 'Dashboard',
                children: [
                  { value: 'home', label: 'Overview', icon: <LayoutDashboard size={15} /> },
                  { value: 'new', label: 'New diagnosis', icon: <Plus size={15} /> },
                  { value: 'report', label: 'Latest report', icon: <Activity size={15} /> },
                  { value: 'history', label: 'Class history', icon: <History size={15} /> },
                  { value: 'notes', label: 'Teaching notes', icon: <StickyNote size={15} /> }
                ]
              }
            ]}
            defaultOpen={0}
            defaultActive={activeNav}
            onSelect={val => navigate(val)}
            color={isDark ? '#c6d4c8' : '#2b3f33'}
            accentColor={isDark ? '#5cbf87' : '#234f3d'}
            lineColor={isDark ? '#2f3d34' : '#cad6c9'}
            width={214}
            rowHeight={40}
            indent={34}
            fontSize={13.5}
          />
        </div>

        <div className="sidebar-divider" />

        <div className="nav-label">Your classes</div>
        <div className="class-switcher">
          {PRESET_CLASSES.map(cls => {
            const isActive = cls.name === activeClass;
            return (
              <button
                key={cls.id}
                className={`class-pill ${isActive ? 'active' : ''}`}
                onClick={() => handleSelectClass(cls)}
              >
                <span className="class-icon"><FlaskConical size={14} /></span>
                <span className="class-pill-copy">
                  <strong>{cls.name.split('·')[0].trim()}</strong>
                  <small>{cls.students} students · {cls.name.split('·').at(-1)?.trim()}</small>
                </span>
                {isActive && <span className="class-dot" />}
              </button>
            );
          })}
        </div>

        <div className="sidebar-bottom">
          <button
            className="help-link"
            onClick={() => showToast('Faultline combines Faultline UI + Fault Signal 3D maps, physics notes, and local-first privacy.')}
          >
            <CircleHelp size={15} /> About Faultline
          </button>
          <div className="profile-card">
            <span className="profile-avatar"><ShieldCheck size={15} /></span>
            <span>
              <strong>Local workspace</strong>
              <small>Auto-saved in browser</small>
            </span>
          </div>
        </div>
      </aside>

      {/* Main shell */}
      <div className="page-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Faultline</span>
            <span className="crumb-slash">/</span>
            <strong>{breadcrumbMap[screen]}</strong>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="theme-toggle"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => {
                playSound('toggle');
                setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
              }}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <BellToggle
              label="Interface sounds"
              offLabel="Sound off"
              onLabel="Sound on"
              color={isDark ? '#cbd6cc' : '#263e30'}
              background={isDark ? '#1f2723' : '#e5ede5'}
              onColor={isDark ? '#0d1611' : '#ffffff'}
              onBackground={isDark ? '#4da374' : '#234f3d'}
              size="sm"
              radius={18}
              ringAmplitude={10}
              waves={false}
              badge={false}
              clapper={false}
              pressed={soundOn}
              onChange={val => {
                setSoundOn(val);
                setSoundEnabled(val);
                if (val) playSound('toggle', true);
              }}
            />
            <span className={`connection-pill ${apiReady ? 'connected' : ''}`}>
              <span className="connection-dot" />
              {apiReady ? 'AI API connected' : 'Local demo engine'}
            </span>
          </div>
        </header>

        <main className={`page-content ${screen === 'notes' ? 'page-content-notes' : ''}`}>
          {/* HOME */}
          {screen === 'home' && (
            <section className="screen-content">
              <header className="dashboard-header">
                <div>
                  <span className="kicker">
                    <Activity size={13} /> {activeClass}
                  </span>
                  <BlurText
                    text="See where understanding shifts."
                    animateBy="words"
                    delay={55}
                    direction="top"
                    className="hero-title"
                    trigger="load"
                  />
                  <p className="hero-sub">
                    Surface shared misconception patterns across anonymised answers, track interventions over time, and keep your teaching notes in one calm space.
                  </p>
                </div>
                <div className="hero-actions">
                  <button className="btn-secondary" onClick={() => navigate('notes')}>
                    <StickyNote size={15} /> Notes
                  </button>
                  <button className="btn-primary" onClick={() => navigate('new')}>
                    <Plus size={16} /> New diagnosis
                  </button>
                </div>
              </header>

              {/* KPI Bento Strip */}
              <div className="kpi-grid">
                <SpotlightCard className="kpi-card stagger-in">
                  <div className="kpi-top">
                    <span className="kpi-icon"><Users size={16} /></span>
                    <span className="kpi-badge">All reports</span>
                  </div>
                  <div className="kpi-value"><CountUp to={totalAnswers} /></div>
                  <div className="kpi-label">Answers reviewed</div>
                </SpotlightCard>

                <SpotlightCard className="kpi-card stagger-in">
                  <div className="kpi-top">
                    <span className="kpi-icon gold"><AlertTriangle size={16} /></span>
                    <span className="kpi-badge">Latest</span>
                  </div>
                  <div className="kpi-value"><CountUp to={activeClustersCount} /></div>
                  <div className="kpi-label">Clusters to revisit</div>
                </SpotlightCard>

                <SpotlightCard className="kpi-card stagger-in">
                  <div className="kpi-top">
                    <span className="kpi-icon blue"><Activity size={16} /></span>
                    <span className="kpi-badge">Latest</span>
                  </div>
                  <div className="kpi-value"><CountUp to={avgAccuracy} suffix="%" /></div>
                  <div className="kpi-label">Mean question accuracy</div>
                </SpotlightCard>

                <SpotlightCard className="kpi-card stagger-in">
                  <div className="kpi-top">
                    <span className="kpi-icon"><StickyNote size={16} /></span>
                    <span className="kpi-badge">Saved</span>
                  </div>
                  <div className="kpi-value"><CountUp to={notes.length} /></div>
                  <div className="kpi-label">Teaching notes</div>
                </SpotlightCard>
              </div>

              {/* Bento Columns */}
              <div className="home-bento">
                <SpotlightCard className="bento-panel stagger-in">
                  <div className="panel-head">
                    <div>
                      <span className="panel-kicker">Plan & reflect</span>
                      <h2>Teaching notes shelf</h2>
                    </div>
                    <button className="quiet-link" onClick={() => navigate('notes')}>
                      Open notebook <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="folder-shelf">
                    <FolderFloat
                      items={shelfItems}
                      label="Teacher notes"
                      sublabel={`${notes.length} saved ${notes.length === 1 ? 'note' : 'notes'}`}
                      trigger="click"
                      closeOnSelect
                      physics={!reducedMotion}
                      drift={0.18}
                      width={190}
                      height={126}
                      spread={98}
                      lift={28}
                      tilt={5}
                      flapAngle={25}
                      folderColor="#d6e5d6"
                      frontColor="#5a8567"
                      paperColor="#fffdf5"
                      itemColor="#f5f1df"
                      itemTextColor="#223629"
                      labelColor="#f7faf5"
                      onSelect={id => {
                        playSound('shelf');
                        if (id === '__new__') createNote();
                        else {
                          setSelectedNoteId(id);
                          navigate('notes');
                        }
                      }}
                    />
                  </div>

                  <div className="dashboard-note-list">
                    {notes.slice(0, 3).map(n => (
                      <button
                        key={n.id}
                        className="dashboard-note-row"
                        onClick={() => {
                          setSelectedNoteId(n.id);
                          navigate('notes');
                        }}
                      >
                        <span className="note-tone-dot" data-tone={n.color || 'sage'} />
                        <span className="dashboard-note-copy">
                          <strong>{n.title.trim() || 'Untitled note'}</strong>
                          <small>{notePlainText(n.body || '').trim().slice(0, 82) || 'Click to start writing…'}</small>
                        </span>
                        <ArrowRight size={14} color="#7c8a80" />
                      </button>
                    ))}
                  </div>

                  <p className="local-footnote">
                    <ShieldCheck size={13} /> Stored privately in your browser. Click the folder to fan notes out.
                  </p>
                </SpotlightCard>

                <SpotlightCard className="bento-panel stagger-in">
                  <div className="panel-head">
                    <div>
                      <span className="panel-kicker">3D Reasoning Map</span>
                      <h2>Latest diagnosis</h2>
                    </div>
                    {currentReport && (
                      <button className="quiet-link" onClick={() => navigate('report')}>
                        Full report <ArrowRight size={14} />
                      </button>
                    )}
                  </div>

                  {currentReport ? (
                    <>
                      <button className="recent-report-btn" onClick={() => navigate('report')}>
                        <span className="recent-mark"><Activity size={17} /></span>
                        <span>
                          <strong>{currentReport.topic}</strong>
                          <small>{formatDate(currentReport.createdAt)} · {currentReport.className}</small>
                        </span>
                        <ArrowRight size={15} />
                      </button>

                      <DeferredPatternMap
                        reducedMotion={reducedMotion}
                        patterns={currentReport.patterns || []}
                        total={currentReport.responsesReviewed || 1}
                      />
                      <p className="map-caption">Node size reflects how many student answers share the pattern.</p>

                      <ul className="pattern-index">
                        {(currentReport.patterns || []).slice(0, 3).map(pat => (
                          <li key={pat.label}>
                            <span className={`pattern-dot ${pat.type.toLowerCase()}`} />
                            <span>{pat.label}</span>
                            <strong>{pat.count}</strong>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>No diagnoses yet. Start your first check above.</p>
                  )}
                </SpotlightCard>
              </div>

              <SpotlightCard className="seismo-banner stagger-in">
                <div>
                  <h3>Run a quick intervention check</h3>
                  <p>Upload a new answer set after reteaching to compare cluster counts side by side in Class History.</p>
                </div>
                <SeismoWave width={140} height={36} loop={!reducedMotion} />
              </SpotlightCard>
            </section>
          )}

          {/* NEW DIAGNOSIS */}
          {screen === 'new' && (
            <section className="screen-content">
              <header className="dashboard-header">
                <div>
                  <span className="kicker"><Sparkles size={13} /> New check</span>
                  <BlurText text="Start a diagnosis." animateBy="words" delay={45} className="hero-title" trigger="load" />
                  <p className="hero-sub">Bring your marking guide and anonymised student answers together. Faultline surfaces shared reasoning fractures.</p>
                </div>
              </header>

              <div className="diagnosis-layout">
                <SpotlightCard className="form-card">
                  <form
                    style={{ display: 'grid', gap: 18 }}
                    onSubmit={e => {
                      e.preventDefault();
                      runDiagnosis({ className: activeClass, topic, students, guide, answers, materials, intervention, demo: false });
                    }}
                  >
                    <div className="context-grid">
                      <label className="field-label">
                        Class
                        <input className="field-input" value={activeClass} onChange={e => setActiveClass(e.target.value)} />
                      </label>
                      <label className="field-label">
                        Topic
                        <input className="field-input" value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Cellular respiration" />
                      </label>
                      <label className="field-label">
                        Students
                        <input className="field-input" type="number" min="1" max="200" value={students} onChange={e => setStudents(e.target.value)} />
                      </label>
                    </div>

                    <div>
                      <div className="block-head">
                        <span className="block-icon"><BookOpenText size={16} /></span>
                        <div>
                          <h3>Marking guide</h3>
                          <p>Paste the rubric, key idea, or success criteria.</p>
                        </div>
                        <label className="upload-btn">
                          <Upload size={13} /> Attach TXT/CSV
                          <input type="file" accept=".txt,.csv" onChange={e => uploadText(e, setGuide)} />
                        </label>
                      </div>
                      <textarea
                        className="field-textarea"
                        rows={4}
                        value={guide}
                        onChange={e => setGuide(e.target.value)}
                        placeholder="Paste the rubric or expected reasoning…"
                      />
                    </div>

                    <div>
                      <div className="block-head">
                        <span className="block-icon"><Users size={16} /></span>
                        <div>
                          <h3>Student answers</h3>
                          <p>One anonymised response per line or CSV row.</p>
                        </div>
                        <label className="upload-btn">
                          <Upload size={13} /> Attach TXT/CSV
                          <input type="file" accept=".txt,.csv" onChange={e => uploadText(e, setAnswers)} />
                        </label>
                      </div>
                      <textarea
                        className="field-textarea"
                        rows={6}
                        value={answers}
                        onChange={e => setAnswers(e.target.value)}
                        placeholder={'Paste anonymised answers here…\nOne response per line.'}
                      />
                    </div>

                    <div className="privacy-bar">
                      <ShieldCheck size={15} />
                      <span>Remove names first. In local mode, text never leaves your browser.</span>
                    </div>

                    <details className="optional-details">
                      <summary><Plus size={14} /> Add lesson notes <small>Optional</small></summary>
                      <div className="optional-body">
                        <textarea className="field-textarea" rows={3} value={materials} onChange={e => setMaterials(e.target.value)} placeholder="Key points taught during the lesson…" />
                      </div>
                    </details>

                    <details className="optional-details">
                      <summary><Plus size={14} /> Log an intervention <small>Optional · tracks progress</small></summary>
                      <div className="optional-body">
                        <textarea className="field-textarea" rows={2} value={intervention} onChange={e => setIntervention(e.target.value)} placeholder="e.g. Two-column breathing vs respiration sort" />
                      </div>
                    </details>

                    <div className="form-actions">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => runDiagnosis({ className: activeClass, topic, students, guide: EXAMPLE_GUIDE, answers: EXAMPLE_ANSWERS, materials: '', intervention: intervention || 'Sample walkthrough', demo: true })}
                      >
                        Use sample report
                      </button>
                      <button type="submit" className="btn-primary" disabled={!guide.trim() || !answers.trim()}>
                        <Sparkles size={15} /> Analyze answers <ArrowRight size={15} />
                      </button>
                    </div>
                  </form>
                </SpotlightCard>

                <SpotlightCard className="side-guide-card">
                  <span className="panel-kicker">How Faultline works</span>
                  <h3>From raw answers to a reteach move</h3>
                  <div className="guide-step">
                    <span className="guide-num">1</span>
                    <div><strong>Group reasoning</strong>Answers failing at the same conceptual step cluster together automatically.</div>
                  </div>
                  <div className="guide-step">
                    <span className="guide-num">2</span>
                    <div><strong>Inspect evidence</strong>Every cluster quotes anonymised student excerpts so you stay in control.</div>
                  </div>
                  <div className="guide-step">
                    <span className="guide-num">3</span>
                    <div><strong>Track interventions</strong>Re-run after reteaching and view before/after deltas in Class History.</div>
                  </div>
                  <SeismoWave width={180} height={34} />
                </SpotlightCard>
              </div>
            </section>
          )}

          {/* PROCESSING */}
          {screen === 'processing' && (
            <section className="processing-screen screen-content" aria-live="polite">
              <div className="processing-visual">
                <span className="process-orbit" />
                <span className="process-orbit process-orbit--b" />
                <span className="process-orbit process-orbit--c" />
                <div className="processing-core"><Activity size={30} /></div>
              </div>
              <SeismoWave width={160} height={32} loop={!reducedMotion} />
              <h1 style={{ marginTop: 14 }}>Mapping reasoning patterns…</h1>
              <p>Scanning {topic || 'your class answers'} for shared conceptual fractures.</p>
              <div className="processing-steps">
                {['Reading anonymised responses', 'Comparing against marking guide', 'Clustering patterns & drafting moves'].map((label, idx) => (
                  <div key={label} className={`process-step ${idx < processingStage ? 'complete' : ''} ${idx === processingStage ? 'current' : ''}`}>
                    {idx < processingStage ? <Check size={15} /> : idx === processingStage ? <LoaderCircle size={15} className="spinner" /> : <Clock3 size={15} opacity={0.4} />}
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* REPORT */}
          {screen === 'report' && (
            <section className="screen-content">
              {currentReport ? (
                <>
                  <header className="dashboard-header">
                    <div>
                      <div className="report-meta">
                        <span>{currentReport.className}</span>
                        <span>·</span>
                        <span>{currentReport.topic}</span>
                        <span>·</span>
                        <span>{formatDate(currentReport.createdAt)}</span>
                      </div>
                      <BlurText text="Class misconception report" animateBy="words" delay={45} className="hero-title" trigger="load" />
                      <p className="hero-sub">Patterns across {currentReport.responsesReviewed} responses. Review the excerpts, then pick your next move.</p>
                    </div>
                    <div className="hero-actions">
                      <button className="btn-secondary" onClick={handleExportReport}><ArrowDownToLine size={15} /> Export</button>
                      <button className="btn-primary" onClick={() => navigate('new')}><Plus size={15} /> New diagnosis</button>
                    </div>
                  </header>

                  <div className="report-metrics-strip">
                    <span><strong>{currentReport.responsesReviewed}</strong> answers reviewed</span>
                    <span><strong>{(currentReport.patterns || []).filter(p => p.type !== 'EXTEND').length}</strong> clusters to address</span>
                    <span><strong>{(currentReport.questions || []).length}</strong> questions checked</span>
                    <span className="report-source-badge">{currentReport.mode === 'claude' ? 'AI analysis' : 'Sample / Local data'}</span>
                  </div>

                  <div className="report-grid">
                    <div className="report-main">
                      <SpotlightCard className="report-card stagger-in">
                        <div className="panel-head">
                          <div>
                            <span className="panel-kicker">Question results</span>
                            <h2>Where answers held up</h2>
                          </div>
                        </div>
                        <div className="question-list">
                          {(currentReport.questions || []).map((q, idx) => {
                            const pct = currentReport.responsesReviewed
                              ? Math.round((q.correctCount / currentReport.responsesReviewed) * 100)
                              : 0;
                            return (
                              <div key={`${q.label}-${idx}`} className="question-item">
                                <div className="question-top">
                                  <span className="q-num">Q{idx + 1}</span>
                                  <div className="q-copy">
                                    <h3>{q.label}</h3>
                                    {q.flagged && q.flagReason && <p>{q.flagReason}</p>}
                                  </div>
                                  <span className={`q-flag ${q.flagged ? 'flagged' : ''}`}>{q.flagged ? 'Review' : 'On track'}</span>
                                </div>
                                <div className="q-bar-wrap">
                                  <div className="q-bar-track">
                                    <div className={`q-bar-fill ${q.flagged ? 'flagged' : ''}`} style={{ width: `${pct}%` }} />
                                  </div>
                                  <span className="q-pct">{pct}% ({q.correctCount}/{currentReport.responsesReviewed})</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </SpotlightCard>

                      <SpotlightCard className="report-card stagger-in">
                        <div className="panel-head">
                          <div>
                            <span className="panel-kicker">Misconception clusters</span>
                            <h2>Reasoning patterns to address</h2>
                          </div>
                          <button className="quiet-link" onClick={handleCopyMoves}><Clipboard size={14} /> Copy moves</button>
                        </div>
                        <div>
                          {(currentReport.patterns || []).map(pat => {
                            const kind = pat.type === 'REVISIT' ? 'revisit' : pat.type === 'EXTEND' ? 'extend' : 'check';
                            return (
                              <article key={pat.label} className="finding-row">
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div className="finding-badges">
                                    <span className={`priority-pill ${kind}`}>{pat.type === 'REVISIT' ? 'Revisit' : pat.type === 'EXTEND' ? 'Strength' : 'Check'}</span>
                                    <span className="severity-tag">{severityLabel(pat, currentReport.responsesReviewed)}</span>
                                    <span className="severity-tag">· {pat.confidence} confidence</span>
                                  </div>
                                  <h3>{pat.label}</h3>
                                  <p>{pat.reasoning}</p>
                                  <div className="evidence-row">
                                    <FileText size={13} />
                                    <span>Evidence:</span>
                                    {(pat.evidence || []).map((q, i) => <q key={i}>{q.replace(/^“|”$/g, '')}</q>)}
                                  </div>
                                  <div className="move-box">
                                    <BookOpenText size={16} color="#234f3d" style={{ flexShrink: 0, marginTop: 2 }} />
                                    <div>
                                      <strong>Targeted move</strong>
                                      <p>{pat.teacherMove}</p>
                                    </div>
                                  </div>
                                </div>
                                <div className="finding-count">
                                  <strong>{pat.count}</strong>
                                  <span>students</span>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </SpotlightCard>

                      <div className="reteach-box stagger-in">
                        <span className="reteach-icon"><Users size={18} /></span>
                        <div>
                          <span className="panel-kicker" style={{ color: 'rgba(255,255,255,0.68)' }}>Whole-class reteach</span>
                          <h2>Start with the shared idea</h2>
                          <p>{currentReport.wholeClassReteach}</p>
                        </div>
                      </div>
                    </div>

                    <aside className="report-rail">
                      <SpotlightCard className="rail-card stagger-in">
                        <span className="panel-kicker">Class pulse</span>
                        <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Pattern coverage</h3>
                        {(currentReport.patterns || []).map(pat => {
                          const share = currentReport.responsesReviewed
                            ? Math.round((pat.count / currentReport.responsesReviewed) * 100)
                            : 0;
                          return (
                            <div key={pat.label} className="progress-row">
                              <div className="progress-row-head">
                                <span>{pat.label}</span>
                                <strong>{pat.count}/{currentReport.responsesReviewed}</strong>
                              </div>
                              <div className="progress-track">
                                <div className={`progress-fill ${pat.type.toLowerCase()}`} style={{ width: `${share}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </SpotlightCard>

                      <SpotlightCard className="rail-card stagger-in">
                        <span className="panel-kicker">3D Cluster Map</span>
                        <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>How ideas connect</h3>
                        <DeferredPatternMap
                          reducedMotion={reducedMotion}
                          patterns={currentReport.patterns || []}
                          total={currentReport.responsesReviewed || 1}
                        />
                        <p className="map-caption" style={{ marginBottom: 0 }}>Larger nodes represent more matching student responses.</p>
                      </SpotlightCard>

                      <SpotlightCard className="rail-card stagger-in">
                        <span className="panel-kicker">Transfer check</span>
                        <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Practice prompt</h3>
                        <p style={{ margin: '0 0 12px', fontSize: 13, lineHeight: 1.55, color: 'var(--muted)' }}>
                          {currentReport.examPractice}
                        </p>
                        <button className="btn-secondary" style={{ width: '100%' }} onClick={handleCopyMoves}>
                          <Clipboard size={14} /> Copy lesson plan
                        </button>
                      </SpotlightCard>
                    </aside>
                  </div>
                </>
              ) : (
                <p>No report yet. <button className="quiet-link" onClick={() => navigate('new')}>Run a diagnosis</button></p>
              )}
            </section>
          )}

          {/* HISTORY */}
          {screen === 'history' && (
            <section className="screen-content">
              <header className="dashboard-header">
                <div>
                  <span className="kicker"><History size={13} /> Class history</span>
                  <BlurText text="Patterns over time." animateBy="words" delay={45} className="hero-title" trigger="load" />
                  <p className="hero-sub">Compare matching misconception clusters before and after an intervention.</p>
                </div>
                <button className="btn-primary" onClick={() => navigate('new')}><Plus size={15} /> New diagnosis</button>
              </header>

              <SpotlightCard className="report-card stagger-in" style={{ marginBottom: 18 }}>
                <div className="panel-head">
                  <div>
                    <span className="panel-kicker">After an intervention</span>
                    <h2>Cluster movement</h2>
                  </div>
                </div>
                {trends.length ? (
                  <div className="trend-list">
                    {trends.map(t => {
                      const improved = t.delta <= 0;
                      return (
                        <div key={t.label} className="trend-row">
                          <div>
                            <h3>{t.label}</h3>
                            <small>{t.after.intervention ? `After: ${t.after.intervention}` : `${formatDate(t.before.date)} → ${formatDate(t.after.date)}`}</small>
                          </div>
                          <div className="trend-metrics">
                            <span style={{ color: 'var(--muted)' }}>{t.before.count}</span>
                            <ArrowRight size={14} color="#8a968d" />
                            <strong>{t.after.count}</strong>
                            <span className={`trend-delta ${improved ? 'down' : 'up'}`}>
                              {improved ? <TrendingDown size={13} style={{ verticalAlign: -2, marginRight: 3 }} /> : <TrendingUp size={13} style={{ verticalAlign: -2, marginRight: 3 }} />}
                              {improved ? '−' : '+'}{Math.abs(t.delta)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>Run a second diagnosis on the same class to see trend comparisons here.</p>
                )}
              </SpotlightCard>

              <SpotlightCard className="report-card stagger-in">
                <div className="panel-head">
                  <div>
                    <span className="panel-kicker">Saved locally</span>
                    <h2>Past diagnoses ({reports.length})</h2>
                  </div>
                </div>
                <div className="history-list">
                  {[...reports].reverse().map(rep => (
                    <div key={rep.id} className="history-item">
                      <button
                        className="history-open"
                        onClick={() => {
                          setCurrentReportId(rep.id);
                          navigate('report');
                        }}
                      >
                        <span className="history-date"><Clock3 size={13} /> {formatDate(rep.createdAt)}</span>
                        <span className="history-copy">
                          <strong>{rep.topic}</strong>
                          <small>{rep.className} · {rep.responsesReviewed} answers · {(rep.patterns || []).filter(p => p.type !== 'EXTEND').length} clusters</small>
                        </span>
                        <ArrowRight size={15} color="#7c8a80" />
                      </button>
                      <button className="history-delete" aria-label={`Delete ${rep.topic}`} onClick={() => removeReport(rep)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </SpotlightCard>
            </section>
          )}

          {/* NOTES */}
          {screen === 'notes' && (
            <section className="screen-content">
              <header className="dashboard-header">
                <div>
                  <span className="kicker"><StickyNote size={13} /> Teaching notebook</span>
                  <BlurText text="Notes" animateBy="words" delay={45} className="hero-title" trigger="load" />
                  <p className="hero-sub">Lesson ideas, exit-ticket prompts, and student observations — auto-saved locally.</p>
                </div>
                <button className="btn-primary" onClick={createNote}><Plus size={15} /> New note</button>
              </header>

              <div className="notes-workspace">
                <SpotlightCard className="notes-browser">
                  <label className="notes-search">
                    <Search size={15} />
                    <input
                      placeholder="Search notes…"
                      value={noteQuery}
                      onChange={e => setNoteQuery(e.target.value)}
                    />
                  </label>
                  <div className="notes-list">
                    {filteredNotes.map(n => (
                      <button
                        key={n.id}
                        className={`notes-list-item ${selectedNote?.id === n.id ? 'selected' : ''}`}
                        onClick={() => setSelectedNoteId(n.id)}
                      >
                        <span className="note-tone-dot" data-tone={n.color || 'sage'} style={{ marginTop: 5 }} />
                        <span className="notes-list-copy">
                          <strong>{n.title.trim() || 'Untitled note'}</strong>
                          <small>{notePlainText(n.body || '').trim() || 'Start writing…'}</small>
                        </span>
                      </button>
                    ))}
                    {!filteredNotes.length && (
                      <p style={{ fontSize: 12.5, color: 'var(--muted)', padding: '12px 6px' }}>No notes match your search.</p>
                    )}
                  </div>
                </SpotlightCard>

                <SpotlightCard className={`note-editor-card note-tone-${selectedNote?.color || 'sage'}`}>
                  {selectedNote ? (
                    <>
                      <div className="note-editor-toolbar">
                        <span className="note-save-state"><span /> Auto-saved</span>
                        <div className="note-toolbar-actions">
                          <div className="note-color-picker" role="group" aria-label="Note color">
                            {NOTE_TONES.map(tone => (
                              <button
                                key={tone}
                                className={`note-color-swatch tone-${tone}`}
                                aria-label={`Tone ${tone}`}
                                aria-pressed={(selectedNote.color || 'sage') === tone}
                                onClick={() => setNotes(prev => prev.map(n => n.id === selectedNote.id ? { ...n, color: tone, updatedAt: new Date().toISOString() } : n))}
                              />
                            ))}
                          </div>
                          <button className="note-delete-btn" onClick={() => deleteNoteWithCrumple(selectedNote.id)}>
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      </div>
                      <div className="note-editor-body-wrap">
                        <input
                          className="note-title-input"
                          placeholder="Untitled note"
                          value={selectedNote.title}
                          onChange={e => setNotes(prev => prev.map(n => n.id === selectedNote.id ? { ...n, title: e.target.value, updatedAt: new Date().toISOString() } : n))}
                        />
                        <RichNoteEditor
                          key={selectedNote.id}
                          note={selectedNote}
                          onChange={body => setNotes(prev => prev.map(n => n.id === selectedNote.id ? { ...n, body, updatedAt: new Date().toISOString() } : n))}
                          onImageError={msg => showToast(msg)}
                        />
                      </div>
                    </>
                  ) : (
                    <div style={{ padding: 48, textAlign: 'center', color: 'var(--muted)' }}>
                      <p>Select a note or create a new one.</p>
                      <button className="btn-primary" onClick={createNote}><Plus size={15} /> Create note</button>
                    </div>
                  )}
                </SpotlightCard>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <button className={activeNav === 'home' ? 'active' : ''} onClick={() => navigate('home')}><LayoutDashboard size={18} />Home</button>
        <button className={activeNav === 'new' ? 'active' : ''} onClick={() => navigate('new')}><Plus size={18} />New</button>
        <button className={activeNav === 'history' ? 'active' : ''} onClick={() => navigate('history')}><History size={18} />History</button>
        <button className={activeNav === 'notes' ? 'active' : ''} onClick={() => navigate('notes')}><StickyNote size={18} />Notes</button>
      </nav>

      {/* Interactive 3D Paper Crumple Trash Overlay */}
      {discardedNote && (
        <div className="paper-dismiss-layer" role="dialog" aria-modal="true" aria-labelledby="discard-title">
          <div className="discard-instructions">
            <strong id="discard-title">Note crumpled</strong>
            <span>Drag the paper to the trash below, or press a button.</span>
          </div>
          <Suspense fallback={null}>
            <PaperCrumple
              src="/note-paper.svg"
              alt="Crumpled note"
              width={160}
              height={204}
              sceneHeight="100svh"
              releaseBehavior="stay"
              crumpleOnMount
              crumpleDuration={0.8}
              releaseDuration={0.5}
              foldCount={4}
              detail={38}
              paperColor="#f0eee4"
              shadow={false}
              onStateChange={state => {
                if (state === 'crumpled') {
                  if (!paperReady.current) playSound('crumple');
                  paperReady.current = true;
                }
                if (state === 'holding' && paperReady.current) dragArmed.current = true;
              }}
            />
          </Suspense>
          <div className="trash-drop-zone" ref={trashRef}>
            <span className="trash-zone-mark"><Trash2 size={16} /></span>
            <button
              className="btn-primary"
              style={{ minHeight: 36, padding: '0 13px', background: '#9e3d35', borderColor: '#9e3d35' }}
              onClick={() => { playSound('trash'); setDiscardedNote(null); showToast('Note moved to trash.'); }}
            >
              Trash note
            </button>
            <button className="discard-undo" onClick={restoreDiscardedNote}>Undo</button>
          </div>
        </div>
      )}

      {/* Animated Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast"
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="toast-check"><Check size={13} /></span>
            <span>{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button className="toast-action" onClick={() => { toast.onAction(); setToast(null); }}>
                {toast.actionLabel}
              </button>
            )}
            <button className="toast-close" aria-label="Dismiss" onClick={() => setToast(null)}><X size={14} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
