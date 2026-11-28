import { spawn } from "child_process";

console.log("===============================================================================");
console.log("🚀 Starting PixelCraftStudio Development Environment");
console.log("   - Backend API: http://localhost:5000/api");
console.log("   - Frontend App: http://localhost:3000");
console.log("   Press Ctrl+C to stop all services");
console.log("===============================================================================\n");

const backend = spawn("npm", ["run", "dev", "--prefix", "backend"], {
  stdio: "inherit",
  shell: true,
});

const frontend = spawn("npm", ["run", "dev", "--prefix", "frontend"], {
  stdio: "inherit",
  shell: true,
});

function handleExit(code) {
  backend.kill();
  frontend.kill();
  process.exit(code || 0);
}

backend.on("error", (err) => {
  console.error("Backend process error:", err);
});

frontend.on("error", (err) => {
  console.error("Frontend process error:", err);
});

process.on("SIGINT", () => handleExit(0));
process.on("SIGTERM", () => handleExit(0));
