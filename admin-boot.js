(function () {
  var market = true;
  var el = document.createElement('script');
  el.type = 'module';
  el.src = './admin.js?v=60ed84d75bccc5e5';
  function failed(slow) {
    var label = document.querySelector('#launch');
    if (!label) return;
    label.removeAttribute('id');
    label.className = 'wait';
    // A slow API can outlive the launch screen. Keep the request running so
    // the market can still replace this message if connectivity returns.
    if (market) {
      var ru = document.documentElement.lang === 'ru';
      var note = document.createElement('p');
      if (slow === true) {
        note.textContent = ru ? 'Загрузка занимает больше времени. Проверьте подключение к интернету.'
          : 'Yükləmə gecikir. İnternet bağlantısını yoxlayın.';
      } else if (window.Android) {
        note.textContent = ru ? 'Приложение не открылось. Обновите Android System WebView и Chrome.'
          : 'Tətbiq açılmadı. Android System WebView və Chrome-u yeniləyin.';
      } else {
        note.textContent = ru ? 'Не удалось открыть сайт.' : 'Saytı açmaq mümkün olmadı.';
      }
      var retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'go';
      retry.textContent = ru ? 'Повторить' : 'Yenidən cəhd et';
      retry.onclick = function () { location.reload(); };
      label.textContent = '';
      label.appendChild(note);
      label.appendChild(retry);
      return;
    }
  }
  el.onerror = failed;
  document.head.appendChild(el);
  setTimeout(function () { failed(true); }, market ? 8000 : 15000);
})();
