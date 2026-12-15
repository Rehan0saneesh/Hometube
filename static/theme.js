// Runs before first paint (loaded synchronously in <head>) to avoid a theme flash.
// Kept as a file rather than an inline <script> so the CSP can forbid inline scripts.
(function () {
  var t = localStorage.getItem('ht-theme');
  if (!t) t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
})();
