/*
 * SalonAgent "Запази час" button. Add ONE line to any website, before </body>:
 *
 *   <script src="https://YOUR-SALONAGENT-DOMAIN/widget.js" data-salon="demo-barber" async></script>
 *
 * Optional: data-color="#1f4d3a" (button colour), data-label="Запази час" (button text),
 *           data-launcher="none" (no floating button: open it from your own button
 *           with SalonAgent.open(), e.g. <button onclick="SalonAgent.open()">Запази час</button>).
 * The button opens the salon's booking link in a new tab: the client registers once (or logs
 * in) and gets their own private chat with the salon's online receptionist.
 */
(function () {
  var script = document.currentScript;
  if (!script || window.__salonAgentLoaded) return;
  window.__salonAgentLoaded = true;
  var origin = new URL(script.src).origin;
  var salon = script.getAttribute('data-salon') || 'demo-barber';
  var color = script.getAttribute('data-color') || '#1f4d3a';
  var label = script.getAttribute('data-label') || 'Запази час';
  var launcher = script.getAttribute('data-launcher') !== 'none';
  var link = origin + '/s/' + encodeURIComponent(salon);

  function open() {
    window.open(link, '_blank', 'noopener');
  }
  window.SalonAgent = { open: open, close: function () {}, toggle: open };
  if (!launcher) return;

  var style = document.createElement('style');
  style.textContent =
    '.sa-btn{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:flex;align-items:center;gap:8px;' +
    'padding:0 18px;height:52px;border:0;border-radius:26px;background:' + color + ';color:#fff;' +
    'font:600 16px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25);cursor:pointer;text-decoration:none}';
  document.head.appendChild(style);

  var btn = document.createElement('a');
  btn.className = 'sa-btn';
  btn.href = link;
  btn.target = '_blank';
  btn.rel = 'noopener';
  btn.setAttribute('aria-label', label);
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  btn.appendChild(document.createTextNode(label));
  document.body.appendChild(btn);
})();
