import { useState, useEffect, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts";

// ─── Firebase SDK (CDN-free import — use in Next.js with npm install firebase) ───
// import { initializeApp } from "firebase/app";
// import { getFirestore, collection, getDocs } from "firebase/firestore";

// ── Mock data for standalone demo ──────────────────────────────────────────────
const MOCK_TRENDS = [
  {
    id: "corduroy-blazer",
    trend_name: "Corduroy Blazer",
    status: "in",
    score: 82,
    sale_correlation: 0.21,
    reddit_velocity: 0.78,
    acceleration: 0.042,
    image_url: "https://images.unsplash.com/photo-1617137968427-85924c800a22?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 70 + Math.sin(i * 0.5) * 12 + i * 1.5,
    })),
  },
  {
    id: "wide-leg-trousers-men",
    trend_name: "Wide Leg Trousers",
    status: "predicted",
    score: 34,
    sale_correlation: 0.15,
    reddit_velocity: 0.62,
    acceleration: 0.091,
    image_url: "https://images.unsplash.com/photo-1594938298603-c8148c4b984b?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 28 + i * 4.2 + Math.sin(i * 0.3) * 5,
    })),
  },
  {
    id: "double-denim-men",
    trend_name: "Double Denim",
    status: "out",
    score: 18,
    sale_correlation: 0.81,
    reddit_velocity: 0.12,
    acceleration: -0.034,
    image_url: "https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 22 - i * 1.1 + Math.sin(i * 0.8) * 3,
    })),
  },
  {
    id: "bucket-hat-men",
    trend_name: "Bucket Hat",
    status: "in",
    score: 76,
    sale_correlation: 0.28,
    reddit_velocity: 0.85,
    acceleration: 0.018,
    image_url: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 72 + Math.cos(i * 0.4) * 8 + i * 0.5,
    })),
  },
  {
    id: "linen-suit-men",
    trend_name: "Linen Suit",
    status: "predicted",
    score: 41,
    sale_correlation: 0.19,
    reddit_velocity: 0.54,
    acceleration: 0.067,
    image_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 35 + i * 3.8 + Math.sin(i * 0.6) * 6,
    })),
  },
  {
    id: "varsity-jacket-men",
    trend_name: "Varsity Jacket",
    status: "in",
    score: 88,
    sale_correlation: 0.31,
    reddit_velocity: 0.91,
    acceleration: 0.055,
    image_url: "https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 85 + Math.sin(i * 0.35) * 10 + i * 0.3,
    })),
  },
  {
    id: "chelsea-boots-men",
    trend_name: "Chelsea Boots",
    status: "out",
    score: 24,
    sale_correlation: 0.73,
    reddit_velocity: 0.22,
    acceleration: -0.021,
    image_url: "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 26 - i * 0.8 + Math.sin(i * 0.9) * 2,
    })),
  },
  {
    id: "cargo-pants-men",
    trend_name: "Cargo Pants",
    status: "predicted",
    score: 52,
    sale_correlation: 0.11,
    reddit_velocity: 0.73,
    acceleration: 0.088,
    image_url: "https://images.unsplash.com/photo-1519058082700-08a0b56da9b4?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 48 + i * 5.1 + Math.sin(i * 0.4) * 7,
    })),
  },
  {
    id: "pleated-trousers",
    trend_name: "Pleated Trousers",
    status: "in",
    score: 71,
    sale_correlation: 0.33,
    reddit_velocity: 0.67,
    acceleration: 0.029,
    image_url: "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=600&q=80",
    prediction_graph_data: Array.from({ length: 12 }, (_, i) => ({
      ds: `2025-${String(i + 1).padStart(2, "0")}`,
      yhat: 67 + Math.cos(i * 0.5) * 9 + i * 0.7,
    })),
  },
];

// ─── Status Config ──────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  in: {
    label: "CURRENTLY IN",
    color: "#00E5A0",
    glow: "rgba(0,229,160,0.35)",
    border: "rgba(0,229,160,0.5)",
    dot: "#00E5A0",
    bg: "rgba(0,229,160,0.08)",
  },
  out: {
    label: "RECENTLY OUT",
    color: "#FF4D6D",
    glow: "rgba(255,77,109,0.35)",
    border: "rgba(255,77,109,0.5)",
    dot: "#FF4D6D",
    bg: "rgba(255,77,109,0.08)",
  },
  predicted: {
    label: "FUTURE SIGNAL",
    color: "#BF5FFF",
    glow: "rgba(191,95,255,0.35)",
    border: "rgba(191,95,255,0.5)",
    dot: "#BF5FFF",
    bg: "rgba(191,95,255,0.08)",
  },
};

