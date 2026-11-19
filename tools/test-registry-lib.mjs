export function kiemRelease({ pcData, clientData, label = "core" }) {
  if (label === "blocked") throw new Error("release: còn test blocked");
  if (["manual", "staging", "manual-server"].includes(label)) {
    throw new Error(`release: label ${label} chưa tự động`);
  }
  if (!["core", "pc", "portal"].includes(label)) return true;
  if (!pcData) throw new Error("release: thiếu server clone/server1");
  if (!clientData) throw new Error("release: thiếu Client_VLTK");
  return true;
}
