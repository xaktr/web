import React, { useCallback, useState } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Waves, Cpu, Compass,
  ShieldCheck, CheckCircle2, AlertCircle, Play, Pause,
  Zap
} from 'lucide-react';
import './nemo.css';
import SonarWaterfall, { SONAR_TARGETS } from './SonarWaterfall';
import ThemeToggle from './ThemeToggle';
import ScrollProgress from './ScrollProgress';

const PIPELINE_STAGES = [
  {
    num: '01',
    short: 'Ingestion',
    title: 'Data Ingestion & .XTF Parsing',
    description:
      'Reads raw eXtended Triton Format (.XTF) sonar recordings and extracts ping-header inertial telemetry (AUV altitude, heading, heave, pitch, and roll) via pyxtf in memory-safe chunks.',
    input: 'Raw .XTF binary stream (500MB+)',
    output: 'Aligned ping matrices + attitude telemetry',
    stack: 'pyxtf · Async Chunking'
  },
  {
    num: '02',
    short: 'Denoising',
    title: 'Acoustic Pre-Processing & CLAHE',
    description:
      'Suppresses multiplicative coherent acoustic speckle using Lee and Frost spatial filters while preserving crisp shadow edges, then applies Contrast Limited Adaptive Histogram Equalization across slant-range channels.',
    input: 'Raw port/starboard backscatter arrays',
    output: 'Despeckled, contrast-normalized swath',
    stack: 'Lee / Frost Filters · CLAHE'
  },
  {
    num: '03',
    short: 'Edge AI',
    title: 'Cascaded Inference (YOLO26n + U-Net)',
    description:
      'Runs an NMS-free YOLO26n INT8 detector over the swath to propose candidate regions, then dispatches cropped patches to Attention U-Net INT8 for pixel-level highlight and shadow segmentation.',
    input: 'Normalized sonar waterfall windows',
    output: 'Bounding proposals + segmented masks (<15 ms)',
    stack: 'YOLO26n INT8 · Attention U-Net · TensorRT'
  },
  {
    num: '04',
    short: 'Physics',
    title: 'Slant-Range & Shadow Physics',
    description:
      'Projects slant-range measurements onto true seafloor ground range, checks highlight-to-shadow geometry against sonar altitude to reject flat rock clutter, and georeferences targets via pyproj.',
    input: 'Pixel masks + AUV altitude & attitude',
    output: 'WGS84 coordinates + estimated height',
    stack: 'Slant-Range Math · pyproj (WGS84)'
  },
  {
    num: '05',
    short: 'Reporting',
    title: 'Structured Anomaly Packaging',
    description:
      'Serializes verified debris detections, bounding polygons, estimated object volume, and confidence scores into lightweight GeoJSON and CSV survey logs ready for GIS workflows.',
    input: 'Verified georeferenced detections',
    output: 'GeoJSON / CSV anomaly manifests',
    stack: 'pandas · NumPy · GeoJSON'
  },
  {
    num: '06',
    short: 'Telemetry',
    title: 'FastAPI Stream & Map Dashboard',
    description:
      'Streams live detections and waterfall frames over WebSockets from FastAPI to a React + Leaflet operational console once the AUV surfaces or docks.',
    input: 'WebSocket telemetry & GeoJSON logs',
    output: 'Interactive map markers & review queue',
    stack: 'FastAPI · WebSockets · React · Leaflet'
  }
];

const IMPACT_GROUPS = [
  {
    id: 'conservation',
    label: 'Marine Conservation',
    icon: Waves,
    title: 'Marine Conservation & Reef Protection',
    points: [
      'Cuts ghost fishing net survey review from days of manual scrolling to automated hours.',
      'Helps locate derelict gear before it continues entangling marine life.',
      'Reduces long-term microplastic shedding from degrading synthetic ropes on benthic habitats.'
    ]
  },
  {
    id: 'ports',
    label: 'Coast Guards & Ports',
    icon: ShieldCheck,
    title: 'Coast Guards, Harbors & Salvage',
    points: [
      'Rapid mapping of submerged hazards, debris fields, and unexploded ordnance (UXO).',
      'Assists navigation channel clearance in busy harbor approaches.',
      'Supplies pre-verified coordinates so dive teams spend less time searching zero-visibility water.'
    ]
  },
  {
    id: 'offshore',
    label: 'Offshore Infrastructure',
    icon: Zap,
    title: 'Subsea Cables & Offshore Energy',
    points: [
      'Repeatable acoustic inspection along subsea power and telecom corridors.',
      'Replaces frame-by-frame manual ROV video review with structured anomaly logs.',
      'Flags anchor-drag scars and nearby obstructions early.'
    ]
  },
  {
    id: 'auv',
    label: 'AUV Builders',
    icon: Compass,
    title: 'AUV Manufacturers & Research Labs',
    points: [
      'Hardware-agnostic edge vision stack packaged via ONNX Runtime and TensorRT.',
      'Brings autonomous target recognition (ATR) to commercial side-scan payloads under 15W.',
      'Low barrier to adoption for university oceanography teams and NGOs.'
    ]
  }
];

