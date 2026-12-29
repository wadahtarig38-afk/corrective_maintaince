/* "Full-screen 3D view" button shown above the viewer, as in the original lab. */
(function () {
  const style = document.createElement("style");
  style.textContent = `.cl-bar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.cl-bar button{background:#1c3249;color:#e8f1f8;border:1px solid #3a607f;border-radius:6px;padding:5px 10px;cursor:pointer}`;
  document.head.appendChild(style);
  const bar = document.createElement("div"); bar.className = "cl-bar"; bar.dir = "ltr";
  bar.innerHTML = "<button type=\"button\">Full-screen 3D view</button>";
  bar.firstChild.onclick = () => window.View3DFull?.toggle(true);
  document.querySelector("main.main").prepend(bar);
})();
