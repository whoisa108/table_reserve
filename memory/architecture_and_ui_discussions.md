# Memory Log: Architecture & UI Discussions (2026-03-25)

## 📌 背景 (Context)
本次對話聚焦於將 `TableReserve` 元件從「單純的繪圖畫布」升級為「具備 Premium Web App 水準的會場排版應用」。我們不僅完成了互動層面的深度打磨，也為未來元件的規模化與 AI 接手開發，制定了嚴謹的架構與技術決策。

---

## 🚀 核心功能與互動設計回顧 (Feature & UX Implementations)

### 1. 無限畫布系統 (Infinite Canvas & Camera)
*   拋棄傳統固定尺寸畫布，導入 `camera` (`x, y, zoom`) 概念。
*   支援滑鼠中鍵平移 (Pan) 與 `Ctrl+滾輪` 縮放 (Zoom)，計算邏輯皆基於滑鼠指標位置。
*   實作了右下角自動縮放的**微縮圖 (Minimap)**，幫助使用者在無限空間中定位。
*   **匯出最佳化**：匯出 JSON 時，不再盲目匯出絕對座標，而是聰明地計算所有物件的 Bounding Box，並以此邊界向外擴展 `2 * GRID_SIZE` 的裁切空間。

### 2. 物件互動與防撞機制 (Smart Interactions & Collisions)
*   **拖曳新增 (Drag & Drop)**：捨棄傳統按鈕，改為從左側面板將「預設桌子範本 (Archetype)」拖曳至畫布上。
*   **防撞縮放 (Obstacle Resizing)**：障礙物右下角具備縮放把手 (`cursor-se-resize`)。拖拉時會出現半透明預覽框 (顯示當前寬高 `W x H`)，若碰到其他物件，預覽框即時轉紅並提示 `Overlap Detected`，放開滑鼠即安全退回原狀 (Plan B 決策)。
*   **AABB 碰撞極限**：統一採用包含 1px 內縮 (inset) 的防撞函式，解決邊緣精準對齊的誤判問題。

### 3. 精緻視覺語彙 (Aesthetics & Data Visualization)
*   **UI 風格**：採用現代化 SaaS 質感，深度結合 Tailwind CSS 的毛玻璃 (`backdrop-blur`)、圓潤角 (`rounded-2xl`) 與層次陰影 (`shadow-xl`)。
*   **水位填充 UI (Water Fill)**：摒棄傳統圓餅圖，改以由下而上、使用淡化主題色作為背景的「水位填滿」來呈現座位佔用率 (`X/10`)，直觀且不雜亂。
*   **主桌標記 (Main Table)**：啟動主桌時，桌子會切換為尊貴金發光邊框 (`ring-yellow-400`, `shadow-15px`) 並戴上 `MAIN` 標籤。

### 4. 智慧化操作 (Automation Devices)
*   **智慧自動編號 (Auto-Number Toggle)**：按鈕支援橫向 (Row-based) 與縱向 (Col-based) 的循環切換。
*   為解決人工拖拉不夠精準的問題，排序邏輯加入了 **40px 容錯範圍** (Tolerance)，使稍微沒對齊的桌子仍能被完美判定在同一排/列。
*   提供帶有原生安全警告提示的 `Clear Names` 按鈕，一鍵重置所有桌號與名稱。

---

## 🏗️ 系統架構與未來決策 (Architectural Handover Decisions)

為了確保日後其他 AI Agent 或開發者在接手此專案時，能夠維持程式碼的整潔、效能以及風格一致性，我們討論並確立了以下技術決策：

### 1. 強制採用 TypeScript 
*   **決策**：未來擴充時，所有狀態 (`tables`, `obstacles`, `camera`, `selectedObject`) 必須建立嚴謹的 Interface。
*   **原因**：避免不同 AI 開發時造成未知的資料結構破壞 (Silent regressions)。

### 2. 全域狀態管理：強烈建議 Zustand
*   **決策**：淘汰單一檔案內的龐大 `useState`，拒絕使用 React Context 與 Redux。
*   **原因**：
    *   **效能問題**：無限畫布在拖曳過程會產生每秒 60 次以上的狀態更新。Context 會導致所有子元件無差別 Re-render，而 Zustand 允許元件只訂閱自身需要的 State slice。
    *   **易用性**：Zustand 輕量、簡潔，對 AI 的語境脈絡負擔極小，是最適合這類畫布應用的狀態庫。

### 3. 組件庫權衡：手刻 Tailwind vs. shadcn/ui
*   **決策**：採取「混合策略 (Hybrid Approach)」。
*   **內部畫布 (DOM Canvas)**：桌子、障礙物、縮放層**維持純手刻 Tailwind**。這些元件倚賴極度客製化的座標計算與拖曳數學，任何現成 UI 庫只會造成阻礙。
*   **應用介面 (App UI, Form, Overlays)**：後續若需開發複雜選單、彈出視窗、下拉組件，**推薦引入 shadcn/ui (Radix UI)**。
*   **原因**：傳統黑箱組件庫 (MUI/AntD) 無法更改底層樣式；shadcn/ui 是將原生 Tailwind 標籤直接注入專案，完美解決了手刻 Tailwind 缺乏的「A11y 無障礙性」與「鍵盤焦點」問題，同時讓 AI 仍能透視所有 CSS 進行風格客製化。