export default function NemoPage({ onBack, theme, toggleTheme }) {
  const logoUrl = `${import.meta.env.BASE_URL}logo.svg`;
  const [simActive, setSimActive] = useState(true);
  const [pingCount, setPingCount] = useState(1482);
  const [currentRange, setCurrentRange] = useState(18.4);
  const [viewMode, setViewMode] = useState('detection');
  const [speed, setSpeed] = useState(1);
  const [gain, setGain] = useState(1.0);
  const [showShadows, setShowShadows] = useState(true);
  const [selectedTargetId, setSelectedTargetId] = useState('ghost-net');

  // Interactive Pipeline & Physics Sandbox
  const [stageIdx, setStageIdx] = useState(0);
  const [stageDir, setStageDir] = useState('next');

  const goToStage = (nextIdx) => {
    const clamped = Math.max(0, Math.min(PIPELINE_STAGES.length - 1, nextIdx));
    if (clamped === stageIdx) return;
    setStageDir(clamped > stageIdx ? 'next' : 'prev');
    setStageIdx(clamped);
  };
  const [auvAltitude, setAuvAltitude] = useState(6.8);
  const [slantRange, setSlantRange] = useState(18.4);
  const [shadowLength, setShadowLength] = useState(3.8);
  const [activeImpactId, setActiveImpactId] = useState('conservation');

  const handlePingUpdate = useCallback((p, r) => {
    setPingCount(p);
    setCurrentRange(r);
  }, []);

  const selectedTarget = SONAR_TARGETS.find((t) => t.id === selectedTargetId) || SONAR_TARGETS[0];
  const currentStage = PIPELINE_STAGES[stageIdx];
  const activeImpact = IMPACT_GROUPS.find((g) => g.id === activeImpactId) || IMPACT_GROUPS[0];

  // Physics calculations for Stage 04 interactive widget
  const safeSlant = Math.max(auvAltitude + 0.5, slantRange);
  const groundRange = Math.sqrt(Math.max(0, safeSlant * safeSlant - auvAltitude * auvAltitude));
  const estHeight = (shadowLength * auvAltitude) / (safeSlant + shadowLength * 0.35);
  const passesShadowCheck = estHeight >= 0.35;

  return (
    <div className="nemo-page site-shell">
      {/* Topbar */}
      <header className="nemo-topbar">
        <a
          href="#home"
          className="wordmark"
          onClick={(e) => {
            e.preventDefault();
            onBack(e);
          }}
          aria-label="Back to portfolio"
        >
          <img src={logoUrl} alt="AR" className="site-logo" />
          <span className="wordmark-text">NEMO Dossier</span>
        </a>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {toggleTheme && <ThemeToggle theme={theme} onToggle={toggleTheme} />}
          <button type="button" className="nemo-back-btn" onClick={onBack}>
            <ArrowLeft size={14} />
            <span>PORTFOLIO</span>
          </button>
        </div>
        <ScrollProgress />
      </header>

      <main className="container">
        {/* Hero */}
        <section className="nemo-hero">
          <div className="nemo-kicker-row">
            <div className="sih-badge">
              <span>SMART INDIA HACKATHON 2026</span>
              <span>·</span>
              <span>PS: <b>SIH26057</b></span>
              <span>·</span>
              <span>TEAM: <b>Davy.json</b></span>
            </div>

            <div className="nemo-badge">
              <span className="pulse-indicator" />
              <span>DISASTER MANAGEMENT</span>
            </div>
          </div>

          <h1 className="nemo-title">
            NEMO: <span>Nautical Environment Mapping</span> &amp; Object Detection.
          </h1>

          <span className="nemo-acronym">
            SIDE-SCAN SONAR EDGE-AI VISION SYSTEM FOR AUTONOMOUS UNDERWATER VEHICLES
          </span>

          <p className="nemo-subtitle">
            An end-to-end acoustic perception pipeline built to process raw .XTF sonar streams
            onboard AUVs—replacing slow manual waterfall review with real-time, shadow-aware
            marine debris localization and georeferenced mapping.
          </p>

          <div className="kpi-strip">
            <div className="kpi-card">
              <span className="kpi-num">~10x</span>
              <span className="kpi-label">SURVEY SPEEDUP</span>
              <span className="kpi-sub">Moves from ~5 km/hr manual review toward 50+ km/hr automated screening</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-num">50+ FPS</span>
              <span className="kpi-label">INFERENCE RATE</span>
              <span className="kpi-sub">Continuous acoustic stream processing on NVIDIA Jetson</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-num">&lt;10 MB</span>
              <span className="kpi-label">MODEL FOOTPRINT</span>
              <span className="kpi-sub">INT8 quantized weights sized for embedded 15W AUV envelopes</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-num">60–70%</span>
              <span className="kpi-label">COST REDUCTION</span>
              <span className="kpi-sub">Cuts vessel-days and manual post-mission acoustic analyst hours</span>
            </div>
          </div>

          <div className="nemo-specs-grid">
            <div className="nemo-spec-item">
              <span className="nemo-spec-label">EDGE HARDWARE</span>
              <span className="nemo-spec-value">NVIDIA Jetson Orin Nano (15W)</span>
            </div>
            <div className="nemo-spec-item">
              <span className="nemo-spec-label">CORE MODELS</span>
              <div className="nemo-spec-tags">
                <span className="nemo-tag">YOLO26n INT8</span>
                <span className="nemo-tag">Attention U-Net</span>
                <span className="nemo-tag">CycleGAN</span>
              </div>
            </div>
            <div className="nemo-spec-item">
              <span className="nemo-spec-label">INPUT FORMAT</span>
              <span className="nemo-spec-value">.XTF (eXtended Triton Format)</span>
            </div>
            <div className="nemo-spec-item">
              <span className="nemo-spec-label">RUNTIME</span>
              <span className="nemo-spec-value">TensorRT &amp; ONNX Runtime</span>
            </div>
          </div>
        </section>

        {/* Interactive Sonar Simulator */}
        <section className="nemo-sonar-box" aria-label="Interactive Acoustic Sonar Simulator">
          <div className="sonar-box-head">
            <div className="sonar-box-head-left">
              <div className="sonar-radar-dot" />
              <span>INTERACTIVE SSS WATERFALL LAB (SIMULATED .XTF STREAM)</span>
            </div>

            <div className="sonar-view-modes">
              <button
                type="button"
                className={`sonar-mode-btn ${viewMode === 'raw' ? 'active' : ''}`}
                onClick={() => setViewMode('raw')}
              >
                RAW .XTF
              </button>
              <button
                type="button"
                className={`sonar-mode-btn ${viewMode === 'clahe' ? 'active' : ''}`}
                onClick={() => setViewMode('clahe')}
              >
                LEE + CLAHE
              </button>
              <button
                type="button"
                className={`sonar-mode-btn ${viewMode === 'detection' ? 'active' : ''}`}
                onClick={() => setViewMode('detection')}
              >
                CASCADED AI
              </button>
            </div>
          </div>

          <div className="sonar-controls-bar">
            <div className="sonar-control-group">
              <button
                type="button"
                className="sonar-mode-btn"
                onClick={() => setSimActive((v) => !v)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                {simActive ? <Pause size={11} /> : <Play size={11} />}
                {simActive ? 'PAUSE' : 'RESUME'}
              </button>

              <button
                type="button"
                className={`sonar-mode-btn ${speed === 2 ? 'active' : ''}`}
                onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
              >
                SPEED: {speed}X
              </button>

              <button
                type="button"
                className={`sonar-mode-btn ${showShadows ? 'active' : ''}`}
                onClick={() => setShowShadows((s) => !s)}
              >
                SHADOW HUD: {showShadows ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="sonar-control-group">
              <label htmlFor="sonar-gain">GAIN {gain.toFixed(2)}x</label>
              <input
                id="sonar-gain"
                type="range"
                min="0.7"
                max="1.4"
                step="0.05"
                value={gain}
                onChange={(e) => setGain(parseFloat(e.target.value))}
                className="sonar-range-input"
              />
            </div>
          </div>

          <div className="sonar-box-body">
            <SonarWaterfall
              viewMode={viewMode}
              simActive={simActive}
              speed={speed}
              gain={gain}
              showShadows={showShadows}
              selectedTargetId={selectedTargetId}
              onSelectTarget={setSelectedTargetId}
              onPingUpdate={handlePingUpdate}
            />

            <div className="sonar-inspector-strip">
              <div>
                <div className="sonar-inspector-title">
                  INSPECTING: {selectedTarget.label} · {selectedTarget.verdict} ({selectedTarget.confidence})
                </div>
                <div className="sonar-inspector-note">
                  {selectedTarget.note} · {selectedTarget.channel} · {selectedTarget.geo}
                </div>
              </div>

              <div className="sonar-target-pills">
                {SONAR_TARGETS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`sonar-target-pill ${selectedTargetId === t.id ? 'active' : ''}`}
                    onClick={() => setSelectedTargetId(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sonar-telemetry-row">
              <div className="telemetry-item">
                <span>PING COUNTER</span>
                <strong>#{pingCount}</strong>
              </div>
              <div className="telemetry-item">
                <span>FREQUENCY</span>
                <strong>455 kHz (High-Res SSS)</strong>
              </div>
              <div className="telemetry-item">
                <span>ACTIVE RANGE</span>
                <strong>{currentRange} m</strong>
              </div>
              <div className="telemetry-item">
                <span>ALTITUDE</span>
                <strong>6.8 m off seafloor</strong>
              </div>
              <div className="telemetry-item">
                <span>LATENCY</span>
                <strong>14.2 ms (TensorRT INT8)</strong>
              </div>
              <div className="telemetry-item">
                <span>POWER BUDGET</span>
                <strong>11.4 W / 15 W</strong>
              </div>
            </div>
          </div>
        </section>

        {/* 01 / Innovations */}
        <section className="nemo-section">
          <div className="nemo-section-head">
            <span className="nemo-section-num">01 / CORE DESIGN DECISIONS</span>
            <h2 className="nemo-section-title">What Makes the Pipeline Work Underwater</h2>
          </div>

          <div className="innovations-ledger">
            <div className="innovation-cell">
              <span className="innovation-badge">CASCADED INFERENCE</span>
              <h3>Detect → Segment Architecture</h3>
              <p>
                Running dense segmentation across full-width sonar swaths wastes compute on empty sand.
                NEMO uses NMS-free <strong>YOLO26n INT8</strong> to propose bounding regions and dispatches
                only cropped candidates to <strong>Attention U-Net INT8</strong>.
              </p>
            </div>

            <div className="innovation-cell">
              <span className="innovation-badge">ACOUSTIC PHYSICS</span>
              <h3>Shadow-as-a-Feature</h3>
              <p>
                Acoustic backscatter highlights vary wildly with material and grazing angle, while the
                shadow behind an object preserves clean geometry. NEMO uses shadow length and altitude to
                estimate height and reject flat clutter.
              </p>
            </div>

            <div className="innovation-cell">
              <span className="innovation-badge">SYNTHETIC DATA</span>
              <h3>CycleGAN Acoustic Translation</h3>
              <p>
                Annotated ghost-net sonar datasets are scarce. CycleGAN translates optical debris masks
                into realistic side-scan sonar textures complete with speckle noise and range attenuation.
              </p>
            </div>

            <div className="innovation-cell">
              <span className="innovation-badge">OFFLINE EDGE</span>
              <h3>INT8 Quantized &lt;10 MB Footprint</h3>
              <p>
                Compiled with TensorRT and ONNX Runtime for <strong>Jetson Orin Nano</strong> so the
                entire stack runs offline inside an AUV's 7W–15W power envelope with zero cloud tether.
              </p>
            </div>
          </div>
        </section>

        {/* 02 / Interactive 6-Stage Pipeline + Shadow Physics Calculator */}
        <section className="nemo-section">
          <div className="nemo-section-head">
            <span className="nemo-section-num">02 / INTERACTIVE SYSTEM ARCHITECTURE</span>
            <h2 className="nemo-section-title">Step Through the 6-Stage Pipeline</h2>
          </div>

          <div className="pipeline-explorer">
            <div className="pipeline-tabs" role="tablist">
              <span
                className="pipeline-tab-indicator"
                style={{ transform: `translate3d(${stageIdx * 100}%, 0, 0)` }}
                aria-hidden="true"
              />
              {PIPELINE_STAGES.map((st, idx) => (
                <button
                  key={st.num}
                  type="button"
                  role="tab"
                  aria-selected={stageIdx === idx}
                  className={`pipeline-tab ${stageIdx === idx ? 'active' : ''}`}
                  onClick={() => goToStage(idx)}
                >
                  <span>STAGE {st.num}</span>
                  <strong>{st.short}</strong>
                </button>
              ))}
            </div>

            <div className="pipeline-stage-viewport">
              <div
                key={stageIdx}
                className={`pipeline-stage-body is-${stageDir}`}
                role="tabpanel"
              >
                <div>
                  <div className="pipeline-stage-kicker">STAGE {currentStage.num} / ARCHITECTURE</div>
                  <h3>{currentStage.title}</h3>
                  <p>{currentStage.description}</p>
                  <span className="nemo-tag">{currentStage.stack}</span>
                </div>

                <div className="pipeline-io-box">
                  <div className="pipeline-io-row">
                    <span>STAGE INPUT</span>
                    <strong>{currentStage.input}</strong>
                  </div>
                  <div className="pipeline-io-row">
                    <span>STAGE OUTPUT</span>
                    <strong>{currentStage.output}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="pipeline-nav-footer">
              <span
                className="pipeline-footer-progress"
                style={{ transform: `scaleX(${(stageIdx + 1) / PIPELINE_STAGES.length})` }}
                aria-hidden="true"
              />
              <button
                type="button"
                className="btn btn-surface"
                disabled={stageIdx === 0}
                onClick={() => goToStage(stageIdx - 1)}
                style={{ opacity: stageIdx === 0 ? 0.45 : 1 }}
              >
                <ArrowLeft size={14} /> Previous Stage
              </button>
              <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>
                {stageIdx + 1} / {PIPELINE_STAGES.length}
              </span>
              <button
                type="button"
                className="btn btn-accent"
                disabled={stageIdx === PIPELINE_STAGES.length - 1}
                onClick={() => goToStage(stageIdx + 1)}
                style={{ opacity: stageIdx === PIPELINE_STAGES.length - 1 ? 0.45 : 1 }}
              >
                Next Stage <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Interactive Stage 04 Slant-Range & Shadow Physics Calculator */}
          <div className="physics-sandbox" aria-label="Interactive shadow height physics estimator">
            <div className="physics-slider-group">
              <div>
                <span className="nemo-section-num" style={{ marginBottom: '4px' }}>
                  TRY STAGE 04 PHYSICS · SHADOW HEIGHT ESTIMATOR
                </span>
                <p style={{ margin: '0 0 10px', fontSize: '13.5px', color: 'var(--ink-2)' }}>
                  Adjust sonar geometry parameters to see how NEMO converts acoustic shadow length into target height and filters flat seafloor clutter.
                </p>
              </div>

              <div className="physics-slider-row">
                <label htmlFor="alt-slider">
                  <span>AUV Altitude (A)</span>
                  <b>{auvAltitude.toFixed(1)} m</b>
                </label>
                <input
                  id="alt-slider"
                  type="range"
                  min="2.0"
                  max="14.0"
                  step="0.2"
                  value={auvAltitude}
                  onChange={(e) => setAuvAltitude(parseFloat(e.target.value))}
                />
              </div>

              <div className="physics-slider-row">
                <label htmlFor="range-slider">
                  <span>Slant Range (Rs)</span>
                  <b>{safeSlant.toFixed(1)} m</b>
                </label>
                <input
                  id="range-slider"
                  type="range"
                  min="5.0"
                  max="35.0"
                  step="0.2"
                  value={slantRange}
                  onChange={(e) => setSlantRange(parseFloat(e.target.value))}
                />
              </div>

              <div className="physics-slider-row">
                <label htmlFor="shadow-slider">
                  <span>Acoustic Shadow Length (Ls)</span>
                  <b>{shadowLength.toFixed(1)} m</b>
                </label>
                <input
                  id="shadow-slider"
                  type="range"
                  min="0.2"
                  max="8.0"
                  step="0.1"
                  value={shadowLength}
                  onChange={(e) => setShadowLength(parseFloat(e.target.value))}
                />
              </div>
            </div>

            <div className="physics-readout-panel">
              <div className="physics-readout-grid">
                <div className="physics-metric">
                  <span>ESTIMATED HEIGHT (H)</span>
                  <strong>{estHeight.toFixed(2)} m</strong>
                </div>
                <div className="physics-metric">
                  <span>GROUND RANGE (Rg)</span>
                  <strong>{groundRange.toFixed(2)} m</strong>
                </div>
              </div>
              <div className={`physics-verdict ${passesShadowCheck ? '' : 'rejected'}`}>
                {passesShadowCheck
                  ? 'PASSES SHADOW VERIFICATION — Object has vertical relief above seafloor; forwarded to GeoJSON log.'
                  : 'REJECTED AS FLAT CLUTTER — Negligible shadow height; likely sand ripple or flat rock patch.'}
              </div>
            </div>
          </div>
        </section>

        {/* 03 / Feasibility */}
        <section className="nemo-section">
          <div className="nemo-section-head">
            <span className="nemo-section-num">03 / FEASIBILITY &amp; DEPLOYMENT</span>
            <h2 className="nemo-section-title">Hardware &amp; Operational Constraints</h2>
          </div>

          <div className="feasibility-grid">
            <div className="feasibility-card">
              <h3><Zap size={17} /> Technical Viability</h3>
              <ul className="feasibility-list">
                <li><CheckCircle2 size={14} /> <strong>Two-Stage Cascade:</strong> Fast proposal filtering prevents dropped pings during survey runs.</li>
                <li><CheckCircle2 size={14} /> <strong>Edge-Preserving Denoising:</strong> Lee/Frost filters keep crisp shadow edges intact.</li>
                <li><CheckCircle2 size={14} /> <strong>NMS-Free YOLO26n:</strong> Removes post-processing suppression latency bottlenecks.</li>
              </ul>
            </div>

            <div className="feasibility-card">
              <h3><Cpu size={17} /> Embedded Compute</h3>
              <ul className="feasibility-list">
                <li><CheckCircle2 size={14} /> <strong>7W–15W Budget:</strong> Matches battery limits of compact autonomous vehicles.</li>
                <li><CheckCircle2 size={14} /> <strong>40 TOPS INT8:</strong> Jetson Orin Nano sustains 50+ FPS waterfall throughput.</li>
                <li><CheckCircle2 size={14} /> <strong>100% Offline:</strong> Operates untethered underwater without cloud connectivity.</li>
              </ul>
            </div>

            <div className="feasibility-card">
              <h3><Compass size={17} /> Operational Scale</h3>
              <ul className="feasibility-list">
                <li><CheckCircle2 size={14} /> <strong>Onboard Logging:</strong> Flags anomalies during the dive rather than hours later on deck.</li>
                <li><CheckCircle2 size={14} /> <strong>Unified Schema:</strong> GeoJSON outputs merge cleanly across multi-AUV sweeps.</li>
                <li><CheckCircle2 size={14} /> <strong>Docking Sync:</strong> Offloads compact reports automatically upon recovery.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* 04 / Risks & Mitigations */}
        <section className="nemo-section">
          <div className="nemo-section-head">
            <span className="nemo-section-num">04 / RISKS &amp; MITIGATIONS</span>
            <h2 className="nemo-section-title">Handling Real-World Acoustic Noise</h2>
          </div>

          <div className="mitigation-table">
            <div className="mitigation-row">
              <div className="mitigation-risk"><AlertCircle size={15} /> Scarce Sonar Data</div>
              <div className="mitigation-desc">Annotated side-scan sonar datasets for ghost nets and benthic debris are rare.</div>
              <div className="mitigation-solution"><strong>CycleGAN Synthesis:</strong> Translates optical masks into realistic sonar training textures.</div>
            </div>
            <div className="mitigation-row">
              <div className="mitigation-risk"><AlertCircle size={15} /> Seafloor Clutter</div>
              <div className="mitigation-desc">Rock piles and sand ripples mimic debris backscatter highlights.</div>
              <div className="mitigation-solution"><strong>Shadow Ratio Check:</strong> Verifies physical object relief using sonar altitude geometry.</div>
            </div>
            <div className="mitigation-row">
              <div className="mitigation-risk"><AlertCircle size={15} /> Motion &amp; Swell Blur</div>
              <div className="mitigation-desc">AUV heave, pitch, and roll distort waterfall geometry across pings.</div>
              <div className="mitigation-solution"><strong>Inertial Compensation:</strong> Fuses .XTF header attitude data with overlapping windowing.</div>
            </div>
            <div className="mitigation-row">
              <div className="mitigation-risk"><AlertCircle size={15} /> 500MB+ Files &amp; No GPS</div>
              <div className="mitigation-desc">Large raw sonar logs and absent underwater GPS strain embedded memory.</div>
              <div className="mitigation-solution"><strong>Async Chunking:</strong> Streams pings in bounded buffers with dead-reckoning offsets.</div>
            </div>
          </div>
        </section>

        {/* 05 / Interactive Impact Tabs */}
        <section className="nemo-section">
          <div className="nemo-section-head">
            <span className="nemo-section-num">05 / STAKEHOLDER IMPACT</span>
            <h2 className="nemo-section-title">Who Uses This System</h2>
          </div>

          <div className="impact-tabs-bar" role="tablist">
            {IMPACT_GROUPS.map((grp) => {
              const Icon = grp.icon;
              return (
                <button
                  key={grp.id}
                  type="button"
                  role="tab"
                  aria-selected={activeImpactId === grp.id}
                  className={`impact-tab-btn ${activeImpactId === grp.id ? 'active' : ''}`}
                  onClick={() => setActiveImpactId(grp.id)}
                >
                  <Icon size={14} />
                  <span>{grp.label}</span>
                </button>
              );
            })}
          </div>

          <div className="impact-detail-panel" role="tabpanel">
            <h4>{activeImpact.title}</h4>
            <ul>
              {activeImpact.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* 06 / Research Literature */}
        <section className="nemo-section">
          <div className="nemo-section-head">
            <span className="nemo-section-num">06 / LITERATURE FOUNDATIONS</span>
            <h2 className="nemo-section-title">Academic &amp; Field References</h2>
          </div>

          <div className="research-ledger">
            <div className="research-row">
              <div className="research-author">Jocher et al. (2026)</div>
              <div className="research-paper">Ultralytics YOLO26: Unified Real-Time Vision Models</div>
              <div className="research-takeaway">Anchor-free, NMS-free single-stage detection enabling fast edge throughput.</div>
            </div>
            <div className="research-row">
              <div className="research-author">Oktay et al. (2018)</div>
              <div className="research-paper">Attention U-Net: Learning Where to Look</div>
              <div className="research-takeaway">Soft attention gates suppress benthic background noise to isolate shadow contours.</div>
            </div>
            <div className="research-row">
              <div className="research-author">Cui et al. (2025) &amp; Zhou et al. (2024)</div>
              <div className="research-paper">Multi-Scale Contrast Restoration in SSS</div>
              <div className="research-takeaway">Demonstrated signal-to-noise restoration in low-contrast side-scan sonar imagery.</div>
            </div>
            <div className="research-row">
              <div className="research-author">Microsoft Research (2025)</div>
              <div className="research-paper">GhostNetZero: AI for Ghost Fishing Gear</div>
              <div className="research-takeaway">Evaluation protocols for identifying derelict synthetic gear in benthic sonar.</div>
            </div>
            <div className="research-row">
              <div className="research-author">GEOMAR (2021)</div>
              <div className="research-paper">GHOSTNETBUSTERS: Baltic Sea SSS Trials</div>
              <div className="research-takeaway">Field validation methodology for acoustic marine debris surveys.</div>
            </div>
          </div>
        </section>

        {/* Footer CTA */}
        <section className="nemo-section" style={{ borderBottom: 'none' }}>
          <div className="nemo-footer-cta">
            <h3>NEMO · Smart India Hackathon 2026</h3>
            <p>
              Built by <strong>Team Davy.json</strong> for Problem Statement <strong>SIH26057</strong> (Disaster Management).
            </p>
            <div className="nemo-cta-btns">
              <button type="button" className="btn btn-accent" onClick={onBack}>
                <ArrowLeft size={15} /> Return to Portfolio
              </button>
              <a className="btn btn-surface" href="mailto:rajankit.ap@gmail.com">
                Discuss Project <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
