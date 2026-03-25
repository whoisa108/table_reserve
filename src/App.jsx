import React, { useState, useRef } from 'react';
import { Download, Square, Circle, MousePointer2, Plus } from 'lucide-react';

const GRID_SIZE = 20;
const TABLE_SIZE = 80;

// 12 個預設顏色 + 1 個灰色 (預留用途)
const COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308',
  '#84cc16', '#22c55e', '#10b981', '#14b8a6',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef',
  '#9ca3af'
];

export default function App() {
  const [tables, setTables] = useState([]);
  const [obstacles, setObstacles] = useState([]);
  const [mode, setMode] = useState('select'); // 'select', 'draw-obstacle'
  const [selectedColor, setSelectedColor] = useState(COLORS[9]); // 預設藍色
  const [tableCounter, setTableCounter] = useState(1);

  // 拖曳狀態管理
  const [draggingTable, setDraggingTable] = useState(null);
  const [draggingObstacle, setDraggingObstacle] = useState(null);
  const [drawingObstacle, setDrawingObstacle] = useState(null);
  const canvasRef = useRef(null);
  const dragStartPos = useRef({ x: 0, y: 0 }); // 用來區分是點擊還是拖曳

  // 網格貼齊函式
  const snapToGrid = (value) => Math.round(value / GRID_SIZE) * GRID_SIZE;

  // --- 碰撞偵測 ---
  const checkCollision = (rect, ignoreType = null, ignoreId = null) => {
    const isOverlap = (r1, r2) => {
      // 稍微加上內縮避免邊界剛好對齊時被判定為碰撞
      const inset = 1;
      return r1.x + inset < r2.x + r2.width - inset &&
             r1.x + r1.width - inset > r2.x + inset &&
             r1.y + inset < r2.y + r2.height - inset &&
             r1.y + r1.height - inset > r2.y + inset;
    };

    for (const t of tables) {
      if (ignoreType === 'table' && t.id === ignoreId) continue;
      const tableRect = { x: t.x, y: t.y, width: TABLE_SIZE, height: TABLE_SIZE };
      if (isOverlap(rect, tableRect)) return true;
    }

    for (const o of obstacles) {
      if (ignoreType === 'obstacle' && o.id === ignoreId) continue;
      if (isOverlap(rect, o)) return true;
    }

    return false;
  };

  // --- 桌子操作邏輯 ---
  const addTable = () => {
    let newX = snapToGrid(100);
    let newY = snapToGrid(100);
    
    // 尋找不碰撞的初始位置
    let maxAttempts = 100;
    while (checkCollision({ x: newX, y: newY, width: TABLE_SIZE, height: TABLE_SIZE }) && maxAttempts > 0) {
      newX += GRID_SIZE * 2;
      if (newX > 800) {
         newX = snapToGrid(100);
         newY += GRID_SIZE * 4;
      }
      maxAttempts--;
    }

    setTables([...tables, {
      id: tableCounter,
      x: newX,
      y: newY,
      seats: 0,
      color: selectedColor
    }]);
    setTableCounter(prev => prev + 1);
    setMode('select');
  };

  const updateTableSeats = (id, delta) => {
    setTables(tables.map(t => {
      if (t.id === id) {
        const newSeats = Math.max(0, Math.min(10, t.seats + delta));
        return { ...t, seats: newSeats };
      }
      return t;
    }));
  };

  // --- 滑鼠事件處理 (畫布與拖曳) ---
  const handlePointerDown = (e, targetType, targetId) => {
    if (e.button !== 0) return; // 確保只響應左鍵拖曳
    e.stopPropagation(); // 防止事件冒泡觸發 canvas 的 click

    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    dragStartPos.current = { x, y };

    if (mode === 'draw-obstacle' && targetType === 'canvas') {
      const snappedX = snapToGrid(x);
      const snappedY = snapToGrid(y);
      setDrawingObstacle({ startX: snappedX, startY: snappedY, currentX: snappedX, currentY: snappedY });
    } else if (mode === 'select') {
      if (targetType === 'table') {
        const table = tables.find(t => t.id === targetId);
        setDraggingTable({ id: targetId, offsetX: x - table.x, offsetY: y - table.y });
      } else if (targetType === 'obstacle') {
        const obs = obstacles.find(o => o.id === targetId);
        setDraggingObstacle({ id: targetId, offsetX: x - obs.x, offsetY: y - obs.y });
      }
    }
  };

  const handlePointerMove = (e) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (drawingObstacle) {
      setDrawingObstacle(prev => ({ ...prev, currentX: snapToGrid(x), currentY: snapToGrid(y) }));
    } else if (draggingTable) {
      const newX = snapToGrid(x - draggingTable.offsetX);
      const newY = snapToGrid(y - draggingTable.offsetY);
      const newRect = { x: newX, y: newY, width: TABLE_SIZE, height: TABLE_SIZE };
      
      if (!checkCollision(newRect, 'table', draggingTable.id)) {
        setTables(tables.map(t => t.id === draggingTable.id ? { ...t, x: newX, y: newY } : t));
      }
    } else if (draggingObstacle) {
      const newX = snapToGrid(x - draggingObstacle.offsetX);
      const newY = snapToGrid(y - draggingObstacle.offsetY);
      const obs = obstacles.find(o => o.id === draggingObstacle.id);
      
      if (obs) {
        const newRect = { x: newX, y: newY, width: obs.width, height: obs.height };
        if (!checkCollision(newRect, 'obstacle', draggingObstacle.id)) {
          setObstacles(obstacles.map(o => o.id === draggingObstacle.id ? { ...o, x: newX, y: newY } : o));
        }
      }
    }
  };

  const handlePointerUp = (e, targetType, targetId) => {
    if (drawingObstacle) {
      const { startX, startY, currentX, currentY } = drawingObstacle;
      const x = Math.min(startX, currentX);
      const y = Math.min(startY, currentY);
      const width = Math.abs(currentX - startX);
      const height = Math.abs(currentY - startY);

      if (width > 0 && height > 0) {
        const newRect = { x, y, width, height };
        if (!checkCollision(newRect)) {
          setObstacles([...obstacles, { id: `obs-${Date.now()}`, x, y, width, height }]);
        }
      }
      setDrawingObstacle(null);
    }

    if (draggingTable && targetType === 'table' && draggingTable.id === targetId) {
      const rect = canvasRef.current.getBoundingClientRect();
      const currentX = e.clientX - rect.left;
      const currentY = e.clientY - rect.top;
      const distance = Math.sqrt(Math.pow(currentX - dragStartPos.current.x, 2) + Math.pow(currentY - dragStartPos.current.y, 2));

      if (distance < 5) {
        updateTableSeats(targetId, 1);
      }
    }
    setDraggingTable(null);
    setDraggingObstacle(null);
  };

  // 匯出 JSON
  const handleExport = () => {
    const payload = { gridSize: GRID_SIZE, tables, obstacles };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "venue-layout.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 font-sans overflow-hidden">
      {/* 頂部導航列 */}
      <header className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between shadow-sm z-30 relative">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md">
            TR
          </div>
          <h1 className="text-xl font-bold text-gray-800 tracking-tight">TableReserve</h1>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all shadow-sm text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            <Download size={16} /> Export Layout
          </button>
        </div>
      </header>

      <div className="flex flex-1 relative overflow-hidden">
        {/* 側邊工具列 (懸浮設計) */}
        <aside className="absolute left-6 top-6 w-72 bg-white rounded-2xl shadow-xl shadow-gray-200/50 border border-gray-100 p-5 flex flex-col gap-6 z-20">
          <div>
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Tools</h2>
            <div className="flex flex-col gap-2">
              <button
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 ${mode === 'select' ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm' : 'border-transparent text-gray-600 hover:bg-gray-50'}`}
                onClick={() => setMode('select')}
              >
                <MousePointer2 size={18} className={mode === 'select' ? 'text-indigo-600' : 'text-gray-400'} />
                <span className="font-medium text-sm">Select & Move</span>
              </button>
              <button
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 ${mode === 'draw-obstacle' ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm' : 'border-transparent text-gray-600 hover:bg-gray-50'}`}
                onClick={() => setMode('draw-obstacle')}
              >
                <Square size={18} className={mode === 'draw-obstacle' ? 'text-indigo-600' : 'text-gray-400'} />
                <span className="font-medium text-sm">Draw Walkway / Obstacle</span>
              </button>
            </div>
          </div>

          {/* 顏色選擇器與新增桌子按鈕 (僅在 select 模式顯示) */}
          <div className={`transition-all duration-300 overflow-hidden ${mode === 'select' ? 'opacity-100 max-h-64' : 'opacity-0 max-h-0'}`}>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Table Settings</h3>
            <div className="grid grid-cols-6 gap-2 mb-4">
              {COLORS.map(color => (
                <button
                  key={color}
                  className={`w-8 h-8 rounded-full transition-all focus:outline-none ${selectedColor === color ? 'ring-2 ring-offset-2 ring-gray-800 scale-110 shadow-md' : 'hover:scale-110'}`}
                  style={{ backgroundColor: color }}
                  onClick={() => setSelectedColor(color)}
                />
              ))}
            </div>
            <button
              onClick={addTable}
              className="w-full flex items-center justify-center gap-2 bg-gray-900 text-white py-3 rounded-xl hover:bg-gray-800 hover:shadow-lg hover:-translate-y-0.5 transition-all text-sm font-medium"
            >
              <Plus size={16} /> Add Table
            </button>
          </div>

          <div className="mt-auto pt-4 border-t border-gray-100">
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Instructions</h2>
            <ul className="text-xs text-gray-500 space-y-2 leading-relaxed">
              <li className="flex items-start gap-2"><div className="w-1.5 h-1.5 rounded-full bg-gray-300 mt-1.5 shrink-0"/> Click table to add seats</li>
              <li className="flex items-start gap-2"><div className="w-1.5 h-1.5 rounded-full bg-gray-300 mt-1.5 shrink-0"/> Right-click table to remove seats</li>
              <li className="flex items-start gap-2"><div className="w-1.5 h-1.5 rounded-full bg-gray-300 mt-1.5 shrink-0"/> Drag objects to move them</li>
            </ul>
          </div>
        </aside>

        {/* 畫布區域 */}
        <main
          className={`flex-1 relative bg-slate-50 ${mode === 'draw-obstacle' ? 'cursor-crosshair' : 'cursor-default'}`}
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => handlePointerUp(e, 'canvas')}
          onPointerLeave={(e) => handlePointerUp(e, 'canvas')}
          onPointerDown={(e) => handlePointerDown(e, 'canvas')}
          style={{
            backgroundImage: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
            backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
            backgroundPosition: '0 0'
          }}
        >
          {/* 渲染障礙物 */}
          {obstacles.map(obs => (
            <div
              key={obs.id}
              className={`absolute flex items-center justify-center text-white text-xs font-semibold rounded-md shadow-sm transition-shadow ${draggingObstacle?.id === obs.id ? 'z-20 shadow-xl opacity-90 scale-[1.02] cursor-grabbing' : 'z-10 opacity-80 cursor-grab hover:opacity-100'} ${mode !== 'select' && 'pointer-events-none'}`}
              style={{
                left: obs.x, top: obs.y, width: obs.width, height: obs.height,
                background: 'repeating-linear-gradient(45deg, #475569, #475569 10px, #334155 10px, #334155 20px)',
                border: '2px solid #1e293b'
              }}
              onPointerDown={(e) => {
                if (mode === 'select') handlePointerDown(e, 'obstacle', obs.id);
              }}
              onPointerUp={(e) => {
                if (mode === 'select') handlePointerUp(e, 'obstacle', obs.id);
              }}
            >
              <div className="bg-slate-800/80 px-2 py-1 rounded backdrop-blur-sm pointer-events-none">Walkway/Obstacle</div>
            </div>
          ))}

          {/* 渲染繪製中的障礙物 */}
          {drawingObstacle && (() => {
            const x = Math.min(drawingObstacle.startX, drawingObstacle.currentX);
            const y = Math.min(drawingObstacle.startY, drawingObstacle.currentY);
            const width = Math.abs(drawingObstacle.currentX - drawingObstacle.startX);
            const height = Math.abs(drawingObstacle.currentY - drawingObstacle.startY);
            const isInvalid = checkCollision({ x, y, width, height });

            return (
              <div
                className={`absolute border-2 pointer-events-none rounded-sm backdrop-blur-sm transition-colors ${isInvalid ? 'bg-red-500/40 border-red-500' : 'bg-slate-400/50 border-slate-500 border-dashed'}`}
                style={{ left: x, top: y, width, height }}
              >
                {isInvalid && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-red-600/90 text-white text-xs font-bold px-2 py-1 rounded shadow-md whitespace-nowrap">Invalid placement</div>}
              </div>
            );
          })()}

          {/* 渲染桌子 */}
          {tables.map(table => (
            <div
              key={table.id}
              className={`absolute flex flex-col items-center justify-center rounded-full bg-white select-none transition-shadow ${draggingTable?.id === table.id ? 'z-20 shadow-2xl scale-105 cursor-grabbing ring-4 ring-indigo-500/30' : 'z-10 shadow-md hover:shadow-lg hover:scale-[1.02] cursor-grab'}`}
              style={{
                left: table.x, top: table.y,
                width: TABLE_SIZE, height: TABLE_SIZE,
                border: `4px solid ${table.color}`,
              }}
              onPointerDown={(e) => {
                if (mode === 'select') handlePointerDown(e, 'table', table.id);
              }}
              onPointerUp={(e) => {
                if (mode === 'select') handlePointerUp(e, 'table', table.id);
              }}
              onContextMenu={(e) => {
                e.preventDefault(); // 阻止瀏覽器預設右鍵選單
                if (mode === 'select') updateTableSeats(table.id, -1);
              }}
            >
              <span className="font-extrabold text-gray-800 mb-0.5 z-10 text-lg leading-none">{table.id}</span>
              <span className="text-[10px] font-bold text-gray-500 z-10 uppercase tracking-wider bg-white/80 px-1 rounded-full">{table.seats}/10</span>

              {/* 半月圓餅圖 SVG (利用 stroke-dasharray 計算比例) */}
              <svg className="absolute bottom-0 w-full h-1/2 pointer-events-none overflow-hidden rounded-b-full opacity-30" viewBox="0 0 100 50">
                <path
                  d="M 15 40 A 35 35 0 0 1 85 40"
                  fill="none"
                  stroke={table.color}
                  strokeWidth="20"
                  strokeDasharray="110"
                  strokeDashoffset={110 - (table.seats / 10) * 110}
                  className="transition-all duration-300 ease-in-out"
                />
              </svg>
            </div>
          ))}
        </main>
      </div>
    </div>
  );
}