// ─── Mini Sparkline ─────────────────────────────────────────────────────────
function Sparkline({ data, color }) {
  if (!data?.length) return null;
  return (
    <ResponsiveContainer width="100%" height={52}>
      <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`sg-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.4} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="yhat"
          stroke={color}
          strokeWidth={1.5}
          fill={`url(#sg-${color.replace("#", "")})`}
          dot={false}
          isAnimationActive={true}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ─── Score Arc ───────────────────────────────────────────────────────────────
function ScoreArc({ score, color }) {
  const r = 22, cx = 28, cy = 28;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="4" />
      <circle
        cx={cx} cy={cy} r={r} fill="none"
        stroke={color} strokeWidth="4"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 28 28)"
        style={{ transition: "stroke-dasharray 1s ease" }}
      />
      <text x="28" y="33" textAnchor="middle" fill="white" fontSize="11" fontWeight="700" fontFamily="'Schibsted Grotesk', sans-serif">
        {score}
      </text>
    </svg>
  );
}

// ─── Trend Card ──────────────────────────────────────────────────────────────
function TrendCard({ trend, delay = 0 }) {
  const [expanded, setExpanded] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const cfg = STATUS_CONFIG[trend.status];

  return (
    <div
      onClick={() => setExpanded(!expanded)}
      style={{
        background: "rgba(255,255,255,0.035)",
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        border: `1px solid ${cfg.border}`,
        borderRadius: "20px",
        overflow: "hidden",
        cursor: "pointer",
        transition: "transform 0.28s cubic-bezier(.22,1,.36,1), box-shadow 0.28s ease",
        boxShadow: expanded
          ? `0 0 40px ${cfg.glow}, 0 20px 60px rgba(0,0,0,0.45)`
          : `0 0 0px transparent, 0 8px 32px rgba(0,0,0,0.3)`,
        transform: expanded ? "scale(1.02)" : "scale(1)",
        animation: `cardFadeIn 0.6s ${delay}ms both ease-out`,
        position: "relative",
      }}
    >
      {/* Image */}
      <div style={{ position: "relative", height: "220px", overflow: "hidden" }}>
        <div
          style={{
            position: "absolute", inset: 0,
            background: imgLoaded ? "transparent" : "linear-gradient(135deg, #0d0d2b, #191CEB22)",
            transition: "background 0.4s",
          }}
        />
        <img
          src={trend.image_url}
          alt={trend.trend_name}
          onLoad={() => setImgLoaded(true)}
          style={{
            width: "100%", height: "100%", objectFit: "cover",
            opacity: imgLoaded ? 1 : 0,
            transition: "opacity 0.5s ease",
            filter: trend.status === "out" ? "grayscale(60%) brightness(0.7)" : "none",
          }}
        />
        {/* Gradient overlay */}
        <div style={{
          position: "absolute", bottom: 0, left: 0, right: 0, height: "100px",
          background: "linear-gradient(to top, rgba(5,5,20,0.95), transparent)",
        }} />
        {/* Status Badge */}
        <div style={{
          position: "absolute", top: "14px", right: "14px",
          background: cfg.bg,
          backdropFilter: "blur(8px)",
          border: `1px solid ${cfg.border}`,
          borderRadius: "100px",
          padding: "4px 12px",
          display: "flex", alignItems: "center", gap: "6px",
        }}>
          <div style={{
            width: "6px", height: "6px", borderRadius: "50%",
            background: cfg.color,
            boxShadow: `0 0 8px ${cfg.color}`,
            animation: trend.status === "predicted" ? "pulse 2s infinite" : "none",
          }} />
          <span style={{
            fontSize: "9px", fontWeight: "800", letterSpacing: "1.2px",
            color: cfg.color, fontFamily: "'Schibsted Grotesk', sans-serif",
          }}>
            {cfg.label}
          </span>
        </div>
      </div>

      {/* Body */}
      <div style={{ padding: "18px 20px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "14px" }}>
          <div>
            <h3 style={{
              margin: 0, fontSize: "16px", fontWeight: "800",
              color: "#fff", fontFamily: "'Schibsted Grotesk', sans-serif",
              letterSpacing: "-0.3px", lineHeight: 1.2,
            }}>
              {trend.trend_name}
            </h3>
            <div style={{
              fontSize: "10px", color: "rgba(255,255,255,0.4)",
              marginTop: "4px", letterSpacing: "0.8px", fontFamily: "'Schibsted Grotesk', sans-serif",
            }}>
              {trend.acceleration > 0 ? "↑" : "↓"} ACCEL {Math.abs(trend.acceleration * 100).toFixed(1)}%
              &nbsp;&nbsp;·&nbsp;&nbsp;
              REDDIT {Math.round(trend.reddit_velocity * 100)}%
            </div>
          </div>
          <ScoreArc score={trend.score} color={cfg.color} />
        </div>

        {/* Sparkline */}
        <div style={{ margin: "0 -4px" }}>
          <Sparkline data={trend.prediction_graph_data} color={cfg.color} />
        </div>

        {/* Expanded detail */}
        {expanded && (
          <div style={{
            marginTop: "16px",
            padding: "14px",
            background: "rgba(255,255,255,0.04)",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.08)",
            animation: "expandIn 0.25s ease",
          }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              {[
                { label: "Trend Score", value: `${trend.score}/100` },
                { label: "Sale Correlation", value: `${(trend.sale_correlation * 100).toFixed(0)}%` },
                { label: "Reddit Velocity", value: `${(trend.reddit_velocity * 100).toFixed(0)}%` },
                { label: "ML Acceleration", value: `${(trend.acceleration * 100).toFixed(2)}%/wk` },
              ].map(({ label, value }) => (
                <div key={label}>
                  <div style={{ fontSize: "9px", color: "rgba(255,255,255,0.35)", letterSpacing: "0.8px", fontFamily: "'Schibsted Grotesk', sans-serif" }}>{label}</div>
                  <div style={{ fontSize: "13px", fontWeight: "700", color: cfg.color, fontFamily: "'Schibsted Grotesk', sans-serif" }}>{value}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Filter Tabs ─────────────────────────────────────────────────────────────
function FilterTabs({ active, onChange }) {
  const tabs = [
    { id: "all", label: "All Trends" },
    { id: "in", label: "Currently In" },
    { id: "out", label: "Recently Out" },
    { id: "predicted", label: "Future Signals" },
  ];
  return (
    <div style={{
      display: "flex", gap: "8px", flexWrap: "wrap",
      background: "rgba(255,255,255,0.04)",
      padding: "6px", borderRadius: "100px",
      border: "1px solid rgba(255,255,255,0.08)",
    }}>
      {tabs.map(({ id, label }) => {
        const isActive = active === id;
        const cfg = STATUS_CONFIG[id];
        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            style={{
              background: isActive
                ? id === "all" ? "#191CEB" : cfg.bg
                : "transparent",
              border: isActive
                ? id === "all" ? "1px solid #191CEB" : `1px solid ${cfg.border}`
                : "1px solid transparent",
              borderRadius: "100px",
              padding: "8px 18px",
              color: isActive
                ? id === "all" ? "#fff" : cfg.color
                : "rgba(255,255,255,0.45)",
              fontSize: "11px",
              fontWeight: "700",
              letterSpacing: "0.8px",
              cursor: "pointer",
              fontFamily: "'Schibsted Grotesk', sans-serif",
              transition: "all 0.2s ease",
              boxShadow: isActive && id !== "all" ? `0 0 16px ${cfg.glow}` : "none",
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

// ─── Stats Bar ───────────────────────────────────────────────────────────────
function StatsBar({ trends }) {
  const inCount   = trends.filter(t => t.status === "in").length;
  const outCount  = trends.filter(t => t.status === "out").length;
  const predCount = trends.filter(t => t.status === "predicted").length;
  const stats = [
    { label: "Currently In",     value: inCount,   color: "#00E5A0" },
    { label: "Recently Out",     value: outCount,  color: "#FF4D6D" },
    { label: "Future Signals",   value: predCount, color: "#BF5FFF" },
    { label: "Avg Score",        value: Math.round(trends.reduce((a,t) => a+t.score, 0)/trends.length), color: "#191CEB" },
  ];
  return (
    <div style={{
      display: "grid", gridTemplateColumns: "repeat(4, 1fr)",
      gap: "12px", marginBottom: "32px",
    }}>
      {stats.map(({ label, value, color }) => (
        <div key={label} style={{
          background: "rgba(255,255,255,0.04)",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "16px",
          padding: "18px 20px",
        }}>
          <div style={{
            fontSize: "28px", fontWeight: "900",
            color, fontFamily: "'Schibsted Grotesk', sans-serif",
            letterSpacing: "-1px",
          }}>{value}</div>
          <div style={{
            fontSize: "10px", color: "rgba(255,255,255,0.4)",
            letterSpacing: "0.8px", marginTop: "2px",
            fontFamily: "'Schibsted Grotesk', sans-serif",
          }}>{label}</div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Dashboard ──────────────────────────────────────────────────────────
export default function TrendLensDashboard() {
  const [trends, setTrends]       = useState([]);
  const [filter, setFilter]       = useState("all");
  const [loading, setLoading]     = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  // ── Load data: swap with Firebase Firestore in production ──
  useEffect(() => {
    fetchTrends()
      .then(data => {
        setTrends(data);
        setLastUpdated(new Date());
        setLoading(false);
      })
      .catch(err => {
        console.error("Firestore error:", err);
        setLoading(false);
      });
  }, []);

    /*
    // ── PRODUCTION: Firebase Firestore ──
    import { initializeApp } from "firebase/app";
    import { getFirestore, collection, getDocs } from "firebase/firestore";

    const app = initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });
    const db = getFirestore(app);
    const snap = await getDocs(collection(db, "trends"));
    const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setTrends(data);
    */

  const filtered = filter === "all" ? trends : trends.filter(t => t.status === filter);

  // ── Noise texture canvas ─────────────────────────────────
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    const imageData = ctx.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < imageData.data.length; i += 4) {
      const v = Math.random() * 20;
      imageData.data[i] = v; imageData.data[i+1] = v;
      imageData.data[i+2] = v + 10; imageData.data[i+3] = 18;
    }
    ctx.putImageData(imageData, 0, 0);
  }, []);

  return (
    <>
      {/* Google Font */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:ital,wght@0,400;0,500;0,700;0,800;0,900;1,400&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
          background: #050510;
          min-height: 100vh;
          font-family: 'Schibsted Grotesk', sans-serif;
        }

        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(25,28,235,0.5); border-radius: 4px; }

        @keyframes cardFadeIn {
          from { opacity: 0; transform: translateY(28px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes expandIn {
          from { opacity: 0; transform: scaleY(0.8); }
          to   { opacity: 1; transform: scaleY(1); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.5; transform: scale(1.4); }
        }
        @keyframes scanline {
          from { transform: translateY(-100%); }
          to   { transform: translateY(100vh); }
        }
        @keyframes headerIn {
          from { opacity: 0; transform: translateY(-20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
      `}</style>

      <div style={{ minHeight: "100vh", background: "#050510", position: "relative", overflow: "hidden" }}>

        {/* ── Background mesh ── */}
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }}>
          {/* Deep blue orb */}
          <div style={{
            position: "absolute", top: "-20%", left: "-10%",
            width: "60vw", height: "60vw",
            background: "radial-gradient(circle, rgba(25,28,235,0.18) 0%, transparent 65%)",
            borderRadius: "50%",
          }} />
          {/* Purple orb */}
          <div style={{
            position: "absolute", bottom: "10%", right: "-15%",
            width: "50vw", height: "50vw",
            background: "radial-gradient(circle, rgba(191,95,255,0.12) 0%, transparent 65%)",
            borderRadius: "50%",
          }} />
          {/* Green accent */}
          <div style={{
            position: "absolute", top: "50%", left: "40%",
            width: "30vw", height: "30vw",
            background: "radial-gradient(circle, rgba(0,229,160,0.08) 0%, transparent 65%)",
            borderRadius: "50%",
          }} />
          {/* Noise overlay */}
          <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.6 }} />
          {/* Grid lines */}
          <div style={{
            position: "absolute", inset: 0,
            backgroundImage: "linear-gradient(rgba(25,28,235,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(25,28,235,0.04) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }} />
          {/* Scanline */}
          <div style={{
            position: "absolute", left: 0, right: 0, height: "2px",
            background: "linear-gradient(90deg, transparent, rgba(25,28,235,0.15), transparent)",
            animation: "scanline 8s linear infinite",
          }} />
        </div>

        {/* ── Main content ── */}
        <div style={{ position: "relative", zIndex: 1, maxWidth: "1280px", margin: "0 auto", padding: "0 24px 60px" }}>

          {/* ── Header ── */}
          <div style={{ paddingTop: "52px", paddingBottom: "40px", animation: "headerIn 0.7s ease both" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "20px" }}>
              <div>
                <div style={{
                  fontSize: "10px", fontWeight: "800", letterSpacing: "3px",
                  color: "#191CEB", marginBottom: "10px",
                  fontFamily: "'Schibsted Grotesk', sans-serif",
                  background: "linear-gradient(90deg, #191CEB, #BF5FFF, #00E5A0, #191CEB)",
                  backgroundSize: "200% auto",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  animation: "shimmer 4s linear infinite",
                }}>
                  ML-POWERED FASHION INTELLIGENCE
                </div>
                <h1 style={{
                  fontSize: "clamp(36px, 5vw, 64px)",
                  fontWeight: "900",
                  color: "#fff",
                  fontFamily: "'Schibsted Grotesk', sans-serif",
                  letterSpacing: "-2px",
                  lineHeight: 0.95,
                }}>
                  TREND
                  <span style={{
                    color: "#191CEB",
                    textShadow: "0 0 40px rgba(25,28,235,0.6)",
                  }}>LENS</span>
                </h1>
                <div style={{
                  fontSize: "13px", color: "rgba(255,255,255,0.35)",
                  marginTop: "10px", letterSpacing: "0.3px",
                  fontFamily: "'Schibsted Grotesk', sans-serif",
                }}>
                  Menswear intelligence via Google Trends, Reddit signals & Prophet ML
                </div>
              </div>

              <div style={{ textAlign: "right" }}>
                <div style={{
                  display: "inline-flex", alignItems: "center", gap: "8px",
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "100px", padding: "8px 16px",
                }}>
                  <div style={{
                    width: "7px", height: "7px", borderRadius: "50%",
                    background: "#00E5A0", boxShadow: "0 0 8px #00E5A0",
                    animation: "pulse 2s infinite",
                  }} />
                  <span style={{
                    fontSize: "10px", color: "rgba(255,255,255,0.5)",
                    letterSpacing: "0.8px", fontFamily: "'Schibsted Grotesk', sans-serif",
                    fontWeight: "600",
                  }}>
                    LIVE · {lastUpdated ? lastUpdated.toLocaleDateString("en-US", { month:"short", day:"numeric" }) : "—"}
                  </span>
                </div>
                <div style={{
                  fontSize: "10px", color: "rgba(255,255,255,0.2)",
                  marginTop: "6px", letterSpacing: "0.5px",
                  fontFamily: "'Schibsted Grotesk', sans-serif",
                }}>
                  Updated daily via GitHub Actions
                </div>
              </div>
            </div>
          </div>

          {/* ── Stats ── */}
          {!loading && <StatsBar trends={trends} />}

          {/* ── Filters ── */}
          <div style={{ marginBottom: "28px" }}>
            <FilterTabs active={filter} onChange={setFilter} />
          </div>

          {/* ── Grid ── */}
          {loading ? (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: "20px",
            }}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} style={{
                  height: "380px", borderRadius: "20px",
                  background: "linear-gradient(135deg, rgba(255,255,255,0.04), rgba(255,255,255,0.015))",
                  border: "1px solid rgba(255,255,255,0.06)",
                  animation: "pulse 1.5s infinite",
                }} />
              ))}
            </div>
          ) : (
            <>
              {/* Section labels */}
              {filter === "all" && ["in", "out", "predicted"].map(status => {
                const group = filtered.filter(t => t.status === status);
                if (!group.length) return null;
                const cfg = STATUS_CONFIG[status];
                return (
                  <div key={status}>
                    <div style={{
                      display: "flex", alignItems: "center", gap: "12px",
                      marginBottom: "16px",
                      marginTop: status !== "in" ? "36px" : 0,
                    }}>
                      <div style={{
                        width: "3px", height: "22px", borderRadius: "2px",
                        background: cfg.color,
                        boxShadow: `0 0 12px ${cfg.color}`,
                      }} />
                      <span style={{
                        fontSize: "10px", fontWeight: "800", letterSpacing: "2px",
                        color: cfg.color, fontFamily: "'Schibsted Grotesk', sans-serif",
                      }}>
                        {cfg.label} · {group.length} ITEMS
                      </span>
                    </div>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                      gap: "20px",
                    }}>
                      {group.map((t, i) => <TrendCard key={t.id} trend={t} delay={i * 60} />)}
                    </div>
                  </div>
                );
              })}

              {filter !== "all" && (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: "20px",
                }}>
                  {filtered.map((t, i) => <TrendCard key={t.id} trend={t} delay={i * 60} />)}
                </div>
              )}

              {filtered.length === 0 && (
                <div style={{
                  textAlign: "center", padding: "80px 20px",
                  color: "rgba(255,255,255,0.25)",
                  fontFamily: "'Schibsted Grotesk', sans-serif",
                  fontSize: "14px",
                }}>
                  No trends in this category yet.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
