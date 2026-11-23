// Tìm bash dùng cho test/script: Linux giữ nguyên /bin/bash; Windows tránh System32\bash.exe (WSL) bằng Git Bash.
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

export function timBash() {
  if (process.platform !== "win32") return existsSync("/bin/bash") ? "/bin/bash" : "bash";
  const env = process.env.VLTK_BASH;
  if (env && existsSync(env)) return env;
  for (const goc of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.ProgramW6432, "C:\\Program Files", "C:\\Program Files (x86)"]) {
    if (!goc) continue;
    const f = join(goc, "Git", "bin", "bash.exe");
    if (existsSync(f)) return f;
  }
  return "bash";
}

// Thư mục chứa bash + coreutils của Git (Windows) để dựng PATH tối giản; [] ngoài Windows.
export function thuMucCongCuBash() {
  if (process.platform !== "win32") return [];
  const bin = timBash();
  if (bin === "bash") return [];
  const git = dirname(dirname(bin));
  return [dirname(bin), join(git, "usr", "bin")].filter((d) => existsSync(d));
}

export const duongBash = (p) => (process.platform === "win32" ? String(p).replace(/\\/g, "/") : String(p));
