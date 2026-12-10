// =========================================================================
// Melhorias de Interface do Painel Administrativo (EDM 2026)
// - Barra Fixa da Questão em Leitura (Qualitativo)
// - Seletor Personalizado de Questões com Quebra de Texto
// - Memória de Aba, Filtros e Ordenação na Sessão (F5)
// =========================================================================

        (function initStickyQualitativeHeader() {
            window.updateStickyQualitativeBar = () => {
                const bar = document.getElementById('stickyQualitativeBar');
                const pane = document.getElementById('pane-qualitativo');
                const sel = document.getElementById('selectQualitativeQ');
                if (!bar || !pane || !sel) return;

                const isActive = pane.classList.contains('active');
                const controls = pane.querySelector('.qualitative-controls');
                const scrolledPast = controls ? (controls.getBoundingClientRect().bottom < 12) : false;

                bar.classList.toggle('visible', isActive && scrolledPast);

                const titleEl = document.getElementById('stickyQualTitle');
                const countEl = document.getElementById('stickyQualCountPill');
                const filtersEl = document.getElementById('stickyQualFiltersPill');
                const prevBtn = document.getElementById('btnStickyQualPrev');
                const nextBtn = document.getElementById('btnStickyQualNext');

                const selectedOpt = sel.selectedOptions && sel.selectedOptions[0];
                if (titleEl) titleEl.textContent = selectedOpt ? selectedOpt.textContent : 'Questão Dissertativa';

                const total = Array.isArray(window._lastQualitativeFiltered) ? window._lastQualitativeFiltered.length : 0;
                if (countEl) countEl.textContent = `${total} resposta${total === 1 ? '' : 's'}`;

                if (filtersEl) {
                    const parts = [];
                    const sc = document.getElementById('filterQualitativeSchool')?.value;
                    const an = document.getElementById('filterQualitativeAno')?.value;
                    const pe = document.getElementById('filterQualitativePeriodo')?.value;
                    if (sc) parts.push(sc);
                    if (an) parts.push(an);
                    if (pe) parts.push(pe);
                    if (window._goldQuotesOnly) parts.push('★ Citações de Ouro');
                    if (parts.length > 0) {
                        filtersEl.textContent = parts.join(' • ');
                        filtersEl.style.display = 'inline-block';
                    } else {
                        filtersEl.style.display = 'none';
                    }
                }

                if (prevBtn) prevBtn.disabled = sel.selectedIndex <= 0;
                if (nextBtn) nextBtn.disabled = sel.selectedIndex >= (sel.options.length - 1);
            };

            window.stepQualitativeQuestion = (delta) => {
                const sel = document.getElementById('selectQualitativeQ');
                if (!sel) return;
                const nextIdx = sel.selectedIndex + delta;
                if (nextIdx < 0 || nextIdx >= sel.options.length) return;
                sel.selectedIndex = nextIdx;
                if (typeof window.syncQualitativePickerUI === 'function') {
                    window.syncQualitativePickerUI();
                }
                if (typeof window.renderQualitativeAnswers === 'function') {
                    window.renderQualitativeAnswers();
                }
                const listEl = document.getElementById('qualitativeAnswersContainer');
                if (listEl) {
                    const top = listEl.getBoundingClientRect().top + window.scrollY - 82;
                    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
                }
            };

            window.scrollToQualitativeTop = () => {
                const pane = document.getElementById('pane-qualitativo');
                if (pane) pane.scrollIntoView({ behavior: 'smooth', block: 'start' });
                else window.scrollTo({ top: 0, behavior: 'smooth' });
            };

            window.addEventListener('scroll', () => {
                if (typeof window.updateStickyQualitativeBar === 'function') {
                    window.updateStickyQualitativeBar();
                }
            }, { passive: true });
        })();

        (function initQualitativeCustomPicker() {
            const esc = (s) => String(s || '')
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

            window.syncQualitativePickerUI = (filterTerm = '') => {
                const sel = document.getElementById('selectQualitativeQ');
                const btnText = document.getElementById('qualPickerBtnText');
                const listEl = document.getElementById('qualPickerList');
                if (!sel) return;

                const selectedOpt = sel.selectedOptions && sel.selectedOptions[0];
                if (btnText) btnText.textContent = selectedOpt ? selectedOpt.textContent : 'Selecione uma questão';

                if (!listEl) return;
                const groups = window._qualPickerGroups || [];
                const term = String(filterTerm || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
                const currentVal = sel.value;

                let html = '';
                groups.forEach(g => {
                    const matched = g.items.filter(it => {
                        if (!term) return true;
                        const normLbl = String(it.label || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                        return normLbl.includes(term);
                    });
                    if (matched.length === 0) return;
                    html += `<div class="qual-picker-group-title">${esc(g.title)}</div>`;
                    matched.forEach(it => {
                        const isAct = it.value === currentVal;
                        html += `<button type="button" class="qual-picker-option ${isAct ? 'active' : ''}" role="option" aria-selected="${isAct}" data-qval="${esc(it.value)}" onclick="selectQualitativePickerValue(this.dataset.qval)">${esc(it.label)}</button>`;
                    });
                });

                listEl.innerHTML = html || `<div style="padding:14px; text-align:center; font-size:0.82rem; color:var(--text-secondary);">Nenhuma pergunta encontrada para este filtro.</div>`;
            };

            window.toggleQualitativePicker = (forceClose = false) => {
                const menu = document.getElementById('qualPickerMenu');
                const btn = document.getElementById('qualPickerBtn');
                const search = document.getElementById('qualPickerSearch');
                if (!menu || !btn) return;
                const isOpen = menu.style.display !== 'none';
                if (forceClose || isOpen) {
                    menu.style.display = 'none';
                    btn.setAttribute('aria-expanded', 'false');
                } else {
                    if (search) search.value = '';
                    window.syncQualitativePickerUI('');
                    menu.style.display = 'block';
                    btn.setAttribute('aria-expanded', 'true');
                    setTimeout(() => { if (search) search.focus(); }, 30);
                }
            };

            window.filterQualitativePickerOptions = (val) => {
                window.syncQualitativePickerUI(val);
            };

            window.selectQualitativePickerValue = (val) => {
                const sel = document.getElementById('selectQualitativeQ');
                if (sel) sel.value = val;
                window.toggleQualitativePicker(true);
                window.syncQualitativePickerUI('');
                if (typeof window.renderQualitativeAnswers === 'function') {
                    window.renderQualitativeAnswers();
                }
            };

            document.addEventListener('click', (e) => {
                const wrap = document.getElementById('qualPickerContainer');
                if (wrap && !wrap.contains(e.target)) {
                    window.toggleQualitativePicker(true);
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') window.toggleQualitativePicker(true);
            });
        })();

        // Memória de Aba & Filtros na Sessão (persiste ao recarregar com F5)
        (function initAdminSessionMemory() {
            const STORAGE_KEY = 'edm_admin_ui_state_v1';
            window._restoringSessionState = false;
            window._sessionTabRestoredOnce = false;

            const readState = () => {
                try {
                    const raw = sessionStorage.getItem(STORAGE_KEY);
                    return raw ? JSON.parse(raw) : {};
                } catch (e) {
                    return {};
                }
            };

            const setSelectIfValid = (id, val) => {
                if (val === undefined || val === null) return false;
                const el = document.getElementById(id);
                if (!el) return false;
                const exists = [...el.options].some(o => o.value === val);
                if (exists && el.value !== val) {
                    el.value = val;
                    return true;
                }
                return false;
            };

            window.saveAdminSessionState = (overrides = {}) => {
                if (window._restoringSessionState) return;
                const prev = readState();
                const activePane = document.querySelector('.admin-tab-pane.active');
                const detectedTab = activePane ? activePane.id.replace('pane-', '') : (prev.activeTab || 'tabela');
                const next = {
                    ...prev,
                    activeTab: overrides.activeTab || detectedTab,
                    schoolFilter: document.getElementById('schoolFilter')?.value ?? prev.schoolFilter ?? '',
                    sortTableBy: document.getElementById('sortTableBy')?.value ?? prev.sortTableBy ?? 'data_desc',
                    selectQualitativeQ: document.getElementById('selectQualitativeQ')?.value || prev.selectQualitativeQ || '',
                    filterQualitativeSchool: document.getElementById('filterQualitativeSchool')?.value ?? prev.filterQualitativeSchool ?? '',
                    filterQualitativeAno: document.getElementById('filterQualitativeAno')?.value ?? prev.filterQualitativeAno ?? '',
                    filterQualitativePeriodo: document.getElementById('filterQualitativePeriodo')?.value ?? prev.filterQualitativePeriodo ?? '',
                    sortQualitativeBy: document.getElementById('sortQualitativeBy')?.value ?? prev.sortQualitativeBy ?? 'data_desc',
                    goldQuotesOnly: Boolean(window._goldQuotesOnly),
                    radarSchoolSelect: document.getElementById('radarSchoolSelect')?.value ?? prev.radarSchoolSelect ?? '',
                    radarSchoolSelectB: document.getElementById('radarSchoolSelectB')?.value ?? prev.radarSchoolSelectB ?? ''
                };
                try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch (e) {}
            };

            window.restoreAdminSessionState = (opts = {}) => {
                const st = readState();
                if (!st || Object.keys(st).length === 0) return;
                window._restoringSessionState = true;
                try {
                    if (opts.onlyRadar) {
                        const changedA = setSelectIfValid('radarSchoolSelect', st.radarSchoolSelect);
                        const changedB = setSelectIfValid('radarSchoolSelectB', st.radarSchoolSelectB);
                        if ((changedA || changedB) && typeof window.renderPedagogicalRadar === 'function') {
                            window.renderPedagogicalRadar();
                        }
                        return;
                    }
                    if (!opts.onlySelects) {
                        setSelectIfValid('schoolFilter', st.schoolFilter);
                        setSelectIfValid('sortTableBy', st.sortTableBy);
                        setSelectIfValid('filterQualitativeSchool', st.filterQualitativeSchool);
                        setSelectIfValid('filterQualitativeAno', st.filterQualitativeAno);
                        setSelectIfValid('filterQualitativePeriodo', st.filterQualitativePeriodo);
                        setSelectIfValid('sortQualitativeBy', st.sortQualitativeBy);
                        if (typeof st.goldQuotesOnly === 'boolean' && st.goldQuotesOnly !== Boolean(window._goldQuotesOnly)) {
                            window._goldQuotesOnly = st.goldQuotesOnly;
                            const btn = document.getElementById('btnFilterGoldQuotes');
                            if (btn) {
                                btn.style.background = window._goldQuotesOnly ? 'rgba(245, 158, 11, 0.18)' : '';
                                btn.style.borderColor = window._goldQuotesOnly ? '#f59e0b' : '';
                                btn.style.color = window._goldQuotesOnly ? '#b45309' : '';
                            }
                        }
                    }
                    if (st.selectQualitativeQ) {
                        setSelectIfValid('selectQualitativeQ', st.selectQualitativeQ);
                        if (typeof window.syncQualitativePickerUI === 'function') {
                            window.syncQualitativePickerUI('');
                        }
                    }
                } finally {
                    window._restoringSessionState = false;
                }
            };

            window.restoreSavedAdminTab = () => {
                if (window._sessionTabRestoredOnce) return;
                window._sessionTabRestoredOnce = true;
                if (window.location.hash === '#questoes') return;
                const st = readState();
                const tab = st.activeTab;
                if (!tab || tab === 'tabela') return;
                if (tab === 'questoes' && typeof window.isAdminRole === 'function' && !window.isAdminRole()) return;
                if (typeof window.switchAdminTab === 'function') {
                    window._restoringSessionState = true;
                    try { window.switchAdminTab(tab); } finally { window._restoringSessionState = false; }
                }
            };

            // Salva também ao alterar os seletores do Radar
            ['radarSchoolSelect', 'radarSchoolSelectB'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener('change', () => window.saveAdminSessionState());
            });
        })();

