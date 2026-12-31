(function () {
  'use strict';

  var root = document.documentElement;

  /* ------------------------------------------------------------------------
     1. Adaptive Light / Dark Mode Toggle
     ------------------------------------------------------------------------ */
  var toggleBtn = document.getElementById('theme-toggle');

  function getCurrentTheme() {
    var attr = root.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function updateToggleA11y(theme) {
    if (!toggleBtn) return;
    var nextLabel = theme === 'dark' ? '切换到浅色模式' : '切换到暗黑模式';
    toggleBtn.setAttribute('aria-label', nextLabel);
    toggleBtn.setAttribute('title', nextLabel);
    toggleBtn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
  }

  function applyTheme(theme, persist) {
    root.classList.add('is-theme-transitioning');
    root.setAttribute('data-theme', theme);
    updateToggleA11y(theme);
    if (persist) {
      try {
        localStorage.setItem('theme', theme);
      } catch (e) {}
    }
    window.setTimeout(function () {
      root.classList.remove('is-theme-transitioning');
    }, 220);
  }

  updateToggleA11y(getCurrentTheme());

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      var next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
    });
  }

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onSystemChange = function (e) {
      try {
        if (localStorage.getItem('theme')) return;
      } catch (err) {}
      applyTheme(e.matches ? 'dark' : 'light', false);
    };
    if (mq.addEventListener) {
      mq.addEventListener('change', onSystemChange);
    } else if (mq.addListener) {
      mq.addListener(onSystemChange);
    }
  }

  /* ------------------------------------------------------------------------
     2. Sticky Header Scroll Separation + Reading Progress Hairline
     ------------------------------------------------------------------------ */
  var header = document.getElementById('site-header');
  var progressBar = document.getElementById('reading-progress-bar');
  var ticking = false;

  function updateOnScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset || 0;

    if (header) {
      header.classList.toggle('is-scrolled', y > 8);
    }

    if (progressBar) {
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = docHeight > 0 ? Math.min(Math.max(y / docHeight, 0), 1) : 0;
      progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }
  }

  function requestScrollTick() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }

  window.addEventListener('scroll', requestScrollTick, { passive: true });
  window.addEventListener('resize', requestScrollTick, { passive: true });
  updateOnScroll();

  /* ------------------------------------------------------------------------
     3. Prose Enhancements: Responsive Tables, Image Captions, Code Copy
     ------------------------------------------------------------------------ */
  var prose = document.querySelector('.prose');
  if (!prose) return;

  // Wrap tables so wide technical tables scroll smoothly on mobile
  var tables = prose.querySelectorAll('table');
  for (var i = 0; i < tables.length; i++) {
    var table = tables[i];
    if (table.parentElement && table.parentElement.classList.contains('table-wrap')) continue;
    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  }

  // Upgrade titled standalone images into semantic <figure> + <figcaption>
  var images = prose.querySelectorAll('img[title]');
  for (var j = 0; j < images.length; j++) {
    var img = images[j];
    var titleText = (img.getAttribute('title') || '').trim();
    if (!titleText) continue;
    var parentP = img.parentElement;
    if (parentP && parentP.tagName === 'P' && parentP.childNodes.length === 1) {
      var figure = document.createElement('figure');
      figure.className = 'prose-figure';
      var caption = document.createElement('figcaption');
      caption.textContent = titleText;
      parentP.parentNode.insertBefore(figure, parentP);
      figure.appendChild(img);
      figure.appendChild(caption);
      parentP.parentNode.removeChild(parentP);
    }
  }

  // Add subtle copy button strictly to block-level <pre> code blocks
  var preBlocks = prose.querySelectorAll('pre');
  for (var k = 0; k < preBlocks.length; k++) {
    var preEl = preBlocks[k];
    var blockEl = preEl.closest('div.highlighter-rouge, figure.highlight') || preEl;
    if (blockEl.parentElement && blockEl.parentElement.classList.contains('code-block-wrap')) continue;
    var codeEl = preEl.querySelector('code') || preEl;
    if (!codeEl || !(codeEl.textContent || '').trim()) continue;

    var blockWrap = document.createElement('div');
    blockWrap.className = 'code-block-wrap';
    blockEl.parentNode.insertBefore(blockWrap, blockEl);
    blockWrap.appendChild(blockEl);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn';
    btn.textContent = '复制';
    btn.setAttribute('aria-label', '复制代码');

    (function (button, targetCode) {
      var resetTimer = null;
      button.addEventListener('click', function () {
        var text = targetCode.innerText || targetCode.textContent || '';
        var onSuccess = function () {
          button.textContent = '已复制';
          button.classList.add('is-copied');
          if (resetTimer) window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(function () {
            button.textContent = '复制';
            button.classList.remove('is-copied');
          }, 1800);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(onSuccess).catch(function () {});
        } else {
          try {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            onSuccess();
          } catch (err) {}
        }
      });
    })(btn, codeEl);

    blockWrap.appendChild(btn);
  }
})();
