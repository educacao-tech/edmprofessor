/* ==========================================================================
   ACESSIBILIDADE & BARRA INSTITUCIONAL — PADRÃO BATATAIS.SP.GOV.BR
   Controles globais: A- / A / A+, Alto Contraste e Links Rápidos
   ========================================================================== */
(function () {
    const FONT_KEY = 'batatais_a11y_font_pct';
    const CONTRAST_KEY = 'batatais_a11y_high_contrast';

    function applyFontPct(pct) {
        const clamped = Math.max(85, Math.min(125, parseInt(pct, 10) || 100));
        document.documentElement.style.fontSize = clamped + '%';
        try { localStorage.setItem(FONT_KEY, String(clamped)); } catch (e) {}
    }

    function applyHighContrast(enabled) {
        document.body.classList.toggle('batatais-high-contrast', !!enabled);
        try { localStorage.setItem(CONTRAST_KEY, enabled ? '1' : '0'); } catch (e) {}
        const btn = document.getElementById('btnBatataisContrast');
        if (btn) btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }

    window.batataisAdjustFont = function (delta) {
        const cur = parseInt(localStorage.getItem(FONT_KEY) || '100', 10) || 100;
        applyFontPct(delta === 0 ? 100 : cur + delta);
    };

    window.batataisToggleContrast = function () {
        const isNow = !document.body.classList.contains('batatais-high-contrast');
        applyHighContrast(isNow);
    };

    function enhanceBatataisTopStrip() {
        // Restaura preferências salvas
        try {
            const savedFont = localStorage.getItem(FONT_KEY);
            if (savedFont && savedFont !== '100') applyFontPct(savedFont);
            if (localStorage.getItem(CONTRAST_KEY) === '1') applyHighContrast(true);
        } catch (e) {}

        const inner = document.querySelector('.batatais-top-strip-inner');
        if (!inner || inner.dataset.a11yEnhanced === '1') return;
        inner.dataset.a11yEnhanced = '1';

        const brand = inner.querySelector('.batatais-top-brand');
        if (brand && !brand.querySelector('img')) {
            const logo = document.createElement('img');
            logo.src = 'https://www.batatais.sp.gov.br/uploads/tema/logotipo/logo_footer_202406061431347970630.png';
            logo.alt = 'Prefeitura de Batatais';
            logo.className = 'batatais-strip-logo';
            logo.onerror = function () { this.style.display = 'none'; };
            brand.insertBefore(logo, brand.firstChild);
        }

        let linksWrap = inner.querySelector('.batatais-top-links');
        if (!linksWrap) {
            linksWrap = document.createElement('div');
            linksWrap.className = 'batatais-top-links';
            inner.appendChild(linksWrap);
        }

        const a11yBar = document.createElement('div');
        a11yBar.className = 'batatais-a11y-controls';
        a11yBar.setAttribute('aria-label', 'Controles de Acessibilidade');
        a11yBar.innerHTML =
            '<button type="button" class="batatais-a11y-btn" onclick="batataisAdjustFont(-10)" title="Diminuir tamanho da fonte">A-</button>' +
            '<button type="button" class="batatais-a11y-btn" onclick="batataisAdjustFont(0)" title="Tamanho padrão da fonte">A</button>' +
            '<button type="button" class="batatais-a11y-btn" onclick="batataisAdjustFont(10)" title="Aumentar tamanho da fonte">A+</button>' +
            '<button type="button" id="btnBatataisContrast" class="batatais-a11y-btn" onclick="batataisToggleContrast()" title="Alternar Alto Contraste"><i class="fas fa-circle-half-stroke"></i> Contraste</button>';

        linksWrap.insertBefore(a11yBar, linksWrap.firstChild);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', enhanceBatataisTopStrip);
    } else {
        enhanceBatataisTopStrip();
    }
})();
