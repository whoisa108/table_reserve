# TableReserve 🍽️

TableReserve is a premium, modern venue layout and seating arrangement tool built with React and Vite. It provides an intuitive, infinite canvas for event planners or restaurant managers to design floor plans, allocate seats, and manage obstacles gracefully.

## ✨ Features

### 🎨 Advanced Infinite Canvas
- **Infinite Workspace**: Pan infinitely using your `Middle Mouse Button`.
- **Zoom Controls**: Zoom in/out to the pointer's location using your `Mouse Wheel (with Ctrl/Cmd)`. Or utilize the clean Top Toolbar controls (Zoom In, Zoom Out, Reset View).
- **Live Minimap**: A translucent floating minimap in the bottom right corner constantly scales to keep you oriented no matter how large your layout grows.

### 🪑 Smart Drag & Drop Instantiation
- **Tool Palette**: Drag the "Default Table" archetype directly from the left mode panel onto the canvas to spawn tables precisely where your mouse drops them.
- **Collision Processing**: The system guarantees you can't drop tables on top of each other. If it overlaps, it automatically searches for the nearest valid grid spot.

### 🚶 Walkways & Obstacle Resizer
- Designate non-seating zones like walkways or stages by drawing Obstacles.
- **Smart Drag-to-Resize**: Select any obstacle to reveal a handle on its bottom-right corner. Drag it, and the system renders a live dimension preview (e.g. `120 x 80`). If the new bounds overlap an existing table, the preview immediately flashes a red warning (`Overlap Detected`), discarding invalid overlaps upon release to keep your floor pristine.

### 📝 Seamless Property Editing
- Clicking any active object drops a sleek Property panel on the right side of the screen.
- **Tables**: Customize explicit table names (e.g., `VIP-A`), increase seating capacities, adjust its archetype color, and toggle a specific `Main Table` status (which wraps the table in a glowing golden ring).
- **Occupancy Visualization**: Added seats don't just increment a number—they dynamically execute a "Water Fill" UI effect representing the table's fullness.
- **Obstacles**: Swiftly rename drawn zones.

### 🔢 Automation & Actions
- **Smart Auto-Number**: Stop numbering tables manually! Hit `Auto-Number Tables` to instantly sort logic.
  - The tool smartly implements a generous **40px visual row/col tolerance** to group slightly nudged tables successfully.
  - **Dynamic Toggle**: Click once for a *Horizontal (Left to Right)* sweep. Click again to toggle to a *Vertical (Top to Bottom)* sweep, allowing for versatile venue shapes.
- **Clear All Names**: Quickly reboot your schema. A prominent button requests confirmation and cleanly erases all specific naming.

### 📤 Efficient Export Engine
- Instead of capturing the infinite expanse of the grid, the `Export JSON` engine algorithmically traces the absolute minimum/maximum bounds of your deployed objects—effectively cropping your layout output precisely to its edges + `2 Grid` units of padding for neat integrations elsewhere.

---

## 🚀 Getting Started

Follow these instructions to get a copy of the project up and running on your local machine.

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) (v16+ recommended). 

### Installation

1. **Clone the repository:**
   ```bash
   git clone git@github.com:whoisa108/table_reserve.git
   # Or using HTTPS:
   # git clone https://github.com/whoisa108/table_reserve.git
   ```

2. **Navigate into the directory:**
   ```bash
   cd table_reserve
   ```

3. **Install the dependencies:**
   ```bash
   npm install
   ```

4. **Launch the development server:**
   ```bash
   npm run dev
   ```

5. **Open the App:**
   Open [http://localhost:5173/](http://localhost:5173/) in your browser to view it.

## 🛠️ Built With
- **[React](https://reactjs.org/)** - UI Component Library
- **[Vite](https://vitejs.dev/)** - Next Generation Frontend Tooling
- **[TailwindCSS](https://tailwindcss.com/)** - Utility-first CSS framework
- **[Lucide React](https://lucide.dev/)** - Beautiful & consistent icons
