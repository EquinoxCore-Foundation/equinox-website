/**
 * Equinox Foundation & Equinox Super Wallet — Minimal Static Site Interactions
 * Dependency-free vanilla JS: mobile drawer, active nav state, copy-to-clipboard.
 */
(function () {
  'use strict';

  function initMobileNav() {
    var toggle = document.querySelector('[data-nav-toggle]');
    var drawer = document.querySelector('[data-mobile-drawer]');
    if (!toggle || !drawer) return;

    function setOpen(isOpen) {
      toggle.setAttribute('aria-expanded', String(isOpen));
      drawer.classList.toggle('is-open', isOpen);
      drawer.setAttribute('aria-hidden', String(!isOpen));
    }

    toggle.addEventListener('click', function () {
      var currentlyOpen = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!currentlyOpen);
    });

    drawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setOpen(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && drawer.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 920 && drawer.classList.contains('is-open')) {
        setOpen(false);
      }
    });
  }

  function initActiveNavLinks() {
    var path = window.location.pathname || '/';
    var fileName = path.split('/').pop();
    if (!fileName || fileName === '') {
      fileName = 'index.html';
    }

    var links = document.querySelectorAll('[data-nav-link]');
    links.forEach(function (link) {
      var href = link.getAttribute('href') || '';
      var target = href.split('#')[0].split('/').pop() || 'index.html';
      var isActive = target === fileName;
      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function showToast(message) {
    var toast = document.getElementById('eqx-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'eqx-toast';
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add('is-visible');

    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2400);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }

    return new Promise(function (resolve, reject) {
      var textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();

      try {
        var copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (copied) {
          resolve();
        } else {
          reject(new Error('Copy command failed'));
        }
      } catch (err) {
        document.body.removeChild(textarea);
        reject(err);
      }
    });
  }

  function initCopyButtons() {
    var buttons = document.querySelectorAll('[data-copy]');
    buttons.forEach(function (btn) {
      var originalLabel = btn.getAttribute('data-copy-label') || btn.textContent.trim();
      btn.setAttribute('data-copy-label', originalLabel);

      btn.addEventListener('click', function () {
        var value = btn.getAttribute('data-copy');
        if (!value) return;

        copyText(value)
          .then(function () {
            btn.classList.add('is-copied');
            btn.textContent = 'Copied';
            showToast('Copied to clipboard: ' + value);

            window.clearTimeout(btn._resetTimer);
            btn._resetTimer = window.setTimeout(function () {
              btn.classList.remove('is-copied');
              btn.textContent = originalLabel;
            }, 2000);
          })
          .catch(function () {
            showToast('Please copy manually: ' + value);
          });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMobileNav();
    initActiveNavLinks();
    initCopyButtons();
  });
})();
