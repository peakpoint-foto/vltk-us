// Dong ho nen: Worker bao nhip cho main.js (henGio) khi tab bi an — setInterval cua trang bi trinh duyet ham toi 1 lan / phut.
// Nhan { ms } -> cu moi ms gui 0 ve trang.
let h = 0;
onmessage = (e) => { clearInterval(h); h = setInterval(() => postMessage(0), +e.data || 100); };
