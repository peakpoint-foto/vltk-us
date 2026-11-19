export function kiemRelease({ pcData, clientData, label = "core" }) {
  if (!["core", "pc", "portal"].includes(label)) return true;
  if (!pcData) throw new Error("release: thiếu server clone/server1");
  if (!clientData) throw new Error("release: thiếu Client_VLTK");
  return true;
}
