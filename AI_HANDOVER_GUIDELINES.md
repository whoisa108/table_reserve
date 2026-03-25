# TableReserve: AI Handover Guidelines

This document serves as the architectural and design blueprint for any AI agent or developer continuing work on the **TableReserve** component. It is critical to adhere to these guidelines to ensure consistency, maintainability, and scalability when integrating this component into larger projects.

---

## 1. Tech Stack & Future Migration

### Current Stack
- **Framework**: React 19 + Vite
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React

### Required Migration (Strict constraints)
- **TypeScript**: The expansion of this component **MUST** be strictly typed using TypeScript. Interface definitions for `Table`, `Obstacle`, `Camera`, and `CanvasCoords` are mandatory to prevent silent data structure regressions during scaling.

### State Management Strategy
Currently, states are managed natively via `useState` and `useRef` within a monolithic component. 
- **Recommendation**: As this component scales (e.g., adding thousands of objects or complex histories), migrate to **Zustand**. 
- **Why Zustand?**: 
  - Unlike Redux, it has minimal boilerplate and is incredibly easy for an AI to rapidly scaffold.
  - Unlike React Context, Zustand allows components to selectively subscribe to state slices. In a highly interactive Canvas app, this prevents the entire tree (sidebar, topbar, canvas) from re-rendering every time the user drags the mouse 1 pixel.

---

## 2. Componentization & UI Framework Strategy

### Headless UI vs Hand-Coded Tailwind
Currently, all UI elements are hand-coded with Tailwind. For future scaling:
- **Canvas Elements (Tables, Obstacles, Minimap)**: Keep these as pure DOM + Tailwind. They require highly custom coordinate math, inline transforms, and SVG manipulation that UI libraries do not support.
- **Application UI (Sidebars, Menus, Dialogs, Inputs)**: **Migrate to shadcn/ui (powered by Radix UI)**.
  - *Why not stick to hand-coded?* Building accessible, keyboard-navigable Dropdowns, Selects, and Modals with pure Tailwind is complex and error-prone.
  - *Why shadcn/ui?* It is not a bloated `npm` package. It injects accessible, cleanly-written Tailwind components directly into your source code. It is incredibly easy for an AI to parse, understand, and customize. It perfectly bridges the gap between our current Tailwind aesthetics and enterprise-grade accessibility.

---

## 3. Design System & Aesthetics (Rules of Engagement)

This app features a Premium, modern SaaS aesthetic. Any new UI generated must adhere:

### Layout & Spacing
- Use generous paddings and gaps (`p-5`, `gap-5`).
- Panels rely heavily on **Glassmorphism**: Use `bg-white/95`, `backdrop-blur-md`, and structural borders `border-gray-200/50`.
- Use soft, premium shadows (`shadow-sm`, `shadow-xl`, `shadow-2xl`) to separate the floating panels from the background canvas.

### Typography
- Titles and Labels should utilize modern hierarchical treatments: uppercase, heavy tracking (`tracking-wider`, `tracking-widest`), and distinct weights (`font-extrabold`). 
- Avoid raw black or white text. Use `text-gray-800` for primary text and `text-gray-500` for auxiliary labels.

### Interactive Elements
- Buttons and draggable elements must always have `transition-all` or `transition-transform`.
- Utilize subtle micro-interactions: `hover:scale-105`, `hover:-translate-y-0.5`, `active:scale-95`.
- Avoid default browser outlines; use custom `focus:ring-2 focus:ring-indigo-500`.

### Data Visualization
- The "Water Fill" occupancy effect is a signature design. It utilizes a base background color set to 25% opacity with `linear-gradient` or layered div heights to represent capacity visually. Do not revert to generic pie charts.
- "Main Tables" are distinguished by a golden ring (`ring-yellow-400`), a glowing shadow (`shadow-[0_0_15px_rgba(251,191,36,0.6)]`), and a `MAIN` badge.

---

## 4. Core Canvas Mechanics (Do Not Break)

If refactoring the Canvas logic, ensure you comprehend these core constraints:

1. **Infinite Perspective**: The canvas does not scroll natively. The viewport relies on `camera: {x, y, zoom}`. All elements are drawn locally but shifted via a parent `style={{ transform: translate(x,y) scale(zoom) }}`.
2. **Coordinate Matrix**: To convert screen mouse events to internal grid placements, ALWAYS use the reverse scaling formula:
   ```ts
   const unscaledX = (screenX - camera.x) / camera.zoom;
   const unscaledY = (screenY - camera.y) / camera.zoom;
   ```
3. **Collision Precision**: The `checkCollision(rect, ignoreType, ignoreId)` utilizes an AABB bounding box algorithm with a **1px inset**. This inset is crucial—without it, objects sliding exactly flush against grid boundaries will trigger false positive collisions.
4. **Bounding Box Export**: JSON payloads must never include empty absolute coordinates. Always calculate `minX` and `minY`. Normalize all object placements dynamically so the top-leftmost item serves as `(GRID_SIZE*2, GRID_SIZE*2)`.
