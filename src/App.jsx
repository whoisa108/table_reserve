import React, { useState, useRef, useEffect } from 'react';
import { Download, Square, MousePointer2, X, Hash, ZoomIn, ZoomOut, Maximize, ArrowRight, ArrowDown, Trash2 } from 'lucide-react';

const GRID_SIZE = 20;
const TABLE_SIZE = 80;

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

  // 攝影機與畫布控制
  const [camera, setCamera] = useState({ x: 0, y: 0, zoom: 1 });
  const [isPanning, setIsPanning] = useState(false);
  const canvasRef = useRef(null);

  // 拖曳與編輯狀態管理
  const [draggingTable, setDraggingTable] = useState(null);
  const [draggingObstacle, setDraggingObstacle] = useState(null);
  const [drawingObstacle, setDrawingObstacle] = useState(null);
  const [resizingObstacle, setResizingObstacle] = useState(null); // { id, startX, startY, startW, startH, currentW, currentH }
  const [selectedObject, setSelectedObject] = useState(null); // { type, id }
  
  // 自動編號狀態
  const [autoNumberMode, setAutoNumberMode] = useState('horizontal'); // 'horizontal' | 'vertical'
  
  // 網格貼齊函式
  const snapToGrid = (value) => Math.round(value / GRID_SIZE) * GRID_SIZE;

  // 轉換螢幕座標到畫布內座標
  const getCanvasCoords = (clientX, clientY) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    const screenX = clientX - rect.left;
    const screenY = clientY - rect.top;
    return {
      x: (screenX - camera.x) / camera.zoom,
      y: (screenY - camera.y) / camera.zoom
    };
  };

  // 碰撞偵測
  const checkCollision = (rect, ignoreType = null, ignoreId = null) => {
    const isOverlap = (r1, r2) => {
      const inset = 1; // 加上內縮避免邊界剛好對齊被判定為碰撞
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

  // --- 畫布縮放效果 ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e) => {
      e.preventDefault(); // 阻止系統網頁捲動
      if (e.ctrlKey || e.metaKey) {
        // Zooming
        const zoomFactor = e.deltaY * -0.002;
        setCamera(prev => {
          const newZoom = Math.max(0.1, Math.min(prev.zoom * (1 + zoomFactor), 4));
          const rect = canvas.getBoundingClientRect();
          const pointerX = e.clientX - rect.left;
          const pointerY = e.clientY - rect.top;
          
          const unscaledX = (pointerX - prev.x) / prev.zoom;
          const unscaledY = (pointerY - prev.y) / prev.zoom;
          
          return {
            x: pointerX - unscaledX * newZoom,
            y: pointerY - unscaledY * newZoom,
            zoom: newZoom
          };
        });
      } else {
        // Panning via wheel
        setCamera(prev => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY
        }));
      }
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  const handleZoomIn = () => setCamera(p => ({ ...p, zoom: Math.min(4, p.zoom * 1.2) }));
  const handleZoomOut = () => setCamera(p => ({ ...p, zoom: Math.max(0.1, p.zoom / 1.2) }));
  const handleResetZoom = () => setCamera({ x: 0, y: 0, zoom: 1 });

  // --- 自動編號切換 ---
  const handleAutoNumber = () => {
    let sorted;
    if (autoNumberMode === 'horizontal') {
      // 橫向: 容錯 40px，先比較 Y 再比較 X
      sorted = [...tables].sort((a, b) => {
        if (Math.abs(a.y - b.y) > 40) return a.y - b.y;
        return a.x - b.x;
      });
      setAutoNumberMode('vertical');
    } else {
      // 縱向: 容錯 40px，先比較 X 再比較 Y
      sorted = [...tables].sort((a, b) => {
        if (Math.abs(a.x - b.x) > 40) return a.x - b.x;
        return a.y - b.y;
      });
      setAutoNumberMode('horizontal');
    }

    const newTables = tables.map(t => {
      const idx = sorted.findIndex(st => st.id === t.id);
      return { ...t, label: String(idx + 1) };
    });
    setTables(newTables);
  };

  // --- 清除所有桌名 ---
  const handleClearNames = () => {
    if (window.confirm("確定要清除所有的桌次編號與名稱嗎？(包含主桌也會被清除)")) {
      setTables(tables.map(t => ({ ...t, label: "" })));
    }
  };

  // --- 左側拖曳新增桌子 ---
  const handleCanvasDragOver = (e) => e.preventDefault();
  const handleCanvasDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.getData('type') === 'new-table') {
      const { x, y } = getCanvasCoords(e.clientX, e.clientY);
      let newX = snapToGrid(x - TABLE_SIZE / 2);
      let newY = snapToGrid(y - TABLE_SIZE / 2);

      let maxAttempts = 10;
      while (checkCollision({ x: newX, y: newY, width: TABLE_SIZE, height: TABLE_SIZE }) && maxAttempts > 0) {
        newX += GRID_SIZE;
        newY += GRID_SIZE;
        newX = snapToGrid(newX);
        newY = snapToGrid(newY);
        maxAttempts--;
      }

      const newId = `t-${Date.now()}`;
      setTables([...tables, {
        id: newId,
        label: "", 
        x: newX,
        y: newY,
        seats: 0,
        color: selectedColor,
        isMainTable: false
      }]);
      setSelectedObject({ type: 'table', id: newId });
      setMode('select');
    }
  };

  // --- 畫布與物件事件 (滑鼠/觸控) ---
  const handlePointerDown = (e, targetType, targetId) => {
    e.stopPropagation();

    // 中鍵觸發平移
    if (e.button === 1) {
      setIsPanning(true);
      return;
    }
    
    if (e.button !== 0) return; 

    // 選取邏輯
    if (targetType === 'canvas') {
      setSelectedObject(null);
    } else if (targetType !== 'resize-obstacle') {
      setSelectedObject({ type: targetType, id: targetId });
    }

    const { x, y } = getCanvasCoords(e.clientX, e.clientY);

    // 操作模式判斷
    if (targetType === 'resize-obstacle') {
      const obs = obstacles.find(o => o.id === targetId);
      if (obs) {
        setResizingObstacle({
          id: targetId,
          startX: x,
          startY: y,
          startW: obs.width,
          startH: obs.height,
          currentW: obs.width,
          currentH: obs.height
        });
      }
      return;
    } else if (mode === 'draw-obstacle' && targetType === 'canvas') {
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
    if (isPanning) {
      setCamera(prev => ({
        ...prev,
        x: prev.x + e.movementX,
        y: prev.y + e.movementY
      }));
      return;
    }

    const { x, y } = getCanvasCoords(e.clientX, e.clientY);

    if (resizingObstacle) {
      const deltaX = x - resizingObstacle.startX;
      const deltaY = y - resizingObstacle.startY;
      const newW = Math.max(GRID_SIZE, snapToGrid(resizingObstacle.startW + deltaX));
      const newH = Math.max(GRID_SIZE, snapToGrid(resizingObstacle.startH + deltaY));
      
      setResizingObstacle(prev => ({
        ...prev,
        currentW: newW,
        currentH: newH
      }));
    } else if (drawingObstacle) {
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

  const handlePointerUp = (e) => {
    if (isPanning) {
      setIsPanning(false);
      return;
    }

    if (resizingObstacle) {
      const obs = obstacles.find(o => o.id === resizingObstacle.id);
      if (obs && resizingObstacle.currentW && resizingObstacle.currentH) {
        const width = resizingObstacle.currentW;
        const height = resizingObstacle.currentH;
        // Check collision on release
        const isInvalid = checkCollision({ x: obs.x, y: obs.y, width, height }, 'obstacle', obs.id);
        if (!isInvalid) {
          updateObstacle(obs.id, { width, height });
        }
      }
      setResizingObstacle(null);
    } else if (drawingObstacle) {
      const { startX, startY, currentX, currentY } = drawingObstacle;
      const x = Math.min(startX, currentX);
      const y = Math.min(startY, currentY);
      const width = Math.abs(currentX - startX);
      const height = Math.abs(currentY - startY);

      if (width > 0 && height > 0) {
        const newRect = { x, y, width, height };
        if (!checkCollision(newRect)) {
          const newId = `obs-${Date.now()}`;
          setObstacles([...obstacles, { id: newId, label: 'Walkway / Obstacle', x, y, width, height }]);
          setSelectedObject({ type: 'obstacle', id: newId });
          setMode('select');
        }
      }
      setDrawingObstacle(null);
    }
    setDraggingTable(null);
    setDraggingObstacle(null);
  };

  const updateTable = (id, data) => setTables(tables.map(t => t.id === id ? { ...t, ...data } : t));
  const updateObstacle = (id, data) => setObstacles(obstacles.map(o => o.id === id ? { ...o, ...data } : o));

  const deleteSelected = () => {
    if (!selectedObject) return;
    if (selectedObject.type === 'table') setTables(tables.filter(t => t.id !== selectedObject.id));
    if (selectedObject.type === 'obstacle') setObstacles(obstacles.filter(o => o.id !== selectedObject.id));
    setSelectedObject(null);
  }

  // 匯出 JSON
  const handleExport = () => {
    if (tables.length === 0 && obstacles.length === 0) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    tables.forEach(t => {
      minX = Math.min(minX, t.x); minY = Math.min(minY, t.y);
      maxX = Math.max(maxX, t.x + TABLE_SIZE); maxY = Math.max(maxY, t.y + TABLE_SIZE);
    });
    obstacles.forEach(o => {
      minX = Math.min(minX, o.x); minY = Math.min(minY, o.y);
      maxX = Math.max(maxX, o.x + o.width); maxY = Math.max(maxY, o.y + o.height);
    });

    const pad = GRID_SIZE * 2;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;

    const exportTables = tables.map(t => ({ ...t, x: t.x - minX, y: t.y - minY }));
    const exportObstacles = obstacles.map(o => ({ ...o, x: o.x - minX, y: o.y - minY }));

    const payload = { 
      gridSize: GRID_SIZE, 
      width: maxX - minX, 
      height: maxY - minY,
      tables: exportTables, 
      obstacles: exportObstacles 
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "venue-layout.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  // Minimap 計算
  const renderMinimap = () => {
    if (tables.length === 0 && obstacles.length === 0) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    tables.forEach(t => { minX = Math.min(minX, t.x); minY = Math.min(minY, t.y); maxX = Math.max(maxX, t.x + TABLE_SIZE); maxY = Math.max(maxY, t.y + TABLE_SIZE); });
    obstacles.forEach(o => { minX = Math.min(minX, o.x); minY = Math.min(minY, o.y); maxX = Math.max(maxX, o.x + o.width); maxY = Math.max(maxY, o.y + o.height); });
    
    // 將中心定位在 Minimap 畫布，依比例縮放
    const mapW = 150, mapH = 100;
    const contentW = Math.max(maxX - minX, 1);
    const contentH = Math.max(maxY - minY, 1);
    const scale = Math.min(mapW / contentW, mapH / contentH) * 0.9; 
    
    const offsetX = (mapW - contentW * scale) / 2 - minX * scale;
    const offsetY = (mapH - contentH * scale) / 2 - minY * scale;

    return (
      <div className="absolute bottom-6 right-6 w-[150px] h-[100px] bg-white border border-gray-200 shadow-xl rounded-lg overflow-hidden pointer-events-none z-30 opacity-80 backdrop-blur">
        {obstacles.map(o => (
           <div key={`mm-${o.id}`} className="absolute bg-gray-400"
                style={{ left: o.x * scale + offsetX, top: o.y * scale + offsetY, width: o.width * scale, height: o.height * scale }} />
        ))}
        {tables.map(t => (
           <div key={`mm-${t.id}`} className="absolute rounded-full"
                style={{ left: t.x * scale + offsetX, top: t.y * scale + offsetY, width: TABLE_SIZE * scale, height: TABLE_SIZE * scale, backgroundColor: t.color }} />
        ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 font-sans overflow-hidden">
      {/* 頂部導航列 (懸浮橫桿) */}
      <header className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between shadow-sm z-30 relative shrink-0">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md">TR</div>
            <h1 className="text-xl font-bold text-gray-800 tracking-tight">TableReserve</h1>
          </div>
          <div className="h-6 w-px bg-gray-300 mx-1" />
          
          {/* 自動編號按鈕 (包含水平/垂直狀態) */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleAutoNumber}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition font-medium text-sm"
              title="Click to re-number and toggle direction"
            >
              <Hash size={16} /> 
              Auto-Number
              {autoNumberMode === 'horizontal' ? <ArrowRight size={14}/> : <ArrowDown size={14}/>}
            </button>
            <button
              onClick={handleClearNames}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition font-medium text-sm ml-1"
            >
              <Trash2 size={16} /> Clear Names
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button title="Zoom Out" onClick={handleZoomOut} className="p-2 rounded-lg hover:bg-gray-100"><ZoomOut size={18} /></button>
          <span className="text-xs font-semibold text-gray-500 w-12 text-center">{Math.round(camera.zoom * 100)}%</span>
          <button title="Zoom In" onClick={handleZoomIn} className="p-2 rounded-lg hover:bg-gray-100"><ZoomIn size={18} /></button>
          <button title="Reset View" onClick={handleResetZoom} className="p-2 rounded-lg hover:bg-gray-100 mr-2"><Maximize size={18} /></button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 bg-gray-900 text-white px-4 py-2 rounded-xl border border-transparent hover:bg-gray-800 transition-all shadow text-sm font-medium"
          >
            <Download size={16} /> Export JSON
          </button>
        </div>
      </header>

      <div className="flex flex-1 relative overflow-hidden">
        
        {/* 左側工具面板 */}
        <aside className="absolute left-6 top-6 w-56 bg-white/80 backdrop-blur-md rounded-2xl shadow-xl shadow-gray-200/50 border border-white/50 p-4 flex flex-col gap-6 z-20">
          <div>
            <h2 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Modes</h2>
            <div className="flex flex-col gap-2">
              <button
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 focus:outline-none ${mode === 'select' ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm' : 'border-transparent text-gray-600 hover:bg-gray-50'}`}
                onClick={() => setMode('select')}
              >
                <MousePointer2 size={16} />
                <span className="font-semibold text-sm">Select / Move</span>
              </button>
              <button
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 focus:outline-none ${mode === 'draw-obstacle' ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm' : 'border-transparent text-gray-600 hover:bg-gray-50'}`}
                onClick={() => setMode('draw-obstacle')}
              >
                <Square size={16} />
                <span className="font-semibold text-sm">Draw Obstacle</span>
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Add Table</h2>
            <p className="text-[11px] text-gray-500 mb-4 leading-relaxed">Drag the table shape below onto the canvas to spawn a new table.</p>
            <div className="flex justify-center items-center py-4 bg-gray-50/50 rounded-xl border border-gray-100 shadow-inner">
              <div 
                draggable
                onDragStart={(e) => {
                  setMode('select');
                  e.dataTransfer.setData('type', 'new-table');
                }}
                className="rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-105 transition-transform shadow-sm"
                style={{ width: 60, height: 60, border: `4px solid ${selectedColor}`, backgroundColor: 'white' }}
              >
                <span className="text-[10px] text-gray-400 font-bold">Drag Me</span>
              </div>
            </div>
          </div>
        </aside>

        {/* 右側屬性編輯面板 */}
        {selectedObject && (
          <aside className="absolute right-6 top-6 w-72 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-gray-200/50 p-5 flex flex-col gap-5 z-20 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="flex justify-between items-center pb-2 border-b border-gray-100">
              <h2 className="text-sm font-extrabold text-gray-800 tracking-tight">Properties</h2>
              <button onClick={() => setSelectedObject(null)} className="text-gray-400 hover:text-gray-700 p-1 rounded-md hover:bg-gray-100 transition"><X size={16}/></button>
            </div>
            
            {/* Table Properties */}
            {selectedObject.type === 'table' && (() => {
              const table = tables.find(t => t.id === selectedObject.id);
              if (!table) return null;
              return (
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">Table Number / Name</label>
                    <input 
                      value={table.label || ""}
                      onChange={(e) => updateTable(table.id, { label: e.target.value })}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all shadow-sm font-semibold text-gray-800"
                      placeholder="e.g. 01"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">Occupancy (Seats)</label>
                    <div className="flex items-center gap-3">
                      <button onClick={() => updateTable(table.id, { seats: Math.max(0, table.seats - 1) })} className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 font-bold hover:bg-gray-200">-</button>
                      <span className="flex-1 text-center font-bold text-gray-800">{table.seats} / 10</span>
                      <button onClick={() => updateTable(table.id, { seats: Math.min(10, table.seats + 1) })} className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 font-bold hover:bg-gray-200">+</button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-xl border border-yellow-100/50">
                    <label htmlFor="isMainTable" className="text-sm font-bold text-yellow-800 cursor-pointer select-none">Mark as Main Table</label>
                    <input 
                      type="checkbox" 
                      id="isMainTable"
                      checked={table.isMainTable}
                      onChange={(e) => updateTable(table.id, { isMainTable: e.target.checked })}
                      className="w-4 h-4 text-yellow-600 rounded focus:ring-yellow-500 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block">Table Color Theme</label>
                    <div className="grid grid-cols-6 gap-2">
                      {COLORS.map(c => (
                        <button
                          key={c}
                          className={`w-7 h-7 rounded-full shadow-sm transition-transform ${table.color === c ? 'ring-2 ring-offset-2 ring-gray-800 scale-110' : 'hover:scale-110'}`}
                          style={{ backgroundColor: c }}
                          onClick={() => {
                            updateTable(table.id, { color: c });
                            setSelectedColor(c); // Update global archetype color
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Obstacle Properties */}
            {selectedObject.type === 'obstacle' && (() => {
              const obs = obstacles.find(o => o.id === selectedObject.id);
              if (!obs) return null;
              return (
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">Obstacle Label</label>
                    <input 
                      value={obs.label || ""}
                      onChange={(e) => updateObstacle(obs.id, { label: e.target.value })}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all shadow-sm font-semibold text-gray-800"
                      placeholder="e.g. Walkway, Stage"
                    />
                  </div>
                  <p className="text-[11px] text-gray-500">Hint: You can resize this obstacle by pulling its bottom-right corner when selected.</p>
                </div>
              );
            })()}

            <div className="pt-2 border-t border-gray-100 mt-2">
              <button 
                onClick={deleteSelected}
                className="w-full py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg font-bold text-sm transition"
              >
                Delete Selected
              </button>
            </div>
          </aside>
        )}

        {/* 畫布區域 */}
        <main
          className={`flex-1 relative ${isPanning ? 'cursor-grabbing' : mode === 'draw-obstacle' ? 'cursor-crosshair' : 'cursor-grab'} focus:outline-none`}
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onPointerDown={(e) => handlePointerDown(e, 'canvas')}
          onDragOver={handleCanvasDragOver}
          onDrop={handleCanvasDrop}
          tabIndex={0}
        >
          {/* 無限畫布層 */}
          <div 
            className="absolute inset-0 origin-top-left pointer-events-none"
            style={{ 
              transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
              backgroundImage: 'radial-gradient(circle, #cbd5e1 1.5px, transparent 1.5px)',
              backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
              backgroundPosition: '0 0',
              // 給一個大的背景
              width: '1000vw', height: '1000vh', left: '-500vw', top: '-500vh'
            }}
          />

          <div
            className="absolute origin-top-left"
            style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }}
          >
            {/* 渲染障礙物 */}
            {obstacles.map(obs => {
              const isSelected = selectedObject?.id === obs.id;
              // 當前是否正在被改變大小中？若是的話原先的障礙物可以隱藏？不，不隱藏，由預覽層顯示更改
              return (
                <div
                  key={obs.id}
                  className={`absolute flex items-center justify-center text-white text-xs font-semibold rounded shadow-sm transition-all ${draggingObstacle?.id === obs.id ? 'z-20 opacity-90 scale-[1.02] shadow-xl' : 'z-10 opacity-85 hover:opacity-100'} ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 border-indigo-500' : 'border-[#1e293b]'}`}
                  style={{
                    left: obs.x, top: obs.y, width: obs.width, height: obs.height,
                    background: 'repeating-linear-gradient(45deg, #475569, #475569 10px, #334155 10px, #334155 20px)',
                    borderWidth: '2px',
                    borderStyle: 'solid'
                  }}
                  onPointerDown={(e) => {
                    if (mode === 'select') handlePointerDown(e, 'obstacle', obs.id);
                  }}
                >
                  <div className="bg-slate-800/80 px-2 py-1 rounded backdrop-blur-sm shadow pointer-events-none select-none max-w-full overflow-hidden text-ellipsis whitespace-nowrap">
                    {obs.label || 'Walkway / Obstacle'}
                  </div>
                  
                  {/* Resize Handle (針對被選取的障礙物) */}
                  {isSelected && mode === 'select' && (
                    <div 
                      className="absolute right-0 bottom-0 w-3.5 h-3.5 bg-white border border-indigo-500 cursor-se-resize translate-x-[40%] translate-y-[40%] rounded-sm shadow-md z-30 pointer-events-auto"
                      onPointerDown={(e) => handlePointerDown(e, 'resize-obstacle', obs.id)}
                    />
                  )}
                </div>
              );
            })}

            {/* 渲染正在改變尺寸的預覽框 */}
            {resizingObstacle && resizingObstacle.currentW && (() => {
              const obs = obstacles.find(o => o.id === resizingObstacle.id);
              if (!obs) return null;
              const width = resizingObstacle.currentW;
              const height = resizingObstacle.currentH;
              const isInvalid = checkCollision({ x: obs.x, y: obs.y, width, height }, 'obstacle', obs.id);

              return (
                <div
                  className={`absolute border-2 pointer-events-none rounded sm backdrop-blur-sm transition-colors z-50 flex items-center justify-center ${isInvalid ? 'bg-red-500/40 border-red-500' : 'bg-blue-400/30 border-blue-500 border-dashed'}`}
                  style={{ left: obs.x, top: obs.y, width, height }}
                >
                  {isInvalid ? (
                    <div className="bg-red-600/90 text-white text-[10px] font-bold px-2 py-1 flex flex-col items-center rounded shadow-md whitespace-nowrap"><span className="opacity-75">Overlap Detected</span><span>{width} x {height}</span></div>
                  ) : (
                    <div className="bg-blue-600/90 text-white text-[10px] font-bold px-2 py-1 rounded shadow-md whitespace-nowrap">{width} x {height}</div>
                  )}
                </div>
              );
            })()}

            {/* 渲染繪製中的新障礙物 */}
            {drawingObstacle && (() => {
              const x = Math.min(drawingObstacle.startX, drawingObstacle.currentX);
              const y = Math.min(drawingObstacle.startY, drawingObstacle.currentY);
              const width = Math.abs(drawingObstacle.currentX - drawingObstacle.startX);
              const height = Math.abs(drawingObstacle.currentY - drawingObstacle.startY);
              const isInvalid = checkCollision({ x, y, width, height });

              return (
                <div
                  className={`absolute border-2 pointer-events-none rounded sm backdrop-blur-sm transition-colors z-30 ${isInvalid ? 'bg-red-500/40 border-red-500' : 'bg-slate-400/50 border-slate-500 border-dashed'}`}
                  style={{ left: x, top: y, width, height }}
                >
                  {isInvalid && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-red-600/90 text-white text-[10px] font-bold px-2 py-1 rounded shadow-md whitespace-nowrap">Overlap Detected</div>}
                </div>
              );
            })()}

            {/* 渲染桌子 */}
            {tables.map(table => {
              const isSelected = selectedObject?.id === table.id;
              const isMain = table.isMainTable;
              const fillPercent = (table.seats / 10) * 100;
              
              return (
                <div
                  key={table.id}
                  className={`absolute flex flex-col items-center justify-center rounded-full bg-white select-none transition-shadow ${draggingTable?.id === table.id ? 'z-20 shadow-2xl scale-105 ring-4 ring-indigo-500/30' : 'z-10 shadow-md hover:shadow-lg'}`}
                  style={{
                    left: table.x, top: table.y,
                    width: TABLE_SIZE, height: TABLE_SIZE,
                    border: `4px solid ${isMain ? '#fbbf24' : table.color}`,
                    boxShadow: isMain ? '0 0 15px rgba(251,191,36,0.6)' : (isSelected ? '0 0 0 4px rgba(99,102,241,0.3)' : ''),
                  }}
                  onPointerDown={(e) => {
                    if (mode === 'select') handlePointerDown(e, 'table', table.id);
                  }}
                >
                  {/* 水位填充 UI */}
                  <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
                     <div 
                       className="absolute bottom-0 w-full transition-all duration-300 ease-out"
                       style={{ 
                         height: `${fillPercent}%`, 
                         backgroundColor: table.color,
                         opacity: 0.25
                       }}
                     />
                  </div>

                  {/* 桌號與人數 標籤 */}
                  <div className="relative z-10 flex flex-col items-center pointer-events-none">
                    <span className="font-extrabold text-gray-800 text-lg leading-tight tracking-tight shadow-white drop-shadow-md">
                      {table.label || ' '}
                    </span>
                    <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest bg-white/70 backdrop-blur-sm px-1.5 py-0.5 rounded-full mt-0.5 shadow-sm border border-white">
                      {table.seats}/10
                    </span>
                  </div>
                  
                  {isMain && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-yellow-400 text-yellow-900 text-[9px] font-black px-2 py-0.5 rounded-full shadow-md whitespace-nowrap border border-yellow-300 pointer-events-none z-20">
                      MAIN
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </main>
        
        {/* Render Minimap */}
        {renderMinimap()}

      </div>
    </div>
  );
}