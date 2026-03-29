import { useState, useEffect, useRef, useCallback } from "react";

const STORAGE_KEY = "exit_diet_data";

const defaultData = {
  goal: { weight: 70, calories: 1800, startWeight: 80 },
  weights: [
    { date: "2025-03-01", value: 80 },
    { date: "2025-03-08", value: 79.2 },
    { date: "2025-03-15", value: 78.5 },
    { date: "2025-03-22", value: 77.8 },
    { date: "2025-03-29", value: 77.1 },
  ],
  meals: [],
  workouts: [],
};

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : defaultData;
  } catch {
    return defaultData;
  }
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

const FOOD_DB = [
  { name: "닭가슴살 100g", cal: 165, p: 31, c: 0, f: 3.6 },
  { name: "현미밥 1공기", cal: 290, p: 6, c: 62, f: 1.5 },
  { name: "계란 1개", cal: 78, p: 6, c: 0.6, f: 5 },
  { name: "고구마 100g", cal: 86, p: 1.6, c: 20, f: 0.1 },
  { name: "두부 100g", cal: 76, p: 8, c: 2, f: 4 },
  { name: "바나나 1개", cal: 89, p: 1.1, c: 23, f: 0.3 },
  { name: "그릭요거트 100g", cal: 59, p: 10, c: 3.6, f: 0.4 },
  { name: "아몬드 30g", cal: 174, p: 6, c: 6, f: 15 },
  { name: "연어 100g", cal: 208, p: 20, c: 0, f: 13 },
  { name: "브로콜리 100g", cal: 34, p: 2.8, c: 7, f: 0.4 },
];

const WORKOUT_DB = [
  { name: "달리기 30분", cal: 300, type: "유산소" },
  { name: "걷기 60분", cal: 240, type: "유산소" },
  { name: "자전거 45분", cal: 350, type: "유산소" },
  { name: "수영 45분", cal: 400, type: "유산소" },
  { name: "헬스 60분", cal: 280, type: "근력" },
  { name: "스쿼트 3세트", cal: 120, type: "근력" },
  { name: "플랭크 10분", cal: 50, type: "근력" },
  { name: "요가 60분", cal: 180, type: "유연성" },
  { name: "HIIT 20분", cal: 250, type: "고강도" },
  { name: "줄넘기 20분", cal: 200, type: "유산소" },
];

const today = new Date().toISOString().slice(0, 10);

