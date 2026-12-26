import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import {
  ArrowDownRight, ArrowUpRight, ArrowRight, Github, Linkedin, Mail,
  Menu, X, ExternalLink, Copy, Check, ChevronDown, Terminal
} from 'lucide-react';
import './styles.css';
import NemoPage from './NemoPage';
import HeroWorkbench from './HeroWorkbench';
import SonarWaterfall from './SonarWaterfall';
import ThemeToggle from './ThemeToggle';
import ScrollProgress from './ScrollProgress';

let activeWipes = 0;

function runCircularWipe(event, updateFn, duration = 560) {
  const reduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!document.startViewTransition || reduceMotion) {
    updateFn();
    return;
  }

  const trigger = event?.currentTarget;
  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  if (trigger && typeof trigger.getBoundingClientRect === 'function') {
    const rect = trigger.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  }

  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const root = document.documentElement;
  activeWipes += 1;
  root.classList.add('theme-wiping');

  const transition = document.startViewTransition(() => {
    updateFn();
  });

  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${maxRadius}px at ${x}px ${y}px)`
          ]
        },
        {
          duration,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'both',
          pseudoElement: '::view-transition-new(root)'
        }
      );
    })
    .catch(() => { });

  transition.finished.finally(() => {
    activeWipes = Math.max(0, activeWipes - 1);
    if (activeWipes === 0) {
      root.classList.remove('theme-wiping');
    }
  });
}

const logoUrl = `${import.meta.env.BASE_URL}logo.svg`;
const signatureUrl = `${import.meta.env.BASE_URL}signature.png`;

const NEMO_HASHES = new Set(['#/nemo', '#/project/nemo', '#nemo']);
const HOME_HASHES = new Set(['', '#', '#/', '#home', '#about', '#work', '#skills', '#contact']);

const notebookEntries = [
  {
    id: 'method',
    label: '01 · Method',
    title: 'Understand the mechanics before wrapping them in UI.',
    body: 'Most bugs come from rushing to code before reading the constraints closely. I prefer sketching the problem on paper, checking edge cases first, and building upward from clear fundamentals.'
  },
  {
    id: 'curiosity',
    label: '02 · Curiosity',
    title: 'Follow a question until it becomes something tangible.',
    body: 'I learn best when a small "how does this actually work?" turns into a hands-on experiment. Writing code, testing rough prototypes, and fixing what breaks teaches me far more than passive reading.'
  },
  {
    id: 'craft',
    label: '03 · Craft',
    title: 'Software should feel calm, fast, and responsive.',
    body: 'Good tools stay out of the way while giving immediate feedback. I enjoy pairing systems curiosity in C/C++ and Python with tactile, interactive web interfaces.'
  }
];

const skillDetails = {
  C: 'Learning memory layout, pointers, and foundational data structures without abstractions hiding what the hardware does.',
  'C++': 'Used for algorithmic problem solving, STL fluency, and building intuition around performance and type systems.',
  Python: 'Primary language for NEMO — parsing binary .XTF sonar logs, filtering acoustic speckle, and running CV inference.',
  JavaScript: 'Building interactive browser tools, canvas simulations, and client-side state logic.',
  React: 'Structuring component-driven interfaces, live telemetry consoles, and responsive dashboards.',
  'HTML & CSS': 'Clean layout architecture, typography, responsive grids, and themeable CSS tokens.',
  'Git & GitHub': 'Version control, collaborative branching with Team Davy.json, and automated deployment.',
  'AI & ML': 'Applying object detection (YOLO26n), segmentation (Attention U-Net), and CycleGAN augmentation to scarce sonar imagery.',
  'Problem Solving': 'Breaking ambiguous engineering challenges into testable pieces — from DSA practice to real-world constraints.'
};

const skillGroups = [
  { group: 'LANGUAGES', items: ['C', 'C++', 'Python', 'JavaScript'] },
  { group: 'BUILDING', items: ['React', 'HTML & CSS', 'Git & GitHub'] },
  { group: 'EXPLORING', items: ['AI & ML', 'Problem Solving'] }
];

const sketchbookProject = {
  number: '02',
  title: 'Ongoing Experiments & Systems Studies',
  type: 'SYSTEMS · ALGORITHMS · INTERACTIVE WEB',
  status: 'ACTIVE NOTEBOOK',
  details:
    'Alongside NEMO, I keep a running collection of smaller technical studies: implementing core data structures in C/C++, experimenting with real-time HTML5 canvas physics, and refining clean web layouts.',
  stack: ['C / C++', 'HTML5 Canvas', 'Python', 'React']
};

function App() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [currentView, setCurrentView] = useState(() => {
    const hash = window.location.hash.toLowerCase();
    if (NEMO_HASHES.has(hash)) {
      return 'nemo';
    }
    return 'home';
  });

  const currentViewRef = useRef(currentView);
  const returnScrollYRef = useRef(null);
  const returnHashRef = useRef('');
  useEffect(() => {
    currentViewRef.current = currentView;
  }, [currentView]);

  const saveHomeState = () => {
    const y = window.scrollY;
    const h = window.location.hash || '';
    returnScrollYRef.current = y;
    returnHashRef.current = h;
    try {
      sessionStorage.setItem('nemo_return_scroll_y', String(y));
      sessionStorage.setItem('nemo_return_hash', h);
    } catch {
      // ignore storage errors
    }
  };

  const readSavedHomeState = () => {
    let savedY = returnScrollYRef.current;
    let savedHash = returnHashRef.current;
    if (savedY === null) {
      try {
        const rawY = sessionStorage.getItem('nemo_return_scroll_y');
        if (rawY !== null) {
          const parsed = Number(rawY);
          if (Number.isFinite(parsed)) savedY = parsed;
        }
        savedHash = sessionStorage.getItem('nemo_return_hash') || '';
      } catch {
        // ignore storage errors
      }
    }
    return { savedY, savedHash };
  };

  const clearSavedHomeState = () => {
    returnScrollYRef.current = null;
    returnHashRef.current = '';
    try {
      sessionStorage.removeItem('nemo_return_scroll_y');
      sessionStorage.removeItem('nemo_return_hash');
    } catch {
      // ignore storage errors
    }
  };

  const applyHomeScroll = (savedY, targetId) => {
    // Force layout so the full home document height exists before scrolling
    void document.body.offsetHeight;
    if (savedY !== null) {
      window.scrollTo({ top: savedY, left: 0, behavior: 'instant' });
      return;
    }
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'instant' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };

  const [activeProject, setActiveProject] = useState(null);
  const [modalClosing, setModalClosing] = useState(false);
  const modalCloseTimerRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [clock, setClock] = useState(new Date());

  const [heroMode, setHeroMode] = useState('waves');
  const heroPulseRef = useRef(null);

  const [activeNoteId, setActiveNoteId] = useState('method');
  const [noteDir, setNoteDir] = useState('next');

  const selectNote = (nextId) => {
    if (nextId === activeNoteId) return;
    const prevIdx = notebookEntries.findIndex((n) => n.id === activeNoteId);
    const nextIdx = notebookEntries.findIndex((n) => n.id === nextId);
    setNoteDir(nextIdx >= prevIdx ? 'next' : 'prev');
    setActiveNoteId(nextId);
  };
  const [nemoPeekOpen, setNemoPeekOpen] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState('Python');
  const [emailCopied, setEmailCopied] = useState(false);

  const [cliInput, setCliInput] = useState('');
  const [cliHistory, setCliHistory] = useState([]);
  const [cmdHistory, setCmdHistory] = useState([]);
  const [cmdIdx, setCmdIdx] = useState(-1);
  const cliBodyRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0A0A0B' : '#F7F7F5');
    }
  }, [theme]);

  const toggleTheme = (e) => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    runCircularWipe(e, () => {
      document.documentElement.setAttribute('data-theme', nextTheme);
      flushSync(() => {
        setTheme(nextTheme);
      });
    }, 560);
  };

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    const handleHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      if (NEMO_HASHES.has(hash)) {
        if (currentViewRef.current !== 'nemo') {
          saveHomeState();
          runCircularWipe(null, () => {
            flushSync(() => {
              setCurrentView('nemo');
            });
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          }, 540);
        }
      } else if (HOME_HASHES.has(hash)) {
        if (currentViewRef.current !== 'home') {
          const { savedY } = readSavedHomeState();
          const targetId = hash.startsWith('#') && hash.length > 1 && hash !== '#/' ? hash.slice(1) : null;
          flushSync(() => {
            setCurrentView('home');
            if (savedY !== null) setScrolled(savedY > 20);
          });
          applyHomeScroll(savedY, targetId);
          if (savedY === null) setScrolled(window.scrollY > 20);
          clearSavedHomeState();
        }
      } else {
        window.location.replace(`${import.meta.env.BASE_URL}404.html${window.location.hash}`);
      }
    };
    const initialHash = window.location.hash.toLowerCase();
    if (!NEMO_HASHES.has(initialHash) && !HOME_HASHES.has(initialHash)) {
      window.location.replace(`${import.meta.env.BASE_URL}404.html${window.location.hash}`);
    }
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const timer = setInterval(() => setClock(new Date()), 60000);
    return () => {
      window.removeEventListener('scroll', onScroll);
      clearInterval(timer);
    };
  }, [currentView]);

  const openProjectModal = (project) => {
    if (modalCloseTimerRef.current) {
      clearTimeout(modalCloseTimerRef.current);
      modalCloseTimerRef.current = null;
    }
    setModalClosing(false);
    setActiveProject(project);
  };

  const closeProjectModal = () => {
    if (!activeProject || modalClosing) return;
    const reduceMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setActiveProject(null);
      return;
    }
    setModalClosing(true);
    modalCloseTimerRef.current = setTimeout(() => {
      setActiveProject(null);
      setModalClosing(false);
      modalCloseTimerRef.current = null;
    }, 190);
  };

  useEffect(() => {
    if (!activeProject) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeProjectModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProject, modalClosing]);

  useEffect(() => {
    return () => {
      if (modalCloseTimerRef.current) clearTimeout(modalCloseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = activeProject !== null || menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [activeProject, menuOpen]);

  useEffect(() => {
    if (cliBodyRef.current) {
      cliBodyRef.current.scrollTop = cliBodyRef.current.scrollHeight;
    }
  }, [cliHistory]);

  const closeMenu = () => setMenuOpen(false);

  const openNemo = (e) => {
    saveHomeState();
    runCircularWipe(e, () => {
      window.history.pushState(null, '', '#/project/nemo');
      flushSync(() => {
        setCurrentView('nemo');
      });
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, 600);
  };

  const goHome = (targetSection = 'work') => {
    const { savedY, savedHash } = readSavedHomeState();
    const nextUrl = savedY !== null
      ? (savedHash || window.location.pathname + window.location.search)
      : `#${targetSection}`;
    window.history.pushState(null, '', nextUrl);
    flushSync(() => {
      setCurrentView('home');
      if (savedY !== null) {
        setScrolled(savedY > 20);
      }
    });
    applyHomeScroll(savedY, targetSection);
    if (savedY === null) {
      setScrolled(window.scrollY > 20);
    }
    clearSavedHomeState();
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText('rajankit.ap@gmail.com');
      setEmailCopied(true);
      setTimeout(() => setEmailCopied(false), 2400);
    } catch {
      window.location.href = 'mailto:rajankit.ap@gmail.com';
    }
  };

  const handleHeroClick = (e) => {
    if (e.target.closest('a, button, .canvas-mode-switch')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    if (heroPulseRef.current) heroPulseRef.current(nx, ny);
  };

  const runCliCommand = (rawCmd) => {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;
    const cmd = trimmed.toLowerCase();
    const nextLines = [{ type: 'cmd', text: trimmed }];

    if (cmd === 'clear') {
      setCliHistory([]);
      setCliInput('');
      return;
    }

    if (cmd === 'help') {
      nextLines.push({ type: 'out', text: 'Commands: whoami | stack | projects | nemo | github | linkedin | contact | theme | clear' });
    } else if (cmd === 'whoami') {
      nextLines.push({ type: 'out', text: 'Ankit Raj — 2nd-year B.Tech CSE undergrad building systems, computer vision & web UI.' });
    } else if (cmd === 'stack' || cmd === 'skills') {
      nextLines.push({ type: 'out', text: 'C, C++, Python, JavaScript, React, HTML & CSS, Git & GitHub, AI & ML (YOLO26n / Attention U-Net)' });
    } else if (cmd === 'projects') {
      nextLines.push(
        { type: 'out', text: '01  NEMO — Underwater Sonar AI (SIH26057 · Team Davy.json)' },
        { type: 'out', text: '02  Ongoing Experiments & Systems Studies (C/C++, Canvas, Python, React)' }
      );
    } else if (cmd === 'nemo') {
      nextLines.push({ type: 'accent', text: 'Opening NEMO Interactive Sonar Lab (#/project/nemo)...' });
      setTimeout(() => openNemo(), 280);
    } else if (cmd === 'github') {
      window.open('https://github.com/xaktr', '_blank', 'noopener,noreferrer');
      nextLines.push({ type: 'accent', text: 'Opening github.com/xaktr' });
    } else if (cmd === 'linkedin') {
      window.open('https://www.linkedin.com/in/xaktr/', '_blank', 'noopener,noreferrer');
      nextLines.push({ type: 'accent', text: 'Opening linkedin.com/in/xaktr' });
    } else if (cmd === 'theme') {
      const next = theme === 'dark' ? 'light' : 'dark';
      toggleTheme();
      nextLines.push({ type: 'accent', text: `Theme set to ${next}.` });
    } else if (cmd === 'contact') {
      nextLines.push({ type: 'out', text: 'rajankit.ap@gmail.com  |  github.com/xaktr  |  linkedin.com/in/xaktr' });
    } else {
      nextLines.push({ type: 'accent', text: `Command not found: "${trimmed}". Run "help" for available commands.` });
    }

    setCliHistory((prev) => [...prev, ...nextLines]);
    setCmdHistory((prev) => [trimmed, ...prev.slice(0, 19)]);
    setCmdIdx(-1);
    setCliInput('');
  };

  const handleCliKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runCliCommand(cliInput);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length > 0) {
        const nextIdx = Math.min(cmdHistory.length - 1, cmdIdx + 1);
        setCmdIdx(nextIdx);
        setCliInput(cmdHistory[nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cmdIdx > 0) {
        const nextIdx = cmdIdx - 1;
        setCmdIdx(nextIdx);
        setCliInput(cmdHistory[nextIdx]);
      } else {
        setCmdIdx(-1);
        setCliInput('');
      }
    }
  };

  if (currentView === 'nemo') {
    return <NemoPage onBack={() => goHome('work')} theme={theme} toggleTheme={toggleTheme} />;
  }

  const activeNote = notebookEntries.find((n) => n.id === activeNoteId) || notebookEntries[0];

  return (
    <div className="site-shell">
      <header className={`topbar ${scrolled ? 'topbar-scrolled' : ''}`}>
        <a href="#home" className="wordmark" onClick={closeMenu} aria-label="Back to home">
          <img src={logoUrl} alt="AR" className="site-logo" />
          <span className="wordmark-text">Ankit Raj</span>
        </a>

        <nav className={`nav-links ${menuOpen ? 'nav-open' : ''}`}>
          <a href="#about" onClick={closeMenu}>About</a>
          <a href="#work" onClick={closeMenu}>Work</a>
          <a href="#skills" onClick={closeMenu}>Tech</a>
          <a href="#contact" onClick={closeMenu}>Contact</a>
          <a className="nav-cta" href="#contact" onClick={closeMenu}>
            Let's talk <ArrowUpRight size={13} />
          </a>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ThemeToggle theme={theme} onToggle={toggleTheme} className="menu-theme-toggle" />
          <button
            type="button"
            className="menu-toggle"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>

        <ScrollProgress />
      </header>

      <main>
        {/* HERO */}
        <section className="hero-section" id="home" onClick={handleHeroClick}>
          <HeroWorkbench theme={theme} mode={heroMode} externalPulseRef={heroPulseRef} />

          <div className="container hero-inner">
            <div className="hero-pill">
              <span className="pulse-indicator" />
              <span>B.Tech CSE · Year 02 · {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>

            <h1 className="hero-title">
              Ankit Raj<span>.</span>
            </h1>

            <p className="hero-lead">
              Second-year Computer Science undergraduate building at the intersection of
              systems, applied computer vision, and thoughtful web interfaces.
            </p>

            <div className="hero-actions">
              <button type="button" className="btn btn-accent" onClick={openNemo}>
                Explore NEMO <ArrowUpRight size={15} aria-hidden="true" />
              </button>
              <a className="btn btn-surface" href="#work">
                Selected Work <ArrowDownRight size={15} aria-hidden="true" />
              </a>
              <a className="btn btn-surface" href="#about">
                About &amp; Notes <ArrowDownRight size={15} aria-hidden="true" />
              </a>
            </div>

            <div className="hero-canvas-controls">
              <span className="canvas-ping-hint">Click anywhere on the hero to ping</span>
              <div className="canvas-mode-switch" role="group" aria-label="Background field mode">
                <span
                  className={`canvas-mode-thumb ${heroMode === 'dots' ? 'is-dots' : ''}`}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  aria-pressed={heroMode === 'waves'}
                  className={`canvas-mode-btn ${heroMode === 'waves' ? 'active' : ''}`}
                  onClick={() => setHeroMode('waves')}
                >
                  Waves
                </button>
                <button
                  type="button"
                  aria-pressed={heroMode === 'dots'}
                  className={`canvas-mode-btn ${heroMode === 'dots' ? 'active' : ''}`}
                  onClick={() => setHeroMode('dots')}
                >
                  Lattice
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 01 / ABOUT */}
        <section className="container section-block" id="about">
          <div className="about-grid">
            <div>
              <span className="section-label">01 / About</span>
              <h2 className="section-title">Learning by making things that work.</h2>
              <p className="about-copy">
                I'm naturally quiet, though my curiosity rarely sits still. I like following a
                question until it becomes a real prototype—whether that means{' '}
                <strong>parsing raw side-scan sonar logs in Python</strong>, implementing
                data structures in C++, or designing interfaces that respond cleanly to the user.
              </p>

              <div className="facts-list">
                <div className="fact-row">
                  <span>Degree</span>
                  <strong>B.Tech Computer Science (2nd Year)</strong>
                </div>
                <div className="fact-row">
                  <span>Currently building</span>
                  <strong>NEMO · Underwater Sonar AI (SIH 2026)</strong>
                </div>
                <div className="fact-row">
                  <span>Approach</span>
                  <strong>Observe first, test assumptions, refine</strong>
                </div>
                <div className="fact-row">
                  <span>Off-screen</span>
                  <strong>Music, Games</strong>
                </div>
              </div>
            </div>

            <div className="notes-card" aria-label="Interactive field notes">
              <div className="notes-tabs" role="tablist">
                {notebookEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    aria-selected={activeNoteId === entry.id}
                    className={`notes-tab ${activeNoteId === entry.id ? 'active' : ''}`}
                    onClick={() => selectNote(entry.id)}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
              <div className="notes-viewport">
                <div
                  key={activeNote.id}
                  className={`notes-panel is-${noteDir}`}
                  role="tabpanel"
                >
                  <h3>{activeNote.title}</h3>
                  <p>{activeNote.body}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 02 / WORK */}
        <section className="work-section section-block" id="work">
          <div className="container">
            <div className="work-head">
              <div>
                <span className="section-label">02 / Selected Work</span>
                <h2 className="section-title">Featured project &amp; active studies.</h2>
              </div>
              <p>
                Open the interactive NEMO Sonar Lab to test the live acoustic stream, or inspect
                the pipeline breakdown below.
              </p>
            </div>

            <article className="nemo-showcase">
              <div className="nemo-showcase-grid">
                <div className="nemo-showcase-info">
                  <div>
                    <div className="project-meta-row">
                      <span>01 · COMPUTER VISION · UNDERWATER SYSTEMS</span>
                      <span className="status-badge">SIH26057 · TEAM DAVY.JSON</span>
                    </div>
                    <h3>NEMO — Nautical Environment Mapping &amp; Object Detection</h3>
                    <p>
                      An edge-AI vision pipeline built for Autonomous Underwater Vehicles to turn
                      noisy side-scan sonar (.XTF) waterfalls into real-time marine debris
                      detections and georeferenced anomaly maps.
                    </p>
                    <div className="chip-row">
                      <span className="chip">Python</span>
                      <span className="chip">YOLO26n INT8</span>
                      <span className="chip">Attention U-Net</span>
                      <span className="chip">CycleGAN</span>
                      <span className="chip">Jetson Orin Nano</span>
                    </div>
                  </div>

                  <div className="showcase-actions">
                    <button type="button" className="btn btn-accent" onClick={openNemo}>
                      Open Sonar Lab <ArrowUpRight size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-surface"
                      aria-expanded={nemoPeekOpen}
                      aria-controls="nemo-arch-drawer"
                      onClick={() => setNemoPeekOpen((v) => !v)}
                    >
                      {nemoPeekOpen ? 'Hide Architecture' : 'Show Architecture'}
                      <ChevronDown
                        size={15}
                        aria-hidden="true"
                        className={`arch-chevron ${nemoPeekOpen ? 'is-open' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                <a
                  href="#/project/nemo"
                  className="nemo-preview-pane"
                  onClick={(e) => {
                    e.preventDefault();
                    openNemo(e);
                  }}
                  aria-label="Open interactive NEMO sonar lab"
                >
                  <div className="preview-pane-top">
                    <span className="preview-pane-live">● LIVE ACOUSTIC PREVIEW</span>
                    <span>455 kHz · INT8</span>
                  </div>
                  <div className="preview-stage">
                    <SonarWaterfall viewMode="detection" simActive={true} speed={1} gain={1} showShadows={true} heightPx={235} />
                    <span className="preview-overlay-icon" aria-hidden="true">
                      <ArrowUpRight size={18} />
                    </span>
                  </div>
                  <div className="preview-pane-caption">
                    <span>Interactive controls &amp; shadow calculator</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </div>
                </a>
              </div>

              <div
                className={`arch-collapse ${nemoPeekOpen ? 'is-open' : ''}`}
                id="nemo-arch-drawer"
                aria-hidden={!nemoPeekOpen}
              >
                <div className="arch-collapse-inner">
                  <div className="arch-drawer">
                    <div className="arch-col">
                      <span>STAGE 01–02</span>
                      <strong>.XTF Ingest &amp; Lee/CLAHE</strong>
                      <p>Parses binary sonar pings via pyxtf and suppresses multiplicative speckle while keeping shadow edges crisp.</p>
                    </div>
                    <div className="arch-col">
                      <span>STAGE 03</span>
                      <strong>Cascaded INT8 Inference</strong>
                      <p>NMS-free YOLO26n proposes targets; Attention U-Net extracts masks under 15W on NVIDIA Jetson.</p>
                    </div>
                    <div className="arch-col">
                      <span>STAGE 04–06</span>
                      <strong>Shadow Physics &amp; Telemetry</strong>
                      <p>Computes height from shadow geometry to reject flat clutter and streams alerts via FastAPI.</p>
                    </div>
                  </div>
                </div>
              </div>
            </article>

            <article className="sketch-card">
              <div className="sketch-trigger-left">
                <span className="sketch-index">02</span>
                <div>
                  <strong>Ongoing Experiments &amp; Systems Studies</strong>
                  <span className="sketch-subtitle">C / C++ data structures, HTML5 canvas physics, and small tooling experiments</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-surface"
                onClick={() => openProjectModal(sketchbookProject)}
              >
                View notes <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </article>
          </div>
        </section>

        {/* 03 / TECH & TERMINAL */}
        <section className="container section-block" id="skills">
          <div style={{ marginBottom: '42px' }}>
            <span className="section-label">03 / Tech</span>
            <h2 className="section-title">What I work with, and a live shell.</h2>
          </div>

          <div className="toolkit-grid">
            <div>
              {skillGroups.map((group) => (
                <div className="skill-category" key={group.group}>
                  <div className="skill-category-label">{group.group}</div>
                  <div className="skill-pill-row">
                    {group.items.map((skill) => (
                      <button
                        type="button"
                        key={skill}
                        className={`skill-btn ${selectedSkill === skill ? 'active' : ''}`}
                        onClick={() => setSelectedSkill(skill)}
                      >
                        {skill}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="skill-note-line" aria-live="polite">
                <strong>HOW I USE {selectedSkill.toUpperCase()}</strong>
                {skillDetails[selectedSkill]}
              </div>
            </div>

            <div className="terminal-shell" aria-label="Interactive portfolio terminal">
              <div className="terminal-bar">
                <div className="terminal-dots">
                  <span />
                  <span />
                  <span />
                </div>
                <span>ankit@portfolio:~</span>
                <Terminal size={13} />
              </div>

              <div className="terminal-chips">

                {
                  ['help', 'whoami', 'stack', 'projects', 'nemo', 'contact', 'theme', 'clear'].map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      className="t-chip"
                      onClick={() => runCliCommand(cmd)}
                    >
                      {cmd}
                    </button>
                  ))
                }
              </div>

              <div className="terminal-output-area" ref={cliBodyRef}>
                {cliHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className={`t-line ${item.type === 'cmd' ? '' : item.type === 'accent' ? 't-accent' : 't-out'
                      }`}
                  >
                    {item.type === 'cmd' && <span className="t-prompt">❯</span>}
                    {item.text}
                  </div>
                ))}
              </div>

              <div className="terminal-input-bar">
                <span className="t-prompt">❯</span>
                <input
                  type="text"
                  className="terminal-input"
                  value={cliInput}
                  onChange={(e) => setCliInput(e.target.value)}
                  onKeyDown={handleCliKeyDown}
                  placeholder='Type a command (try "help" or "nemo")...'
                  aria-label="Terminal command input"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 04 / CONTACT */}
        <section className="contact-section" id="contact">
          <div className="container">
            <div className="contact-grid">
              <div>
                <span className="section-label">04 / Contact</span>
                <h2 className="contact-heading">
                  Let's build<br />
                  <span>something real.</span>
                </h2>
              </div>

              <div className="contact-right">
                <p>
                  Always happy to connect with people working on interesting engineering problems,
                  research, or thoughtful software.
                </p>

                <button
                  type="button"
                  className="email-pill-btn"
                  onClick={copyEmail}
                  aria-label={emailCopied ? 'Email address copied' : 'Copy email address rajankit.ap@gmail.com'}
                >
                  <span>rajankit.ap@gmail.com</span>
                  <span className="copy-badge" aria-live="polite">
                    {emailCopied ? (
                      <>Copied <Check size={13} aria-hidden="true" /></>
                    ) : (
                      <>Copy <Copy size={13} aria-hidden="true" /></>
                    )}
                  </span>
                </button>

                <div className="social-row">
                  <a className="social-pill" href="https://github.com/xaktr" target="_blank" rel="noreferrer">
                    <Github size={15} /> GitHub <ExternalLink size={11} />
                  </a>
                  <a className="social-pill" href="https://www.linkedin.com/in/xaktr/" target="_blank" rel="noreferrer">
                    <Linkedin size={15} /> LinkedIn <ExternalLink size={11} />
                  </a>
                  <a className="social-pill" href="mailto:rajankit.ap@gmail.com">
                    <Mail size={15} /> Email <ExternalLink size={11} />
                  </a>
                </div>
              </div>
            </div>

            <footer className="site-footer">
              <div className="footer-brand">
                <img src={signatureUrl} alt="Ankit Raj" className="footer-signature" />
                <span className="footer-year">· 2027</span>
              </div>
              <a href="#home" className="back-top">
                Back to top <ArrowUpRight size={13} />
              </a>
            </footer>
          </div>
        </section>
      </main>

      {activeProject && (
        <div
          className={`modal-backdrop ${modalClosing ? 'is-closing' : ''}`}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeProjectModal();
          }}
        >
          <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-top">
              <span>NOTEBOOK · {activeProject.number}</span>
              <button
                type="button"
                className="modal-close"
                onClick={closeProjectModal}
                aria-label="Close project details"
              >
                <X size={16} />
              </button>
            </div>
            <span className="section-label">{activeProject.type}</span>
            <h2 id="modal-title">{activeProject.title}</h2>
            <p className="modal-description">{activeProject.details}</p>
            <div className="chip-row" style={{ marginBottom: '24px' }}>
              {activeProject.stack.map((tag) => (
                <span className="chip" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
            <button type="button" className="btn btn-accent" onClick={closeProjectModal}>
              Done <ArrowRight size={14} />
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