export default function ExitApp() {
  const [data, setData] = useState(loadData);
  const [tab, setTab] = useState("dashboard");
  const [mealInput, setMealInput] = useState({ query: "", selected: null, amount: 100 });
  const [workoutInput, setWorkoutInput] = useState({ selected: null });
  const [weightInput, setWeightInput] = useState("");
  const [goalInput, setGoalInput] = useState({ weight: "", calories: "", startWeight: "" });
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [notification, setNotification] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [cameraMode, setCameraMode] = useState("idle");
  const [capturedImage, setCapturedImage] = useState(null);
  const [aiResult, setAiResult] = useState(null);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const snapCanvasRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => { saveData(data); }, [data]);

  useEffect(() => {
    if (tab === "weight") drawChart();
  }, [tab, data.weights]);

  function notify(msg, type = "success") {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 2500);
  }

  const todayMeals = data.meals.filter(m => m.date === today);
  const todayWorkouts = data.workouts.filter(w => w.date === today);
  const todayCal = todayMeals.reduce((s, m) => s + m.cal, 0);
  const todayBurn = todayWorkouts.reduce((s, w) => s + w.cal, 0);
  const netCal = todayCal - todayBurn;
  const latestWeight = data.weights.length > 0 ? data.weights[data.weights.length - 1].value : null;
  const progress = latestWeight && data.goal.startWeight
    ? Math.min(100, Math.max(0, ((data.goal.startWeight - latestWeight) / (data.goal.startWeight - data.goal.weight)) * 100))
    : 0;

  function addMeal() {
    if (!mealInput.selected) return;
    const ratio = mealInput.amount / 100;
    const item = {
      id: Date.now(),
      date: today,
      name: mealInput.selected.name,
      cal: Math.round(mealInput.selected.cal * ratio),
      p: Math.round(mealInput.selected.p * ratio * 10) / 10,
      c: Math.round(mealInput.selected.c * ratio * 10) / 10,
      f: Math.round(mealInput.selected.f * ratio * 10) / 10,
    };
    setData(d => ({ ...d, meals: [...d.meals, item] }));
    setMealInput({ query: "", selected: null, amount: 100 });
    notify("식단이 기록되었습니다!");
  }

  function addWorkout() {
    if (!workoutInput.selected) return;
    const item = { id: Date.now(), date: today, ...workoutInput.selected };
    setData(d => ({ ...d, workouts: [...d.workouts, item] }));
    setWorkoutInput({ selected: null });
    notify("운동이 기록되었습니다!");
  }

  function addWeight() {
    const v = parseFloat(weightInput);
    if (isNaN(v) || v < 30 || v > 200) return;
    setData(d => {
      const weights = d.weights.filter(w => w.date !== today);
      return { ...d, weights: [...weights, { date: today, value: v }].sort((a, b) => a.date.localeCompare(b.date)) };
    });
    setWeightInput("");
    notify("체중이 기록되었습니다!");
  }

  function saveGoal() {
    const g = {
      weight: parseFloat(goalInput.weight) || data.goal.weight,
      calories: parseInt(goalInput.calories) || data.goal.calories,
      startWeight: parseFloat(goalInput.startWeight) || data.goal.startWeight,
    };
    setData(d => ({ ...d, goal: g }));
    setShowGoalModal(false);
    notify("목표가 설정되었습니다!");
  }

  function removeMeal(id) { setData(d => ({ ...d, meals: d.meals.filter(m => m.id !== id) })); }
  function removeWorkout(id) { setData(d => ({ ...d, workouts: d.workouts.filter(w => w.id !== id) })); }

  // ── Camera helpers ──────────────────────────────────────────────────────────
  async function openCamera() {
    setShowCamera(true);
    setCameraMode("live");
    setAiResult(null);
    setCapturedImage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch {
      notify("카메라 접근 권한이 필요합니다.", "error");
      setShowCamera(false);
      setCameraMode("idle");
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  }

  function closeCamera() {
    stopCamera();
    setShowCamera(false);
    setCameraMode("idle");
    setAiResult(null);
    setCapturedImage(null);
  }

  function capturePhoto() {
    const video = videoRef.current;
    const canvas = snapCanvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext("2d").drawImage(video, 0, 0);
    const base64 = canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
    setCapturedImage(base64);
    setCameraMode("captured");
    stopCamera();
  }

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const base64 = ev.target.result.split(",")[1];
      setCapturedImage(base64);
      setCameraMode("captured");
      setShowCamera(true);
      stopCamera();
    };
    reader.readAsDataURL(file);
  }

  async function analyzeFood() {
    if (!capturedImage) return;
    setCameraMode("analyzing");
    setAiResult(null);
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content: [
              {
                type: "image",
                source: { type: "base64", media_type: "image/jpeg", data: capturedImage }
              },
              {
                type: "text",
                text: `이 음식 사진을 분석해서 JSON만 반환하세요. 다른 텍스트 없이 JSON만.
형식:
{
  "foods": [
    { "name": "음식명(한국어)", "amount": 예상그램수, "cal": 칼로리, "p": 단백질g, "c": 탄수화물g, "f": 지방g }
  ],
  "summary": "음식 설명 1~2문장(한국어)"
}
음식이 없으면: { "foods": [], "summary": "음식을 인식하지 못했습니다." }`
              }
            ]
          }]
        })
      });
      const data = await response.json();
      const text = data.content?.map(b => b.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setAiResult(parsed);
      setCameraMode("result");
    } catch {
      notify("AI 분석에 실패했습니다. 다시 시도해주세요.", "error");
      setCameraMode("captured");
    }
  }

  function addAiMeals() {
    if (!aiResult?.foods?.length) return;
    const items = aiResult.foods.map(f => ({
      id: Date.now() + Math.random(),
      date: today,
      name: f.name,
      cal: Math.round(f.cal),
      p: Math.round(f.p * 10) / 10,
      c: Math.round(f.c * 10) / 10,
      f: Math.round(f.f * 10) / 10,
    }));
    setData(d => ({ ...d, meals: [...d.meals, ...items] }));
    closeCamera();
    notify(`${items.length}개 음식이 식단에 추가되었습니다!`);
  }
  // ────────────────────────────────────────────────────────────────────────────

  const filtered = mealInput.query
    ? FOOD_DB.filter(f => f.name.includes(mealInput.query))
    : FOOD_DB;

  function drawChart() {
    const canvas = canvasRef.current;
    if (!canvas || data.weights.length < 2) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const pad = { top: 20, right: 20, bottom: 40, left: 50 };
    ctx.clearRect(0, 0, W, H);

    const vals = data.weights.map(w => w.value);
    const minV = Math.min(...vals) - 1, maxV = Math.max(...vals) + 1;
    const xStep = (W - pad.left - pad.right) / (data.weights.length - 1);
    const yScale = (H - pad.top - pad.bottom) / (maxV - minV);

    const toX = i => pad.left + i * xStep;
    const toY = v => H - pad.bottom - (v - minV) * yScale;

    // Grid
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (i / 4) * (H - pad.top - pad.bottom);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
    }

    // Gradient fill
    const grad = ctx.createLinearGradient(0, pad.top, 0, H - pad.bottom);
    grad.addColorStop(0, "rgba(0, 229, 176, 0.25)");
    grad.addColorStop(1, "rgba(0, 229, 176, 0)");
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(data.weights[0].value));
    data.weights.forEach((w, i) => ctx.lineTo(toX(i), toY(w.value)));
    ctx.lineTo(toX(data.weights.length - 1), H - pad.bottom);
    ctx.lineTo(toX(0), H - pad.bottom);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.strokeStyle = "#00E5B0";
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    data.weights.forEach((w, i) => {
      i === 0 ? ctx.moveTo(toX(i), toY(w.value)) : ctx.lineTo(toX(i), toY(w.value));
    });
    ctx.stroke();

    // Dots
    data.weights.forEach((w, i) => {
      ctx.beginPath();
      ctx.arc(toX(i), toY(w.value), 5, 0, Math.PI * 2);
      ctx.fillStyle = "#00E5B0";
      ctx.fill();
      ctx.strokeStyle = "#0D1117";
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Labels
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "11px 'DM Mono', monospace";
    ctx.textAlign = "center";
    data.weights.forEach((w, i) => {
      ctx.fillText(w.date.slice(5), toX(i), H - pad.bottom + 18);
    });
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const v = minV + (i / 4) * (maxV - minV);
      const y = toY(v);
      ctx.fillText(v.toFixed(1), pad.left - 8, y + 4);
    }

    // Goal line
    if (data.goal.weight >= minV && data.goal.weight <= maxV) {
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "rgba(255, 80, 80, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad.left, toY(data.goal.weight));
      ctx.lineTo(W - pad.right, toY(data.goal.weight));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255, 80, 80, 0.7)";
      ctx.font = "10px 'DM Mono', monospace";
      ctx.textAlign = "left";
      ctx.fillText(`목표 ${data.goal.weight}kg`, pad.left + 4, toY(data.goal.weight) - 5);
    }
  }

  const totalP = todayMeals.reduce((s, m) => s + m.p, 0);
  const totalC = todayMeals.reduce((s, m) => s + m.c, 0);
  const totalF = todayMeals.reduce((s, m) => s + m.f, 0);
  const calPct = Math.min(100, Math.round((todayCal / data.goal.calories) * 100));

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@400;500;600;700;800&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        body {
          background: #0D1117;
          color: #E8EAF0;
          font-family: 'Syne', sans-serif;
          min-height: 100vh;
        }

        .app {
          max-width: 480px;
          margin: 0 auto;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: #0D1117;
          position: relative;
        }

        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 20px 20px 12px;
          border-bottom: 1px solid rgba(255,255,255,0.06);
        }

        .logo {
          font-family: 'Syne', sans-serif;
          font-weight: 800;
          font-size: 22px;
          letter-spacing: 0.12em;
          color: #fff;
        }

        .logo span { color: #00E5B0; }

        .goal-btn {
          background: rgba(0,229,176,0.1);
          border: 1px solid rgba(0,229,176,0.25);
          color: #00E5B0;
          padding: 6px 14px;
          border-radius: 6px;
          font-size: 12px;
          font-family: 'DM Mono', monospace;
          cursor: pointer;
          transition: all 0.2s;
        }
        .goal-btn:hover { background: rgba(0,229,176,0.2); }

        .nav {
          display: flex;
          border-bottom: 1px solid rgba(255,255,255,0.06);
          background: #0D1117;
          position: sticky;
          top: 0;
          z-index: 10;
        }

        .nav-btn {
          flex: 1;
          padding: 14px 0;
          background: none;
          border: none;
          color: rgba(255,255,255,0.35);
          font-family: 'DM Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.08em;
          cursor: pointer;
          border-bottom: 2px solid transparent;
          transition: all 0.2s;
        }
        .nav-btn.active {
          color: #00E5B0;
          border-bottom-color: #00E5B0;
        }
        .nav-btn:hover:not(.active) { color: rgba(255,255,255,0.6); }

        .content { flex: 1; padding: 20px; overflow-y: auto; }

        .card {
          background: #161C25;
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 12px;
          padding: 18px;
          margin-bottom: 14px;
        }

        .card-title {
          font-size: 10px;
          letter-spacing: 0.14em;
          color: rgba(255,255,255,0.4);
          margin-bottom: 12px;
          font-family: 'DM Mono', monospace;
          text-transform: uppercase;
        }

        .big-num {
          font-size: 42px;
          font-weight: 700;
          line-height: 1;
          color: #fff;
        }
        .big-num span { font-size: 16px; color: rgba(255,255,255,0.4); margin-left: 4px; }

        .accent { color: #00E5B0; }
        .warn { color: #FF6B6B; }

        .stats-row {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 10px;
          margin-bottom: 14px;
        }

        .stat-box {
          background: #161C25;
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 10px;
          padding: 14px 12px;
          text-align: center;
        }

        .stat-label {
          font-size: 9px;
          font-family: 'DM Mono', monospace;
          letter-spacing: 0.1em;
          color: rgba(255,255,255,0.35);
          margin-bottom: 6px;
          text-transform: uppercase;
        }

        .stat-val {
          font-size: 20px;
          font-weight: 700;
          color: #fff;
        }

        .stat-unit { font-size: 11px; color: rgba(255,255,255,0.4); }

        .progress-bar-outer {
          background: rgba(255,255,255,0.07);
          border-radius: 99px;
          height: 8px;
          overflow: hidden;
          margin-top: 10px;
        }

        .progress-bar-inner {
          height: 100%;
          border-radius: 99px;
          background: linear-gradient(90deg, #00E5B0, #00C8FF);
          transition: width 0.5s ease;
        }

        .macro-row {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 10px;
          margin-top: 12px;
        }

        .macro-box {
          background: rgba(255,255,255,0.04);
          border-radius: 8px;
          padding: 10px;
          text-align: center;
        }

        .macro-label {
          font-size: 9px;
          font-family: 'DM Mono', monospace;
          color: rgba(255,255,255,0.4);
          margin-bottom: 4px;
        }

        .macro-val {
          font-size: 15px;
          font-weight: 700;
        }

        .input-group {
          display: flex;
          gap: 8px;
          margin-bottom: 12px;
        }

        .inp {
          flex: 1;
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 8px;
          padding: 10px 14px;
          color: #fff;
          font-family: 'DM Mono', monospace;
          font-size: 13px;
          outline: none;
          transition: border 0.2s;
        }
        .inp:focus { border-color: #00E5B0; }
        .inp::placeholder { color: rgba(255,255,255,0.25); }

        .btn {
          background: #00E5B0;
          color: #0D1117;
          border: none;
          border-radius: 8px;
          padding: 10px 18px;
          font-family: 'Syne', sans-serif;
          font-weight: 700;
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .btn:hover { background: #00FFc5; transform: translateY(-1px); }
        .btn:disabled { opacity: 0.3; cursor: not-allowed; transform: none; }

        .btn-ghost {
          background: transparent;
          border: 1px solid rgba(255,255,255,0.12);
          color: rgba(255,255,255,0.6);
        }
        .btn-ghost:hover { background: rgba(255,255,255,0.06); transform: none; }

        .food-list {
          max-height: 180px;
          overflow-y: auto;
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 8px;
          margin-bottom: 10px;
        }

        .food-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 14px;
          cursor: pointer;
          border-bottom: 1px solid rgba(255,255,255,0.05);
          transition: background 0.15s;
        }
        .food-item:last-child { border-bottom: none; }
        .food-item:hover { background: rgba(0,229,176,0.07); }
        .food-item.selected { background: rgba(0,229,176,0.12); }
        .food-name { font-size: 13px; }
        .food-cal { font-family: 'DM Mono', monospace; font-size: 12px; color: #00E5B0; }

        .log-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 0;
          border-bottom: 1px solid rgba(255,255,255,0.05);
        }
        .log-item:last-child { border-bottom: none; }
        .log-name { font-size: 13px; }
        .log-info { display: flex; align-items: center; gap: 10px; }
        .log-cal { font-family: 'DM Mono', monospace; font-size: 12px; color: rgba(255,255,255,0.5); }
        .del-btn {
          background: none; border: none;
          color: rgba(255,80,80,0.5);
          cursor: pointer; font-size: 16px;
          padding: 0 4px;
          transition: color 0.2s;
        }
        .del-btn:hover { color: #FF6B6B; }

        canvas {
          width: 100%;
          height: auto;
          display: block;
          border-radius: 8px;
          background: transparent;
        }

        .weight-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 0;
          border-bottom: 1px solid rgba(255,255,255,0.04);
          font-family: 'DM Mono', monospace;
          font-size: 12px;
        }
        .weight-row:last-child { border-bottom: none; }
        .weight-date { color: rgba(255,255,255,0.4); }
        .weight-val { color: #00E5B0; font-weight: 500; }

        .chip {
          display: inline-block;
          padding: 3px 8px;
          border-radius: 4px;
          font-size: 10px;
          font-family: 'DM Mono', monospace;
          background: rgba(255,255,255,0.07);
          color: rgba(255,255,255,0.5);
          margin-right: 4px;
        }

        .modal-overlay {
          position: fixed; inset: 0;
          background: rgba(0,0,0,0.7);
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }

        .modal {
          background: #161C25;
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 16px;
          padding: 28px;
          width: 100%;
          max-width: 360px;
        }

        .modal-title {
          font-size: 18px;
          font-weight: 700;
          margin-bottom: 20px;
        }

        .form-row { margin-bottom: 14px; }
        .form-label {
          font-size: 10px;
          font-family: 'DM Mono', monospace;
          color: rgba(255,255,255,0.4);
          margin-bottom: 6px;
          display: block;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .notif {
          position: fixed;
          bottom: 30px;
          left: 50%;
          transform: translateX(-50%);
          background: #00E5B0;
          color: #0D1117;
          padding: 10px 22px;
          border-radius: 99px;
          font-size: 13px;
          font-weight: 700;
          z-index: 999;
          animation: fadeUp 0.3s ease;
          white-space: nowrap;
        }
        .notif.error { background: #FF6B6B; color: #fff; }

        /* Camera UI */
        .camera-modal {
          position: fixed; inset: 0;
          background: #0D1117;
          z-index: 200;
          display: flex;
          flex-direction: column;
        }

        .camera-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 20px;
          border-bottom: 1px solid rgba(255,255,255,0.07);
        }

        .camera-title {
          font-size: 14px;
          font-weight: 700;
          letter-spacing: 0.05em;
        }

        .close-btn {
          background: rgba(255,255,255,0.08);
          border: none;
          color: #fff;
          width: 32px; height: 32px;
          border-radius: 50%;
          font-size: 18px;
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: background 0.2s;
        }
        .close-btn:hover { background: rgba(255,255,255,0.15); }

        .camera-body {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 20px;
          gap: 16px;
          overflow-y: auto;
        }

        .video-frame {
          width: 100%;
          max-width: 400px;
          aspect-ratio: 4/3;
          border-radius: 16px;
          overflow: hidden;
          border: 2px solid rgba(0,229,176,0.3);
          position: relative;
          background: #000;
        }

        .video-frame video {
          width: 100%; height: 100%;
          object-fit: cover;
        }

        .scan-overlay {
          position: absolute; inset: 0;
          pointer-events: none;
        }

        .scan-corner {
          position: absolute;
          width: 24px; height: 24px;
          border-color: #00E5B0;
          border-style: solid;
        }
        .scan-corner.tl { top:12px; left:12px; border-width: 2px 0 0 2px; }
        .scan-corner.tr { top:12px; right:12px; border-width: 2px 2px 0 0; }
        .scan-corner.bl { bottom:12px; left:12px; border-width: 0 0 2px 2px; }
        .scan-corner.br { bottom:12px; right:12px; border-width: 0 2px 2px 0; }

        .scan-line {
          position: absolute;
          left: 12px; right: 12px;
          height: 2px;
          background: linear-gradient(90deg, transparent, #00E5B0, transparent);
          animation: scanMove 2s ease-in-out infinite;
          top: 12px;
        }
        @keyframes scanMove {
          0% { top: 12px; opacity: 1; }
          50% { top: calc(100% - 14px); opacity: 0.8; }
          100% { top: 12px; opacity: 1; }
        }

        .captured-img {
          width: 100%;
          max-width: 400px;
          aspect-ratio: 4/3;
          border-radius: 16px;
          object-fit: cover;
          border: 2px solid rgba(0,229,176,0.3);
        }

        .analyzing-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          padding: 20px;
        }

        .spinner {
          width: 48px; height: 48px;
          border: 3px solid rgba(0,229,176,0.2);
          border-top-color: #00E5B0;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .ai-result {
          width: 100%;
          max-width: 400px;
        }

        .result-summary {
          font-size: 13px;
          color: rgba(255,255,255,0.6);
          margin-bottom: 12px;
          line-height: 1.5;
          font-family: 'DM Mono', monospace;
        }

        .result-food-item {
          background: rgba(0,229,176,0.07);
          border: 1px solid rgba(0,229,176,0.15);
          border-radius: 10px;
          padding: 12px 14px;
          margin-bottom: 8px;
        }

        .result-food-name {
          font-size: 14px;
          font-weight: 600;
          margin-bottom: 6px;
        }

        .result-food-macros {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .result-macro {
          font-size: 11px;
          font-family: 'DM Mono', monospace;
          color: rgba(255,255,255,0.5);
        }

        .result-total {
          text-align: center;
          padding: 12px;
          border-top: 1px solid rgba(255,255,255,0.07);
          margin-top: 8px;
          font-family: 'DM Mono', monospace;
          font-size: 13px;
          color: rgba(255,255,255,0.5);
        }

        .camera-footer {
          padding: 16px 20px;
          border-top: 1px solid rgba(255,255,255,0.07);
          display: flex;
          gap: 10px;
        }

        .upload-label {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(255,255,255,0.07);
          border: 1px solid rgba(255,255,255,0.12);
          color: rgba(255,255,255,0.7);
          border-radius: 8px;
          padding: 10px 16px;
          font-size: 13px;
          font-family: 'Syne', sans-serif;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .upload-label:hover { background: rgba(255,255,255,0.12); }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateX(-50%) translateY(10px); }
          to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }

        .section-title {
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.05em;
          color: rgba(255,255,255,0.5);
          margin-bottom: 10px;
          margin-top: 6px;
        }

        .empty {
          text-align: center;
          padding: 20px;
          color: rgba(255,255,255,0.2);
          font-size: 13px;
          font-family: 'DM Mono', monospace;
        }

        .diff {
          font-family: 'DM Mono', monospace;
          font-size: 12px;
          margin-top: 6px;
        }
      `}</style>

      <div className="app">
        {/* Header */}
        <div className="header">
          <div className="logo">EX<span>I</span>T</div>
          <button className="goal-btn" onClick={() => {
            setGoalInput({ weight: data.goal.weight, calories: data.goal.calories, startWeight: data.goal.startWeight });
            setShowGoalModal(true);
          }}>목표 설정</button>
        </div>

        {/* Nav */}
        <nav className="nav">
          {[["dashboard","대시보드"], ["meal","식단"], ["workout","운동"], ["weight","체중"]].map(([id, label]) => (
            <button key={id} className={`nav-btn ${tab===id?"active":""}`} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>

        {/* Content */}
        <div className="content">

          {/* DASHBOARD */}
          {tab === "dashboard" && (
            <>
              <div className="card">
                <div className="card-title">오늘 칼로리</div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
                  <div>
                    <div className="big-num accent">{todayCal}<span>kcal</span></div>
                    <div className="diff" style={{ color: netCal > data.goal.calories ? "#FF6B6B" : "rgba(255,255,255,0.4)" }}>
                      {netCal > 0 ? "+" : ""}{netCal} kcal 순섭취 · 목표 {data.goal.calories}
                    </div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:11, color:"rgba(255,255,255,0.35)", fontFamily:"'DM Mono',monospace" }}>소모</div>
                    <div style={{ fontSize:22, fontWeight:700, color:"#FF6B6B" }}>{todayBurn}</div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", fontFamily:"'DM Mono',monospace" }}>kcal</div>
                  </div>
                </div>
                <div className="progress-bar-outer">
                  <div className="progress-bar-inner" style={{ width:`${calPct}%`, background: calPct > 100 ? "#FF6B6B" : undefined }}/>
                </div>
                <div style={{ display:"flex", justifyContent:"space-between", marginTop:6 }}>
                  <span style={{ fontSize:10, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.3)" }}>{calPct}% 달성</span>
                  <span style={{ fontSize:10, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.3)" }}>잔여 {Math.max(0, data.goal.calories - todayCal)} kcal</span>
                </div>
              </div>

              <div className="stats-row">
                <div className="stat-box">
                  <div className="stat-label">단백질</div>
                  <div className="stat-val accent">{totalP.toFixed(0)}<span className="stat-unit">g</span></div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">탄수화물</div>
                  <div className="stat-val" style={{color:"#00C8FF"}}>{totalC.toFixed(0)}<span className="stat-unit">g</span></div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">지방</div>
                  <div className="stat-val" style={{color:"#FFB347"}}>{totalF.toFixed(0)}<span className="stat-unit">g</span></div>
                </div>
              </div>

              <div className="card">
                <div className="card-title">체중 목표 진행률</div>
                <div style={{ display:"flex", alignItems:"center", gap:16 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, fontFamily:"'DM Mono',monospace", marginBottom:8 }}>
                      <span style={{ color:"rgba(255,255,255,0.4)" }}>시작 {data.goal.startWeight}kg</span>
                      <span style={{ color:"rgba(255,255,255,0.4)" }}>목표 {data.goal.weight}kg</span>
                    </div>
                    <div className="progress-bar-outer" style={{ height:12 }}>
                      <div className="progress-bar-inner" style={{ width:`${progress}%` }}/>
                    </div>
                    <div style={{ marginTop:6, fontSize:11, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.35)" }}>
                      현재 {latestWeight ?? "--"}kg · {progress.toFixed(0)}% 달성
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-title">오늘 운동</div>
                {todayWorkouts.length === 0
                  ? <div className="empty">오늘 기록된 운동이 없습니다</div>
                  : todayWorkouts.map(w => (
                    <div key={w.id} className="log-item">
                      <div>
                        <div className="log-name">{w.name}</div>
                        <span className="chip">{w.type}</span>
                      </div>
                      <span style={{ fontFamily:"'DM Mono',monospace", fontSize:13, color:"#FF6B6B" }}>-{w.cal} kcal</span>
                    </div>
                  ))}
              </div>
            </>
          )}

          {/* MEAL */}
          {tab === "meal" && (
            <>
              {/* AI Scan Button */}
              <div className="card" style={{ background: "linear-gradient(135deg, rgba(0,229,176,0.1), rgba(0,200,255,0.08))", border: "1px solid rgba(0,229,176,0.25)", cursor:"pointer" }}
                onClick={openCamera}>
                <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                  <div style={{ width:44, height:44, borderRadius:"50%", background:"rgba(0,229,176,0.15)", border:"1.5px solid rgba(0,229,176,0.4)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, flexShrink:0 }}>
                    📷
                  </div>
                  <div>
                    <div style={{ fontWeight:700, fontSize:14, marginBottom:3 }}>AI 음식 인식 스캔</div>
                    <div style={{ fontSize:11, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.45)", lineHeight:1.4 }}>
                      카메라로 음식을 찍으면 AI가 칼로리를 자동 계산
                    </div>
                  </div>
                  <div style={{ marginLeft:"auto", color:"rgba(0,229,176,0.7)", fontSize:18 }}>›</div>
                </div>
              </div>

              <div className="card">
                <div className="card-title">식품 검색</div>
                <div className="input-group">
                  <input className="inp" placeholder="음식 이름 검색..." value={mealInput.query}
                    onChange={e => setMealInput(m => ({...m, query:e.target.value, selected:null}))} />
                </div>
                <div className="food-list">
                  {filtered.map(f => (
                    <div key={f.name} className={`food-item ${mealInput.selected?.name===f.name?"selected":""}`}
                      onClick={() => setMealInput(m => ({...m, selected:f}))}>
                      <span className="food-name">{f.name}</span>
                      <span className="food-cal">{f.cal} kcal</span>
                    </div>
                  ))}
                </div>
                {mealInput.selected && (
                  <div className="input-group">
                    <input className="inp" type="number" placeholder="섭취량(g)" value={mealInput.amount}
                      onChange={e => setMealInput(m => ({...m, amount:e.target.value}))} style={{maxWidth:120}} />
                    <button className="btn" onClick={addMeal}>추가</button>
                  </div>
                )}
                {mealInput.selected && (
                  <div style={{ fontSize:12, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.4)" }}>
                    {mealInput.selected.name} {mealInput.amount}g →&nbsp;
                    <span className="accent">{Math.round(mealInput.selected.cal * mealInput.amount/100)} kcal</span>
                    &nbsp; P {(mealInput.selected.p*mealInput.amount/100).toFixed(1)}g
                    &nbsp; C {(mealInput.selected.c*mealInput.amount/100).toFixed(1)}g
                    &nbsp; F {(mealInput.selected.f*mealInput.amount/100).toFixed(1)}g
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-title">오늘 식단 기록 · {todayCal} kcal</div>
                {todayMeals.length === 0
                  ? <div className="empty">기록된 식단이 없습니다</div>
                  : todayMeals.map(m => (
                    <div key={m.id} className="log-item">
                      <div>
                        <div className="log-name">{m.name}</div>
                        <div style={{ fontSize:11, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.35)", marginTop:2 }}>
                          P {m.p}g · C {m.c}g · F {m.f}g
                        </div>
                      </div>
                      <div className="log-info">
                        <span className="log-cal">{m.cal} kcal</span>
                        <button className="del-btn" onClick={() => removeMeal(m.id)}>×</button>
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}

          {/* WORKOUT */}
          {tab === "workout" && (
            <>
              <div className="card">
                <div className="card-title">운동 선택</div>
                <div className="food-list">
                  {WORKOUT_DB.map(w => (
                    <div key={w.name} className={`food-item ${workoutInput.selected?.name===w.name?"selected":""}`}
                      onClick={() => setWorkoutInput({ selected:w })}>
                      <div>
                        <span className="food-name">{w.name}</span>
                        <span className="chip" style={{ marginLeft:8 }}>{w.type}</span>
                      </div>
                      <span style={{ fontFamily:"'DM Mono',monospace", fontSize:12, color:"#FF6B6B" }}>-{w.cal} kcal</span>
                    </div>
                  ))}
                </div>
                <button className="btn" style={{ width:"100%", marginTop:10 }}
                  disabled={!workoutInput.selected} onClick={addWorkout}>
                  {workoutInput.selected ? `"${workoutInput.selected.name}" 기록` : "운동을 선택하세요"}
                </button>
              </div>

              <div className="card">
                <div className="card-title">오늘 운동 기록 · {todayBurn} kcal 소모</div>
                {todayWorkouts.length === 0
                  ? <div className="empty">기록된 운동이 없습니다</div>
                  : todayWorkouts.map(w => (
                    <div key={w.id} className="log-item">
                      <div>
                        <div className="log-name">{w.name}</div>
                        <span className="chip">{w.type}</span>
                      </div>
                      <div className="log-info">
                        <span style={{ fontFamily:"'DM Mono',monospace", fontSize:12, color:"#FF6B6B" }}>-{w.cal} kcal</span>
                        <button className="del-btn" onClick={() => removeWorkout(w.id)}>×</button>
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}

          {/* WEIGHT */}
          {tab === "weight" && (
            <>
              <div className="card">
                <div className="card-title">오늘 체중 기록</div>
                <div className="input-group">
                  <input className="inp" type="number" placeholder="체중 입력 (kg)" value={weightInput}
                    onChange={e => setWeightInput(e.target.value)} step="0.1" />
                  <button className="btn" onClick={addWeight} disabled={!weightInput}>기록</button>
                </div>
                {latestWeight && (
                  <div style={{ fontSize:12, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.4)" }}>
                    최근 기록: <span className="accent">{latestWeight} kg</span>
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-title">체중 변화 그래프</div>
                {data.weights.length < 2
                  ? <div className="empty">2개 이상의 체중을 기록하면 그래프가 표시됩니다</div>
                  : <canvas ref={canvasRef} width={600} height={260} />}
              </div>

              <div className="card">
                <div className="card-title">체중 기록 히스토리</div>
                {data.weights.length === 0
                  ? <div className="empty">기록 없음</div>
                  : [...data.weights].reverse().map(w => (
                    <div key={w.date} className="weight-row">
                      <span className="weight-date">{w.date}</span>
                      <span className="weight-val">{w.value} kg</span>
                    </div>
                  ))}
              </div>
            </>
          )}
        </div>

        {/* Camera / AI Scan Modal */}
        {showCamera && (
          <div className="camera-modal">
            <div className="camera-header">
              <div className="camera-title">
                {cameraMode === "live" && "📷 음식 촬영"}
                {cameraMode === "captured" && "✅ 촬영 완료"}
                {cameraMode === "analyzing" && "🤖 AI 분석 중..."}
                {cameraMode === "result" && "🍽️ 분석 결과"}
              </div>
              <button className="close-btn" onClick={closeCamera}>×</button>
            </div>

            <div className="camera-body">
              {cameraMode === "live" && (
                <>
                  <div className="video-frame">
                    <video ref={videoRef} autoPlay playsInline muted style={{ width:"100%", height:"100%", objectFit:"cover" }} />
                    <div className="scan-overlay">
                      <div className="scan-corner tl"/><div className="scan-corner tr"/>
                      <div className="scan-corner bl"/><div className="scan-corner br"/>
                      <div className="scan-line"/>
                    </div>
                  </div>
                  <div style={{ fontSize:12, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.4)", textAlign:"center" }}>
                    음식이 화면 안에 들어오도록 위치를 맞춰주세요
                  </div>
                </>
              )}

              {(cameraMode === "captured" || cameraMode === "analyzing") && capturedImage && (
                <>
                  <img className="captured-img" src={`data:image/jpeg;base64,${capturedImage}`} alt="촬영된 음식" />
                  {cameraMode === "analyzing" && (
                    <div className="analyzing-state">
                      <div className="spinner"/>
                      <div style={{ fontSize:14, fontWeight:600 }}>AI가 음식을 분석하고 있습니다...</div>
                      <div style={{ fontSize:11, fontFamily:"'DM Mono',monospace", color:"rgba(255,255,255,0.4)" }}>
                        음식 종류와 칼로리를 자동으로 계산합니다
                      </div>
                    </div>
                  )}
                </>
              )}

              {cameraMode === "result" && aiResult && (
                <>
                  {capturedImage && (
                    <img className="captured-img" src={`data:image/jpeg;base64,${capturedImage}`} alt="분석된 음식"
                      style={{ marginBottom:4 }} />
                  )}
                  <div className="ai-result">
                    <div className="result-summary">{aiResult.summary}</div>
                    {aiResult.foods?.length > 0 ? (
                      <>
                        {aiResult.foods.map((f, i) => (
                          <div key={i} className="result-food-item">
                            <div className="result-food-name">
                              {f.name}
                              <span style={{ fontSize:11, fontWeight:400, color:"rgba(255,255,255,0.45)", marginLeft:6, fontFamily:"'DM Mono',monospace" }}>
                                약 {f.amount}g
                              </span>
                            </div>
                            <div className="result-food-macros">
                              <span className="result-macro" style={{ color:"#00E5B0", fontWeight:600 }}>{f.cal} kcal</span>
                              <span className="result-macro">단백질 {f.p}g</span>
                              <span className="result-macro">탄수화물 {f.c}g</span>
                              <span className="result-macro">지방 {f.f}g</span>
                            </div>
                          </div>
                        ))}
                        <div className="result-total">
                          총 칼로리:&nbsp;
                          <span style={{ color:"#00E5B0", fontWeight:700, fontSize:16 }}>
                            {aiResult.foods.reduce((s, f) => s + f.cal, 0)} kcal
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="empty">음식을 인식하지 못했습니다. 다시 촬영해주세요.</div>
                    )}
                  </div>
                </>
              )}
            </div>

            <canvas ref={snapCanvasRef} style={{ display:"none" }} />

            <div className="camera-footer">
              {cameraMode === "live" && (
                <>
                  <label className="upload-label">
                    📁 갤러리
                    <input type="file" accept="image/*" style={{ display:"none" }} onChange={handleFileUpload} />
                  </label>
                  <button className="btn" style={{ flex:1 }} onClick={capturePhoto}>📷 촬영</button>
                </>
              )}
              {cameraMode === "captured" && (
                <>
                  <button className="btn btn-ghost" style={{ flex:1 }} onClick={() => { setCameraMode("live"); setCapturedImage(null); openCamera(); }}>
                    재촬영
                  </button>
                  <button className="btn" style={{ flex:2 }} onClick={analyzeFood}>🤖 AI 분석 시작</button>
                </>
              )}
              {cameraMode === "result" && (
                <>
                  <button className="btn btn-ghost" style={{ flex:1 }} onClick={() => { setCameraMode("idle"); setShowCamera(false); openCamera(); }}>
                    재촬영
                  </button>
                  <button className="btn" style={{ flex:2 }} onClick={addAiMeals}
                    disabled={!aiResult?.foods?.length}>
                    ✅ 식단에 추가
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Goal Modal */}
        {showGoalModal && (
          <div className="modal-overlay" onClick={() => setShowGoalModal(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <div className="modal-title">목표 설정</div>
              <div className="form-row">
                <label className="form-label">시작 체중 (kg)</label>
                <input className="inp" type="number" style={{width:"100%"}} value={goalInput.startWeight}
                  onChange={e => setGoalInput(g => ({...g, startWeight:e.target.value}))} placeholder="예: 80" />
              </div>
              <div className="form-row">
                <label className="form-label">목표 체중 (kg)</label>
                <input className="inp" type="number" style={{width:"100%"}} value={goalInput.weight}
                  onChange={e => setGoalInput(g => ({...g, weight:e.target.value}))} placeholder="예: 70" />
              </div>
              <div className="form-row">
                <label className="form-label">일일 목표 칼로리 (kcal)</label>
                <input className="inp" type="number" style={{width:"100%"}} value={goalInput.calories}
                  onChange={e => setGoalInput(g => ({...g, calories:e.target.value}))} placeholder="예: 1800" />
              </div>
              <div style={{ display:"flex", gap:10, marginTop:8 }}>
                <button className="btn btn-ghost" style={{flex:1}} onClick={() => setShowGoalModal(false)}>취소</button>
                <button className="btn" style={{flex:2}} onClick={saveGoal}>저장</button>
              </div>
            </div>
          </div>
        )}

        {/* Notification */}
        {notification && (
          <div className={`notif ${notification.type === "error" ? "error" : ""}`}>{notification.msg}</div>
        )}
      </div>
    </>
  );
}
