
        // import replaced
        // import replaced
        // import replaced

        const firebaseConfig = {
            apiKey: "AIzaSyCwWtrJSuwx_wwXRIie2KVq-5USYTQBM2g",
            authDomain: "edmprofessor-1542b.firebaseapp.com",
            projectId: "edmprofessor-1542b",
            storageBucket: "edmprofessor-1542b.firebasestorage.app",
            messagingSenderId: "225511245642",
            appId: "1:225511245642:web:c021e0760fde3d51f6e3b3",
            measurementId: "G-MT07NMRYXJ"
        };

        const app = initializeApp(firebaseConfig);
        const db = getFirestore(app);
        const auth = getAuth(app);

        // Estado da Sessão do Docente
        let currentDocente = null;
        let professoresListCache = [];
        const RECENT_PROFILES_KEY = 'edm_recent_profiles';
        const AUTH_SESSION_KEY = 'edm_docente_session';
        const DRAFT_KEY = 'edm_avaliacao_2026_draft';

        // Preenchimento e Bloqueio da Data Oficial do Sistema (Hoje)
        function getSystemDateISO() {
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        }

        function setSystemDate() {
            const dateInput = document.getElementById('eval-data');
            if (dateInput) {
                dateInput.value = getSystemDateISO();
                dateInput.readOnly = true;
            }
        }
        setSystemDate();

        // Helper para normalizar strings
        function normalizeStr(str) {
            if (!str) return '';
            return str.toString()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toUpperCase()
                .trim()
                .replace(/\s+/g, ' ');
        }

        // Helper inteligente para selecionar opção em <select> (Escola, Ano, Turma, Turno) mesmo com diferenças de nome/acentos
        function selectMatchingOption(selectEl, rawVal, createIfMissing = false) {
            if (!selectEl || !rawVal) return false;
            const target = normalizeStr(rawVal);
            if (!target || target === 'N/A' || target === 'NA') return false;

            const options = Array.from(selectEl.options).filter(o => o.value && o.value.trim() !== '');

            // 1. Correspondência exata normalizada
            let match = options.find(o => normalizeStr(o.value) === target || normalizeStr(o.textContent) === target);

            // 2. Correspondência bidirecional por inclusão (ex: "ALZIRA" <-> "ALZIRA ACRA", "3º" <-> "3º ANO")
            if (!match) {
                match = options.find(o => {
                    const normOpt = normalizeStr(o.value);
                    if (!normOpt) return false;
                    return normOpt.includes(target) || target.includes(normOpt);
                });
            }

            // 3. Correspondência pela primeira palavra-chave significativa (>= 3 letras)
            if (!match) {
                const targetFirstWord = target.split(/[\s\-–/]+/).find(w => w.length >= 3);
                if (targetFirstWord) {
                    match = options.find(o => {
                        const optWords = normalizeStr(o.value).split(/[\s\-–/]+/);
                        return optWords.some(w => w === targetFirstWord || (w.length >= 3 && (w.startsWith(targetFirstWord) || targetFirstWord.startsWith(w))));
                    });
                }
            }

            if (match) {
                selectEl.value = match.value;
                return true;
            }

            if (createIfMissing) {
                const cleanVal = String(rawVal).trim().toUpperCase();
                const newOpt = document.createElement('option');
                newOpt.value = cleanVal;
                newOpt.textContent = cleanVal;
                selectEl.appendChild(newOpt);
                selectEl.value = cleanVal;
                return true;
            }

            return false;
        }

        // Carregar lista de professores para autocompletar e validação (prioriza Firestore com fallback offline)
        async function loadProfessorsList() {
            const datalist = document.getElementById('professoresDatalist');
            let loaded = false;
            try {
                const snap = await getDocs(collection(db, "professores"));
                if (!snap.empty) {
                    professoresListCache = [];
                    snap.forEach(docSnap => {
                        professoresListCache.push({ id: docSnap.id, ...docSnap.data() });
                    });
                    loaded = true;
                }
            } catch (errDb) {
                console.warn("Aviso ao buscar professores do Firestore, usando backup:", errDb);
            }

            if (!loaded || professoresListCache.length === 0) {
                try {
                    const resp = await fetch('backup_professores_2026-05-18.json');
                    if (resp.ok) {
                        const data = await resp.json();
                        professoresListCache = data.professores || [];
                    }
                } catch (e) {
                    console.warn("Aviso ao carregar lista de professores do backup:", e);
                }
            }

            if (datalist && professoresListCache.length > 0) {
                const profs = Array.from(new Set(professoresListCache.map(p => (p.nome || '').trim()).filter(Boolean))).sort();
                datalist.innerHTML = profs.map(name => `<option value="${name}">`).join('');
            }

            // Caso o docente já esteja autenticado quando a lista terminar de carregar, enriquece Escola/Ano/Turma/Turno vazios
            if (currentDocente && (currentDocente.email || currentDocente.nome)) {
                const matched = findTeacherInCache(currentDocente.email, currentDocente.nome);
                if (matched) {
                    let updated = false;
                    if (!currentDocente.escola && matched.escola) { currentDocente.escola = matched.escola; updated = true; }
                    if (!currentDocente.ano && matched.ano && matched.ano !== 'N/A') { currentDocente.ano = matched.ano; updated = true; }
                    if (!currentDocente.turma && matched.turma && matched.turma !== 'N/A') { currentDocente.turma = matched.turma; updated = true; }
                    if (!currentDocente.turno && matched.turno && matched.turno !== 'N/A') { currentDocente.turno = matched.turno; updated = true; }
                    if (updated) {
                        sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(currentDocente));
                    }
                    const selectEscola = document.getElementById('eval-escola');
                    const selectAno = document.getElementById('eval-ano');
                    const selectTurma = document.getElementById('eval-turma');
                    const selectPeriodo = document.getElementById('eval-periodo');
                    if (selectEscola && !selectEscola.value && (currentDocente.escola || matched.escola)) {
                        selectMatchingOption(selectEscola, currentDocente.escola || matched.escola, true);
                    }
                    if (selectAno && !selectAno.value && (currentDocente.ano || matched.ano)) {
                        selectMatchingOption(selectAno, currentDocente.ano || matched.ano);
                    }
                    if (selectTurma && !selectTurma.value && (currentDocente.turma || matched.turma)) {
                        selectMatchingOption(selectTurma, currentDocente.turma || matched.turma);
                    }
                    if (selectPeriodo && !selectPeriodo.value && (currentDocente.turno || matched.turno)) {
                        selectMatchingOption(selectPeriodo, currentDocente.turno || matched.turno);
                    }
                    updateProgressUI();
                    updateStepperUI();
                    if (typeof updateFinalConfirmSummary === 'function') updateFinalConfirmSummary();
                }
            }
        }
        loadProfessorsList();

        // Carrega lista oficial de escolas atualizadas de configuracoes/geral
        async function loadSchoolsConfig() {
            try {
                const snap = await getDoc(doc(db, "configuracoes", "geral"));
                if (snap.exists()) {
                    const data = snap.data();
                    const escolas = data.escolas || [];
                    if (escolas.length > 0) {
                        ['eval-escola', 'quickEscola'].forEach(id => {
                            const selectEl = document.getElementById(id);
                            if (selectEl) {
                                const currentVal = selectEl.value || (id === 'eval-escola' ? (currentDocente?.escola || '') : '');
                                selectEl.innerHTML = '<option value="">Selecione a Escola...</option>' + 
                                    escolas.map(e => `<option value="${e}">${e}</option>`).join('') +
                                    (!escolas.includes('OUTRA') ? '<option value="OUTRA">OUTRA</option>' : '');
                                if (currentVal) {
                                    selectMatchingOption(selectEl, currentVal, true);
                                }
                            }
                        });
                    }
                }
            } catch (e) {
                console.warn("Aviso ao carregar escolas de configuracoes/geral:", e);
            }
        }
        loadSchoolsConfig();

        // Carrega configurações customizadas de questões (Firestore com fallback para localStorage)
        async function loadDynamicQuestionsConfig() {
            let customItems = null;
            try {
                const snap = await getDoc(doc(db, "configuracoes", "questoes_avaliacao"));
                if (snap.exists() && snap.data().items && Array.isArray(snap.data().items) && snap.data().items.length > 0) {
                    customItems = snap.data().items;
                }
            } catch (e) {
                console.warn("Aviso ao carregar configuracoes/questoes_avaliacao do Firestore:", e);
            }

            // Fallback imediato para cache local
            if (!customItems || customItems.length === 0) {
                try {
                    const local = localStorage.getItem('edm_questoes_avaliacao_local');
                    if (local) {
                        const parsed = JSON.parse(local);
                        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
                            customItems = parsed.items;
                        }
                    }
                } catch(e) {}
            }

            if (!customItems || !Array.isArray(customItems) || customItems.length === 0) return;

            function buildQuestionItemContent(q, num, cleanText, reqBadge) {
                const reqAttr = q.required !== false ? 'required' : '';
                let contentHtml = `<p class="question-title"><span class="q-num">${num}.</span> ${cleanText}${reqBadge}</p>`;

                if (q.type === 'text') {
                    contentHtml += `
                        <textarea class="eval-textarea" maxlength="250" name="${q.key}" rows="4" placeholder="Descreva aqui sua resposta..." ${reqAttr}></textarea>
                        <div class="char-counter" data-for="${q.key}">
                            <div class="char-progress-track"><div class="char-progress-bar" style="width: 0%;"></div></div>
                            <div class="char-counter-row">
                                <span class="char-counter-hint"><i class="fas fa-align-left"></i> Máx. 4 linhas</span>
                                <span class="char-counter-stats"><span class="char-counter-badge"><i class="fas fa-keyboard" style="opacity:0.75;"></i> <strong class="char-count">0</strong> / 250 carac.</span></span>
                            </div>
                        </div>
                    `;
                } else if (q.type === 'checkbox') {
                    const opts = Array.isArray(q.options) && q.options.length > 0 ? q.options : ['Sim', 'Não'];
                    contentHtml += `<div class="options-list">` + opts.map(opt => `
                        <label class="option-label"><input type="checkbox" name="${q.key}" value="${escapeHtml(opt)}"> ${escapeHtml(opt)}</label>
                    `).join('') + `</div>`;
                } else {
                    // radio (padrão)
                    const opts = Array.isArray(q.options) && q.options.length > 0 ? q.options : ['Excelente', 'Bom', 'Regular', 'Precisa melhorar'];
                    const gridClass = opts.length <= 4 ? 'options-grid' : 'options-list';
                    const isQ27 = q.key === 'q27';
                    contentHtml += `<div class="${gridClass}">` + opts.map(opt => `
                        <label class="option-label"><input type="radio" name="${q.key}" value="${escapeHtml(opt)}" ${reqAttr} ${isQ27 ? 'onchange="handleQ27Change(this.value)"' : ''}> ${escapeHtml(opt)}</label>
                    `).join('') + `</div>`;
                }
                return contentHtml;
            }

            // Preserva respostas já preenchidas pelo usuário
            const currentDraftValues = {};
            try {
                const form = document.getElementById('evaluationForm');
                if (form) {
                    form.querySelectorAll('input, textarea, select').forEach(inp => {
                        if (!inp.name) return;
                        if (inp.type === 'radio') {
                            if (inp.checked) currentDraftValues[inp.name] = inp.value;
                        } else if (inp.type === 'checkbox') {
                            if (!currentDraftValues[inp.name]) currentDraftValues[inp.name] = [];
                            if (inp.checked) currentDraftValues[inp.name].push(inp.value);
                        } else {
                            if (inp.value) currentDraftValues[inp.name] = inp.value;
                        }
                    });
                }
            } catch(e) {}

            // Atualiza ALL_QUESTION_KEYS dinamicamente para corresponder à matriz carregada
            if (typeof ALL_QUESTION_KEYS !== 'undefined' && Array.isArray(ALL_QUESTION_KEYS)) {
                ALL_QUESTION_KEYS.length = 0;
                customItems.forEach(q => {
                    if (q && q.key) {
                        ALL_QUESTION_KEYS.push({
                            key: q.key,
                            type: q.type || 'radio',
                            label: `Questão ${q.num || q.key.replace(/\D/g, '')}`,
                            required: q.required !== false
                        });
                    }
                });
            }

            // Atualiza STEP_DEFINITIONS dinamicamente por bloco
            if (typeof STEP_DEFINITIONS !== 'undefined' && Array.isArray(STEP_DEFINITIONS)) {
                for (let b = 1; b <= 6; b++) {
                    if (STEP_DEFINITIONS[b]) {
                        STEP_DEFINITIONS[b].questions = customItems
                            .filter(item => (parseInt(item.bloco, 10) || 1) === b)
                            .map(item => item.key);
                    }
                }
            }

            // Renderiza as questões rigorosamente dentro do container de cada bloco (step-pane-1 a 6)
            for (let b = 1; b <= 6; b++) {
                const targetPane = document.getElementById(`step-pane-${b}`);
                if (!targetPane) continue;
                const blockWrap = targetPane.querySelector('.eval-block');
                if (!blockWrap) continue;

                const blockQuestions = customItems.filter(item => (parseInt(item.bloco, 10) || 1) === b);

                // Remove as question-items estáticas/antigas deste bloco
                blockWrap.querySelectorAll('.question-item, .dynamic-question-item, .q28-conditional-box').forEach(el => el.remove());

                // Insere as perguntas do bloco na ordem exata da matriz configurada
                blockQuestions.forEach(q => {
                    if (!q || !q.key) return;
                    const num = q.num || q.key.replace(/\D/g, '');
                    const cleanText = (q.title || '').replace(/^(\(?[\?q]?\d+[\.\)\-:]?\s*)+/i, '').trim();
                    const reqBadge = q.required !== false ? ' <span style="color:#e11d48">*</span>' : '';

                    const qDiv = document.createElement('div');
                    qDiv.className = 'question-item dynamic-question-item';
                    qDiv.setAttribute('data-qkey', q.key);

                    if (q.key === 'q28' || q.type === 'conditional_text') {
                        qDiv.id = 'q28-container';
                        qDiv.className = 'question-item dynamic-question-item q28-conditional-box';
                        qDiv.style.display = 'none';
                        qDiv.innerHTML = `
                            <p class="question-title" style="margin-bottom:8px;"><span class="q-num">${num}.</span> ${cleanText}</p>
                            <textarea class="eval-textarea" maxlength="250" name="${q.key}" id="q28-textarea" rows="4" placeholder="Compartilhe seu motivo para podermos compreender melhor e aprimorar o suporte..."></textarea>
                            <div class="char-counter" data-for="${q.key}">
                                <div class="char-progress-track"><div class="char-progress-bar" style="width: 0%;"></div></div>
                                <div class="char-counter-row">
                                    <span class="char-counter-hint"><i class="fas fa-align-left"></i> Máx. 4 linhas</span>
                                    <span class="char-counter-stats"><span class="char-counter-badge"><i class="fas fa-keyboard" style="opacity:0.75;"></i> <strong class="char-count">0</strong> / 250 carac.</span></span>
                                </div>
                            </div>
                        `;
                    } else {
                        qDiv.innerHTML = buildQuestionItemContent(q, num, cleanText, reqBadge);
                    }
                    blockWrap.appendChild(qDiv);
                });
            }

            // Restaura respostas anteriores
            try {
                Object.keys(currentDraftValues).forEach(k => {
                    const val = currentDraftValues[k];
                    if (Array.isArray(val)) {
                        val.forEach(v => {
                            const chk = document.querySelector(`input[name="${k}"][value="${CSS.escape(v)}"]`);
                            if (chk) {
                                chk.checked = true;
                                chk.closest('.option-label')?.classList.add('checked');
                            }
                        });
                    } else {
                        const r = document.querySelector(`input[type="radio"][name="${k}"][value="${CSS.escape(val)}"]`);
                        if (r) {
                            r.checked = true;
                            r.closest('.option-label')?.classList.add('checked');
                        } else {
                            const inp = document.querySelector(`textarea[name="${k}"], input[name="${k}"]`);
                            if (inp) inp.value = val;
                        }
                    }
                });
            } catch(e) {}

            // Re-executa inicializadores visuais, contadores e rascunho
            if (typeof initOptionSentiments === 'function') {
                initOptionSentiments();
            }
            if (typeof initCharCounters === 'function') {
                initCharCounters();
            }
            if (!isPrintBlank) {
                if (typeof restoreDraft === 'function') {
                    restoreDraft();
                }
            } else {
                if (typeof preparePrintBlankView === 'function') {
                    preparePrintBlankView();
                }
            }
            if (typeof updateProgressUI === 'function') {
                updateProgressUI();
            }
            if (typeof updateStepperMiniCounts === 'function') {
                updateStepperMiniCounts();
            }

            // Sincroniza estado da Q28 condicional se Q27 já estiver marcada
            const q27Val = document.querySelector('input[name="q27"]:checked')?.value || '';
            if (q27Val && typeof window.handleQ27Change === 'function') {
                window.handleQ27Change(q27Val);
            }
        }

        function findTeacherInCache(email, nome) {
            const cleanEmail = (email || '').toLowerCase().trim();
            const cleanNome = normalizeStr(nome);

            if (cleanEmail && professoresListCache.length > 0) {
                const matchByEmail = professoresListCache.find(p => (p.email || '').toLowerCase().trim() === cleanEmail);
                if (matchByEmail) return matchByEmail;
            }

            if (cleanNome && professoresListCache.length > 0) {
                // Correspondência exata (normalizada sem acentos)
                let match = professoresListCache.find(p => normalizeStr(p.nome) === cleanNome);
                if (match) return match;

                // Correspondência parcial segura (se o nome digitado contém ou está contido no nome completo)
                if (cleanNome.length >= 4) {
                    match = professoresListCache.find(p => {
                        const normP = normalizeStr(p.nome);
                        return normP && (normP === cleanNome || normP.startsWith(cleanNome) || cleanNome.startsWith(normP));
                    });
                    if (match) return match;
                }
            }

            return null;
        }

        // Auto-preenchimento e vinculação ao selecionar ou digitar o nome do docente
        function onTeacherNameChange(inputEl, isQuickModal = false) {
            if (!inputEl) return;
            const rawVal = inputEl.value.trim();
            if (!rawVal || rawVal.length < 3) return;

            const matched = findTeacherInCache(null, rawVal);
            if (!matched) return;

            if (isQuickModal) {
                const quickEmail = document.getElementById('quickEmail');
                const quickEscola = document.getElementById('quickEscola');
                if (quickEmail && matched.email && !quickEmail.value) {
                    quickEmail.value = matched.email;
                }
                if (quickEscola && matched.escola && !quickEscola.value) {
                    selectMatchingOption(quickEscola, matched.escola, true);
                }
            } else {
                const evalEmail = document.getElementById('eval-email');
                const evalEscola = document.getElementById('eval-escola');
                const evalAno = document.getElementById('eval-ano');
                const evalTurma = document.getElementById('eval-turma');
                const evalPeriodo = document.getElementById('eval-periodo');
                const evalTurmas = document.getElementById('eval-turmas');
                const evalTelefone = document.getElementById('eval-telefone');

                if (evalEmail && matched.email && !evalEmail.value) {
                    evalEmail.value = matched.email;
                }
                if (evalEscola && matched.escola) {
                    selectMatchingOption(evalEscola, matched.escola, true);
                }
                if (evalAno && matched.ano) {
                    selectMatchingOption(evalAno, matched.ano);
                }
                if (evalTurma && matched.turma) {
                    selectMatchingOption(evalTurma, matched.turma);
                }
                if (evalPeriodo && matched.turno) {
                    selectMatchingOption(evalPeriodo, matched.turno);
                }
                if (evalTurmas) {
                    const tComposta = [matched.ano, matched.turma ? `Turma ${matched.turma}` : '', matched.turno ? `(${matched.turno})` : ''].filter(Boolean).join(' ');
                    if (tComposta) evalTurmas.value = tComposta;
                }
                if (evalTelefone && matched.telefone) {
                    evalTelefone.value = matched.telefone;
                }

                // Se o professor localizado possui e-mail cadastrado, conecta e exibe perfil
                if (matched.email && (!currentDocente || currentDocente.email !== matched.email.toLowerCase())) {
                    setAuthenticatedTeacher({
                        nome: (matched.nome || rawVal).toUpperCase(),
                        email: matched.email.toLowerCase(),
                        escola: matched.escola || '',
                        ano: matched.ano || '',
                        turma: matched.turma || '',
                        turno: matched.turno || '',
                        turmas: matched.turma ? `${matched.ano || ''} ${matched.turma}` : '',
                        isGoogle: false
                    });
                }
            }
        }

        // Auto-preenchimento ao digitar ou colar e-mail
        function onTeacherEmailChange(inputEl, isQuickModal = false) {
            if (!inputEl) return;
            const rawEmail = inputEl.value.trim().toLowerCase();
            if (!rawEmail || !rawEmail.includes('@') || rawEmail.length < 5) return;

            const matched = findTeacherInCache(rawEmail, null);
            if (!matched) return;

            if (isQuickModal) {
                const quickNome = document.getElementById('quickNome');
                const quickEscola = document.getElementById('quickEscola');
                if (quickNome && !quickNome.value) quickNome.value = matched.nome;
                if (quickEscola && !quickEscola.value && matched.escola) {
                    selectMatchingOption(quickEscola, matched.escola, true);
                }
            } else {
                const evalProf = document.getElementById('eval-professor');
                if (evalProf && !evalProf.value) evalProf.value = matched.nome;
                onTeacherNameChange(evalProf || { value: matched.nome }, false);
            }
        }

        // Verifica se o(a) professor(a) já realizou e enviou a avaliação (limite de 1 resposta)
        async function checkExistingSubmission(email, nome) {
            if (!email && !nome) return null;
            const cleanEmail = (email || '').toLowerCase().trim();
            const cleanNome = normalizeStr(nome);
            const docId = cleanEmail ? cleanEmail.replace(/[^a-z0-9]/g, '_') : null;

            try {
                // 1. Verificação direta pelo docId do e-mail no Firestore (O(1))
                if (docId) {
                    const snap = await getDoc(doc(db, "avaliacoes_2026", docId));
                    if (snap.exists()) {
                        return { id: snap.id, ...snap.data() };
                    }
                }

                // 2. Verificação por query de e-mail (caso tenha sido salvo anteriormente com addDoc)
                if (cleanEmail) {
                    const qEmail = query(collection(db, "avaliacoes_2026"), where("email", "==", cleanEmail));
                    const snapEmail = await getDocs(qEmail);
                    if (!snapEmail.empty) {
                        const first = snapEmail.docs[0];
                        return { id: first.id, ...first.data() };
                    }
                }

                // 3. Verificação por query de nome do professor
                if (cleanNome) {
                    const qNome = query(collection(db, "avaliacoes_2026"), where("professor", "==", cleanNome));
                    const snapNome = await getDocs(qNome);
                    if (!snapNome.empty) {
                        const first = snapNome.docs[0];
                        return { id: first.id, ...first.data() };
                    }
                }
            } catch (e) {
                console.warn("Aviso ao verificar avaliação existente no Firestore:", e);
            }

            // 4. Verificação em cache local do dispositivo
            try {
                if (docId) {
                    const localCached = localStorage.getItem('edm_avaliacao_enviada_' + docId);
                    if (localCached) return JSON.parse(localCached);
                }
                const localSaved = JSON.parse(localStorage.getItem('edm_avaliacoes_submetidas') || '[]');
                const found = localSaved.find(a => 
                    (cleanEmail && (a.email || '').toLowerCase().trim() === cleanEmail) ||
                    (cleanNome && normalizeStr(a.professor) === cleanNome)
                );
                if (found) return found;
            } catch (e) {}

            return null;
        }

        // Exibe o painel de "Avaliação Já Enviada" bloqueando novo preenchimento
        function showAlreadySubmittedCard(existing) {
            window._lastFoundExisting = existing;
            const card = document.getElementById('alreadySubmittedCard');
            const form = document.getElementById('evaluationForm');
            const progressBox = document.getElementById('evalProgressBox');
            const stepper = document.getElementById('evalStepperContainer');

            if (card) {
                const protoEl = document.getElementById('alreadyProtocol');
                const teacherEl = document.getElementById('alreadyTeacher');
                const emailEl = document.getElementById('alreadyEmail');
                const escolaEl = document.getElementById('alreadyEscola');
                const dataEl = document.getElementById('alreadyData');

                if (protoEl) protoEl.textContent = existing.protocolo || existing.authCode || 'EDM-2026';
                if (teacherEl) teacherEl.textContent = existing.professor || currentDocente?.nome || '-';
                if (emailEl) emailEl.textContent = existing.email || currentDocente?.email || '-';
                if (escolaEl) escolaEl.textContent = existing.escola || currentDocente?.escola || '-';
                if (dataEl) dataEl.textContent = existing.timestamp || (existing.createdAt ? new Date(existing.createdAt).toLocaleString('pt-BR') : '-') || '-';
                card.style.display = 'block';
            }

            if (form) form.style.display = 'none';
            if (progressBox) progressBox.style.display = 'none';
            if (stepper) stepper.style.display = 'none';

            // Atualiza status do Card de Presença no topo
            const presenceBadge = document.getElementById('presenceStatusBadge');
            if (presenceBadge) {
                presenceBadge.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
                presenceBadge.style.color = '#059669';
                presenceBadge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
                presenceBadge.innerHTML = '<i class="fas fa-check-double"></i> Presença no Encontro: CONFIRMADA (Avaliação já enviada)';
            }
        }

        function hideAlreadySubmittedCard() {
            const card = document.getElementById('alreadySubmittedCard');
            const form = document.getElementById('evaluationForm');
            const progressBox = document.getElementById('evalProgressBox');
            const stepper = document.getElementById('evalStepperContainer');

            if (card) card.style.display = 'none';
            if (form) form.style.display = 'block';
            if (progressBox) progressBox.style.display = 'block';
            if (stepper) stepper.style.display = 'block';
        }

        // Atualiza a interface com o Docente Autenticado
        function setAuthenticatedTeacher(profile) {
            if (!profile) return;

            // Se o e-mail não veio no perfil, tenta resgatar dos campos
            if (!profile.email) {
                const evalEmail = document.getElementById('eval-email')?.value.trim();
                const quickEmail = document.getElementById('quickEmail')?.value.trim();
                if (evalEmail) profile.email = evalEmail;
                else if (quickEmail) profile.email = quickEmail;
            }

            if (profile.nome) {
                profile.nome = profile.nome.replace(/[^a-zA-ZÀ-ÿ\s']/g, '').toUpperCase();
            }

            // Preenche os campos de identificação do formulário
            const inputProf = document.getElementById('eval-professor');
            const inputEmail = document.getElementById('eval-email');
            const selectEscola = document.getElementById('eval-escola');
            const selectAno = document.getElementById('eval-ano');
            const selectTurma = document.getElementById('eval-turma');
            const selectPeriodo = document.getElementById('eval-periodo');
            const badgeEmailLock = document.getElementById('badgeEmailLock');

            if (inputProf && profile.nome) inputProf.value = profile.nome;
            if (inputEmail && profile.email) inputEmail.value = profile.email;
            if (selectEscola && profile.escola) {
                selectMatchingOption(selectEscola, profile.escola, true);
            }
            if (selectAno && profile.ano) {
                selectMatchingOption(selectAno, profile.ano);
            }
            if (selectTurma && profile.turma) {
                selectMatchingOption(selectTurma, profile.turma);
            }
            if (selectPeriodo && (profile.turno || profile.periodo)) {
                selectMatchingOption(selectPeriodo, profile.turno || profile.periodo);
            }

            // Controle de edição do e-mail
            if (inputEmail) {
                if (profile.isGoogle) {
                    inputEmail.readOnly = true;
                    inputEmail.classList.add('input-readonly');
                    if (badgeEmailLock) badgeEmailLock.style.display = 'inline-flex';
                } else {
                    inputEmail.readOnly = false;
                    inputEmail.classList.remove('input-readonly');
                    if (badgeEmailLock) badgeEmailLock.style.display = 'none';
                }
            }

            // Se ainda não temos e-mail, permite que o docente digite
            if (!profile.email) {
                return;
            }

            currentDocente = profile;
            sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(profile));

            // Salva na lista de perfis recentes do aparelho
            try {
                let recents = JSON.parse(localStorage.getItem(RECENT_PROFILES_KEY) || '[]');
                recents = recents.filter(r => (r.email || '').toLowerCase() !== profile.email.toLowerCase());
                recents.unshift({
                    nome: profile.nome,
                    email: profile.email,
                    escola: profile.escola || ''
                });
                localStorage.setItem(RECENT_PROFILES_KEY, JSON.stringify(recents.slice(0, 5)));
            } catch (e) {
                console.warn("Aviso ao salvar perfil recente:", e);
            }

            // Atualiza Card de Perfil na página
            const chamadaBanner = document.getElementById('chamadaBanner');
            const docenteCard = document.getElementById('docenteConnectedCard');
            const docenteNome = document.getElementById('docenteNome');
            const docenteEmail = document.getElementById('docenteEmail');
            const docenteEscolaTag = document.getElementById('docenteEscolaTag');
            const docenteAvatarImg = document.getElementById('docenteAvatarImg');
            const docenteAvatarFallback = document.getElementById('docenteAvatarFallback');

            if (chamadaBanner) chamadaBanner.style.display = 'none';
            if (docenteCard) docenteCard.style.display = 'flex';
            if (docenteNome) docenteNome.textContent = profile.nome;
            if (docenteEmail) docenteEmail.textContent = profile.email;
            if (docenteEscolaTag) {
                const schoolName = profile.escola ? `Escola ${profile.escola}` : 'Escola vinculada';
                docenteEscolaTag.innerHTML = `<i class="fas fa-school"></i> ${schoolName}`;
            }

            if (profile.photoURL && docenteAvatarImg) {
                docenteAvatarImg.src = profile.photoURL;
                docenteAvatarImg.style.display = 'block';
                if (docenteAvatarFallback) docenteAvatarFallback.style.display = 'none';
            } else if (docenteAvatarFallback) {
                const initials = profile.nome ? profile.nome.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('') : 'P';
                docenteAvatarFallback.textContent = initials;
                docenteAvatarFallback.style.display = 'flex';
                if (docenteAvatarImg) docenteAvatarImg.style.display = 'none';
            }

            // Fecha modal de identificação
            window.closeAuthGateModal();
            updateProgressUI();
            updateStepperUI();

            // Verifica se o docente já enviou a avaliação anteriormente (limite de 1 resposta por professor)
            checkExistingSubmission(profile.email, profile.nome).then(existing => {
                if (existing) {
                    showAlreadySubmittedCard(existing);
                } else {
                    hideAlreadySubmittedCard();
                    saveDraft();
                    checkCloudDraft(profile.email);
                }
            }).catch(err => {
                console.warn("Aviso ao checar envio anterior:", err);
                hideAlreadySubmittedCard();
                saveDraft();
                checkCloudDraft(profile.email);
            });
        }

        // Renderiza perfis recentes no modal de identificação rápida (desativado a pedido)
        function renderRecentProfiles() {
            const wrap = document.getElementById('quickRecentProfilesWrap');
            if (wrap) wrap.style.display = 'none';
        }

        function escapeHtml(str) {
            if (!str) return '';
            return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
        }

        // Abertura e Fechamento do Modal
        window.openAuthGateModal = () => {
            if (typeof isPrintBlank !== 'undefined' && isPrintBlank) return;
            const modal = document.getElementById('authGateModal');
            if (modal) modal.style.display = 'block';
            renderRecentProfiles();
        };

        window.closeAuthGateModal = () => {
            const modal = document.getElementById('authGateModal');
            if (modal) modal.style.display = 'none';
        };

        // Selecionar perfil rápido
        window.selectQuickProfile = (nome, email, escola) => {
            const matched = findTeacherInCache(email, nome);
            setAuthenticatedTeacher({
                nome: (matched?.nome || nome).toUpperCase(),
                email: (email || '').toLowerCase(),
                escola: escola || matched?.escola || '',
                ano: matched?.ano || '',
                turma: matched?.turma || '',
                turno: matched?.turno || '',
                turmas: matched?.turma ? `${matched.ano || ''} ${matched.turma}` : '',
                isGoogle: false
            });
        };

        // Login Oficial com a Conta Google
        window.handleGoogleSignIn = async () => {
            const provider = new GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });
            provider.addScope('email');
            provider.addScope('profile');

            const btn = document.getElementById('btnGoogleAuthAction');
            const originalHtml = btn ? btn.innerHTML : '';
            if (window.location.hostname === '127.0.0.1') {
                const targetUrl = window.location.href.replace('127.0.0.1', 'localhost');
                if (confirm("O Google Authentication bloqueia o endereço '127.0.0.1' por segurança, mas aceita normalmente por 'localhost'.\n\nDeseja alternar agora para 'localhost'?")) {
                    window.location.href = targetUrl;
                    return;
                }
            }

            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Conectando à Conta Google...';
            }

            try {
                const result = await signInWithPopup(auth, provider);
                const user = result.user;
                const matched = findTeacherInCache(user.email, user.displayName);

                const profile = {
                    nome: (matched?.nome || user.displayName || 'Professor(a)').toUpperCase(),
                    email: (user.email || '').toLowerCase(),
                    escola: matched?.escola || '',
                    ano: matched?.ano || '',
                    turma: matched?.turma || '',
                    turno: matched?.turno || '',
                    turmas: matched?.turma ? `${matched.ano || ''} ${matched.turma}` : '',
                    photoURL: user.photoURL || null,
                    isGoogle: true
                };

                setAuthenticatedTeacher(profile);
            } catch (err) {
                console.error("Erro no login Google:", err);
                if (err.code === 'auth/popup-blocked' || err.code === 'auth/cancelled-popup-request') {
                    console.warn("Popup bloqueado, acionando redirect...");
                    await signInWithRedirect(auth, provider);
                    return;
                }
                const isUnauthorized = err.code === 'auth/unauthorized-domain' || 
                    (err.message && err.message.toLowerCase().includes('unauthorized-domain'));
                if (isUnauthorized && window.location.hostname === '127.0.0.1') {
                    const targetUrl = window.location.href.replace('127.0.0.1', 'localhost');
                    if (confirm("O Google bloqueia autenticação por '127.0.0.1'. Deseja abrir por 'localhost' agora?")) {
                        window.location.href = targetUrl;
                        return;
                    }
                }
                if (err.code !== 'auth/popup-closed-by-user') {
                    alert("Aviso de Login Google: " + (err.message || err.code) + "\nVocê pode usar a identificação rápida abaixo se preferir.");
                }
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = originalHtml;
                }
            }
        };

        // Envio do Formulário de Identificação Rápida
        window.handleQuickAuthSubmit = (e) => {
            e.preventDefault();
            const email = document.getElementById('quickEmail').value.trim();
            const nome = document.getElementById('quickNome').value.trim();
            const escola = document.getElementById('quickEscola').value;

            if (!email || !nome) {
                alert("Por favor, preencha seu e-mail e nome completo.");
                return;
            }

            const matched = findTeacherInCache(email, nome);
            const profile = {
                nome: (matched?.nome || nome).toUpperCase(),
                email: email.toLowerCase(),
                escola: escola || matched?.escola || '',
                ano: matched?.ano || '',
                turma: matched?.turma || '',
                turno: matched?.turno || '',
                turmas: matched?.turma ? `${matched.ano || ''} ${matched.turma}` : '',
                isGoogle: false
            };

            setAuthenticatedTeacher(profile);
        };

        // Logout / Trocar de Conta
        window.handleLogout = async () => {
            try {
                await signOut(auth);
            } catch (e) {
                console.warn("Aviso no signOut:", e);
            }

            currentDocente = null;
            sessionStorage.removeItem(AUTH_SESSION_KEY);
            localStorage.removeItem(AUTH_SESSION_KEY);

            const chamadaBanner = document.getElementById('chamadaBanner');
            const docenteCard = document.getElementById('docenteConnectedCard');
            if (chamadaBanner) chamadaBanner.style.display = 'flex';
            if (docenteCard) docenteCard.style.display = 'none';

            const inputProf = document.getElementById('eval-professor');
            const inputEmail = document.getElementById('eval-email');
            const selectEscola = document.getElementById('eval-escola');
            const selectAno = document.getElementById('eval-ano');
            const selectTurma = document.getElementById('eval-turma');
            const selectPeriodo = document.getElementById('eval-periodo');
            if (inputProf) inputProf.value = '';
            if (inputEmail) inputEmail.value = '';
            if (selectEscola) selectEscola.value = '';
            if (selectAno) selectAno.value = '';
            if (selectTurma) selectTurma.value = '';
            if (selectPeriodo) selectPeriodo.value = '';

            hideAlreadySubmittedCard();
            window._lastFoundExisting = null;

            currentStep = 0;
            goToStep(0, true);

            window.openAuthGateModal();
        };

        // Verificar resultado de redirect (se aplicável para celulares) - Não-bloqueante
        getRedirectResult(auth).then(redirectResult => {
            if (redirectResult && redirectResult.user) {
                const user = redirectResult.user;
                const matched = findTeacherInCache(user.email, user.displayName);
                setAuthenticatedTeacher({
                    nome: (matched?.nome || user.displayName || 'Professor(a)').toUpperCase(),
                    email: (user.email || '').toLowerCase(),
                    escola: matched?.escola || '',
                    turmas: matched?.turma ? `${matched.ano || ''} ${matched.turma}` : '',
                    photoURL: user.photoURL || null,
                    isGoogle: true
                });
            }
        }).catch(e => {
            console.warn("Aviso getRedirectResult:", e);
        });

        // Se o usuário já clicou em perfil recente antes da conclusão do carregamento do módulo
        if (window._pendingQuickProfile) {
            const p = window._pendingQuickProfile;
            window._pendingQuickProfile = null;
            window.selectQuickProfile(p.nome, p.email, p.escola);
        } else {
            const activeSession = sessionStorage.getItem(AUTH_SESSION_KEY);
            if (activeSession) {
                try {
                    const parsed = JSON.parse(activeSession);
                    if (parsed && parsed.email) {
                        setAuthenticatedTeacher(parsed);
                    }
                } catch (e) {}
            } else {
                window.openAuthGateModal();
            }
        }

        // Monitorar estado de autenticação do Firebase
        onAuthStateChanged(auth, (user) => {
            if (user) {
                const matched = findTeacherInCache(user.email, user.displayName);
                setAuthenticatedTeacher({
                    nome: (matched?.nome || user.displayName || 'Professor(a)').toUpperCase(),
                    email: (user.email || '').toLowerCase(),
                    escola: matched?.escola || '',
                    turmas: matched?.turma ? `${matched.ano || ''} ${matched.turma}` : '',
                    photoURL: user.photoURL || null,
                    isGoogle: true
                });
            } else {
                // Se não há usuário do Firebase Auth, verifica se há sessão ativa nesta aba
                const activeSession = sessionStorage.getItem(AUTH_SESSION_KEY);
                if (activeSession) {
                    try {
                        const parsed = JSON.parse(activeSession);
                        if (parsed && parsed.email) {
                            setAuthenticatedTeacher(parsed);
                            return;
                        }
                    } catch (e) {}
                }

                // Se não estiver logado nesta sessão, abre o modal de identificação
                window.openAuthGateModal();
            }
        });

        // ==========================================================================
        // CONTROLE DE PERGUNTAS, PROGRESSO E VALIDAÇÃO ESTRITA DE PREENCHIMENTO
        // A PRESENÇA SÓ É REGISTRADA SE O FORMULÁRIO FOR 100% PREENCHIDO
        // ==========================================================================

        let ALL_QUESTION_KEYS = [
            { key: 'q1', type: 'radio', label: 'Questão 1 (Planejamento)' },
            { key: 'q2', type: 'radio', label: 'Questão 2 (Conteúdos e Habilidades)' },
            { key: 'q3', type: 'radio', label: 'Questão 3 (Tempo de Aula)' },
            { key: 'q4', type: 'text', label: 'Questão 4 (Dificuldades no Planejamento)' },
            { key: 'q5', type: 'radio', label: 'Questão 5 (Propostas e Metodologias)' },
            { key: 'q6', type: 'checkbox', label: 'Questão 6 (Estratégias de Maior Interesse)' },
            { key: 'q7', type: 'radio', label: 'Questão 7 (Recursos Tecnológicos)' },
            { key: 'q8', type: 'text', label: 'Questão 8 (Experiências de Sucesso)' },
            { key: 'q9', type: 'radio', label: 'Questão 9 (Aproveitamento dos Alunos)' },
            { key: 'q10', type: 'radio', label: 'Questão 10 (Avanços dos Alunos)' },
            { key: 'q11', type: 'checkbox', label: 'Questão 11 (Aspectos de Maior Desenvolvimento)' },
            { key: 'q12', type: 'radio', label: 'Questão 12 (Interesse e Envolvimento)' },
            { key: 'q13', type: 'text', label: 'Questão 13 (Aprendizagens mais Significativas)' },
            { key: 'q14', type: 'checkbox', label: 'Questão 14 (Principais Desafios)' },
            { key: 'q15', type: 'radio', label: 'Questão 15 (Orientações e Materiais)' },
            { key: 'q16', type: 'text', label: 'Questão 16 (Recursos e Formações para 2027)' },
            { key: 'q17', type: 'radio', label: 'Questão 17 (Envolvimento Docente)' },
            { key: 'q18', type: 'radio', label: 'Questão 18 (Segurança e Preparo)' },
            { key: 'q19', type: 'radio', label: 'Questão 19 (Diversificação de Estratégias)' },
            { key: 'q20', type: 'radio', label: 'Questão 20 (Acompanhamento dos Alunos)' },
            { key: 'q21', type: 'radio', label: 'Questão 21 (Contribuição para Autonomia)' },
            { key: 'q22', type: 'text', label: 'Questão 22 (O que Realizou Bem / Faria Diferente)' },
            { key: 'q23', type: 'text', label: 'Questão 23 (Aspecto a Investir em 2027)' },
            { key: 'q24', type: 'text', label: 'Questão 24 (Mudanças Necessárias)' },
            { key: 'q25', type: 'text', label: 'Questão 25 (Sugestão para a Rede)' },
            { key: 'q26', type: 'text', label: 'Questão 26 (Definição da Experiência)' },
            { key: 'q27', type: 'radio', label: 'Questão 27 (Continuidade em 2027)' },
            { key: 'q28', type: 'conditional_text', label: 'Questão 28 (Motivo da Dúvida/Não)' }
        ];

        function getTotalApplicableQuestions() {
            const q27Val = document.querySelector('input[name="q27"]:checked')?.value || '';
            const needsQ28 = (q27Val.includes('Não') || q27Val.includes('dúvida'));
            return ALL_QUESTION_KEYS.filter(q => q.key !== 'q28' || needsQ28).length;
        }

        // Atualiza a Barra de Progresso Visual
        function updateProgressUI() {
            const totalQuestions = getTotalApplicableQuestions();
            let answeredCount = 0;

            ALL_QUESTION_KEYS.forEach(q => {
                const isAnswered = isQuestionAnswered(q.key);
                const el = document.querySelector(`[name="${q.key}"]`) || document.getElementById(q.key);
                const qItem = el ? el.closest('.question-item') : null;
                if (qItem) {
                    qItem.classList.toggle('q-answered', isAnswered);
                }

                if (q.key === 'q28') {
                    const q27ValCur = document.querySelector('input[name="q27"]:checked')?.value || '';
                    const needsQ28Cur = (q27ValCur.includes('Não') || q27ValCur.includes('dúvida'));
                    if (needsQ28Cur && isAnswered) {
                        answeredCount++;
                    }
                    return;
                }

                if (isAnswered) answeredCount++;
            });

            const pct = totalQuestions > 0 ? Math.min(100, Math.round((answeredCount / totalQuestions) * 100)) : 0;
            const bar = document.getElementById('evalProgressBar');
            const txt = document.getElementById('evalProgressText');
            const badge = document.getElementById('evalProgressStatusBadge');
            const badgePct = document.getElementById('evalProgressBadgePct');
            const floatCount = document.getElementById('floatingMapCount');
            const mapSumTxt = document.getElementById('mapSummaryCount');

            if (bar) {
                bar.style.width = pct + '%';
                bar.classList.toggle('celebrate', pct >= 100);
            }
            if (badgePct) {
                badgePct.textContent = pct + '%';
                badgePct.classList.toggle('celebrate', pct >= 100);
                if (pct >= 100) {
                    badgePct.style.background = '#10b981';
                    badgePct.style.color = '#ffffff';
                    badgePct.style.borderColor = '#059669';
                } else {
                    badgePct.style.background = '#2563eb';
                    badgePct.style.color = '#ffffff';
                    badgePct.style.borderColor = '#1d4ed8';
                }
            }
            if (txt) txt.textContent = `${answeredCount} de ${totalQuestions} respondidas`;
            if (floatCount) floatCount.textContent = `${answeredCount}/${totalQuestions}`;
            if (mapSumTxt) mapSumTxt.textContent = `${answeredCount} de ${totalQuestions} respondidas`;

            if (badge) {
                badge.classList.toggle('celebrate', pct >= 100);
                if (pct >= 100) {
                    badge.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
                    badge.style.color = '#059669';
                    badge.innerHTML = '<i class="fas fa-circle-check"></i> 100% Preenchido! Pronto para enviar.';
                } else {
                    badge.style.backgroundColor = 'rgba(245, 158, 11, 0.15)';
                    badge.style.color = '#b45309';
                    badge.innerHTML = '<i class="fas fa-hourglass-half"></i> 100% confirma presença';
                }
            }

            // Atualiza Tempo Estimado Restante
            const estTimeEl = document.getElementById('evalProgressEstimatedTime');
            if (estTimeEl) {
                const unanswered = Math.max(0, totalQuestions - answeredCount);
                if (unanswered === 0) {
                    estTimeEl.innerHTML = '<i class="fas fa-circle-check" style="color: #10b981;"></i> Pronto para envio!';
                    estTimeEl.style.color = '#059669';
                } else {
                    const estMins = Math.max(1, Math.ceil(unanswered * 0.4));
                    estTimeEl.innerHTML = `<i class="fas fa-stopwatch" style="color: #3b82f6;"></i> ~${estMins} min restantes`;
                    estTimeEl.style.color = 'var(--text-secondary)';
                }
            }

            updateStepperUI();
            if (typeof updateFloatingQuickNav === 'function') {
                updateFloatingQuickNav();
            }

            // Dispara feedback visual comemorativo no momento em que o bloco atual atinge 100%
            if (typeof isStepComplete === 'function' && typeof triggerBlockCelebration === 'function') {
                if (isStepComplete(currentStep) && !celebratedSteps.has(currentStep) && currentStep < 6) {
                    triggerBlockCelebration(currentStep);
                }
            }
        }

        // ==========================================================================
        // CONTROLE DA PAGINAÇÃO POR BLOCOS (WIZARD / MULTI-STEP FORM)
        // ==========================================================================
        let currentStep = 0;
        const TOTAL_STEPS = 7;

        let STEP_DEFINITIONS = [
            { index: 0, title: "Identificação", label: "Identificação", questions: [] },
            { index: 1, title: "Bloco 1", label: "Bloco 1", questions: ['q1', 'q2', 'q3', 'q4'] },
            { index: 2, title: "Bloco 2", label: "Bloco 2", questions: ['q5', 'q6', 'q7', 'q8'] },
            { index: 3, title: "Bloco 3", label: "Bloco 3", questions: ['q9', 'q10', 'q11', 'q12', 'q13'] },
            { index: 4, title: "Bloco 4", label: "Bloco 4", questions: ['q14', 'q15', 'q16'] },
            { index: 5, title: "Bloco 5", label: "Bloco 5", questions: ['q17', 'q18', 'q19', 'q20', 'q21', 'q22', 'q23'] },
            { index: 6, title: "Bloco 6 & Envio", label: "Bloco 6 & Envio", questions: ['q24', 'q25', 'q26', 'q27', 'q28'] }
        ];

        loadDynamicQuestionsConfig();

        function isQuestionAnswered(qKey) {
            const q = ALL_QUESTION_KEYS.find(item => item.key === qKey);
            if (!q) return true;

            if (q.key === 'q28') {
                const q27Val = document.querySelector('input[name="q27"]:checked')?.value || '';
                if (q27Val.includes('Não') || q27Val.includes('dúvida')) {
                    const text = document.querySelector('[name="q28"]')?.value.trim();
                    return !!text;
                }
                return true;
            }

            if (q.type === 'radio') {
                return !!document.querySelector(`input[name="${q.key}"]:checked`);
            } else if (q.type === 'checkbox') {
                const checkedBoxes = document.querySelectorAll(`input[name="${q.key}"]:checked`);
                const outrosCheck = document.getElementById(`${q.key}-outros-check`);
                const outrosText = document.getElementById(`${q.key}-outros-text`);
                return checkedBoxes.length > 0 || !!(outrosCheck && outrosCheck.checked && outrosText && outrosText.value.trim());
            } else if (q.type === 'text') {
                const val = document.querySelector(`[name="${q.key}"]`)?.value.trim();
                return !!(val && val.length > 0);
            }
            return true;
        }

        function isStepComplete(stepIdx) {
            if (stepIdx === 0) {
                const prof = document.getElementById('eval-professor')?.value.trim() || currentDocente?.nome;
                const email = document.getElementById('eval-email')?.value.trim() || currentDocente?.email;
                const escola = document.getElementById('eval-escola')?.value || currentDocente?.escola;
                const ano = document.getElementById('eval-ano')?.value || currentDocente?.ano;
                const turma = document.getElementById('eval-turma')?.value || currentDocente?.turma;
                const periodo = document.getElementById('eval-periodo')?.value || currentDocente?.turno || currentDocente?.periodo;
                return !!(prof && email && escola && ano && turma && periodo);
            }

            const stepDef = STEP_DEFINITIONS[stepIdx];
            if (!stepDef) return true;
            return stepDef.questions.every(k => isQuestionAnswered(k));
        }

        function validateStep(stepIdx) {
            if (stepIdx === 0) {
                const prof = document.getElementById('eval-professor');
                const email = document.getElementById('eval-email');
                const escola = document.getElementById('eval-escola');
                const ano = document.getElementById('eval-ano');
                const turma = document.getElementById('eval-turma');
                const periodo = document.getElementById('eval-periodo');

                if (!prof?.value.trim()) return { valid: false, message: "Por favor, informe seu nome completo na identificação.", element: prof };
                if (!email?.value.trim()) return { valid: false, message: "Por favor, informe seu e-mail institucional na identificação (ou conecte com a Conta Google).", element: email };
                if (!escola?.value) return { valid: false, message: "Por favor, selecione a Escola de atuação.", element: escola };
                if (!ano?.value) return { valid: false, message: "Por favor, selecione o Ano de atuação.", element: ano };
                if (!turma?.value) return { valid: false, message: "Por favor, selecione a Turma de atuação.", element: turma };
                if (!periodo?.value) return { valid: false, message: "Por favor, selecione o Período / Turno.", element: periodo };

                // Auto-sincroniza currentDocente caso ainda não esteja instanciado
                if (!currentDocente || !currentDocente.email) {
                    setAuthenticatedTeacher({
                        nome: prof.value.trim().toUpperCase(),
                        email: email.value.trim().toLowerCase(),
                        escola: escola.value,
                        ano: ano.value,
                        turma: turma.value,
                        turno: periodo.value,
                        turmas: turma.value ? `${ano.value} ${turma.value}` : '',
                        isGoogle: false
                    });
                }

                return { valid: true };
            }

            const stepDef = STEP_DEFINITIONS[stepIdx];
            if (!stepDef) return { valid: true };

            for (let qKey of stepDef.questions) {
                const q = ALL_QUESTION_KEYS.find(item => item.key === qKey);
                if (!q) continue;
                if (q.required === false && q.key !== 'q28') continue;

                if (q.key === 'q28') {
                    const q27Val = document.querySelector('input[name="q27"]:checked')?.value || '';
                    if (q27Val.includes('Não') || q27Val.includes('dúvida')) {
                        const q28El = document.querySelector('[name="q28"]');
                        if (!q28El || !q28El.value.trim()) {
                            return {
                                valid: false,
                                message: `Por favor, responda à ${q.label} antes de avançar.`,
                                element: q28El?.closest('.question-item') || q28El
                            };
                        }
                    }
                    continue;
                }

                if (q.type === 'radio') {
                    const checked = document.querySelector(`input[name="${q.key}"]:checked`);
                    if (!checked) {
                        const container = document.querySelector(`input[name="${q.key}"]`)?.closest('.question-item');
                        return {
                            valid: false,
                            message: `Por favor, responda à ${q.label} antes de avançar.`,
                            element: container
                        };
                    }
                } else if (q.type === 'checkbox') {
                    const checkedBoxes = document.querySelectorAll(`input[name="${q.key}"]:checked`);
                    const outrosCheck = document.getElementById(`${q.key}-outros-check`);
                    const outrosText = document.getElementById(`${q.key}-outros-text`);
                    const hasOutros = outrosCheck && outrosCheck.checked && outrosText && outrosText.value.trim();
                    if (checkedBoxes.length === 0 && !hasOutros) {
                        const container = document.querySelector(`input[name="${q.key}"]`)?.closest('.question-item');
                        return {
                            valid: false,
                            message: `Por favor, selecione ao menos uma opção na ${q.label} antes de avançar.`,
                            element: container
                        };
                    }
                } else if (q.type === 'text') {
                    const textEl = document.querySelector(`[name="${q.key}"]`);
                    if (!textEl || !textEl.value.trim()) {
                        return {
                            valid: false,
                            message: `Por favor, responda à reflexão da ${q.label} antes de avançar.`,
                            element: textEl?.closest('.question-item') || textEl
                        };
                    }
                    if (textEl.value.length > 250) {
                        return {
                            valid: false,
                            message: `A resposta da ${q.label} ultrapassou o limite máximo de 250 caracteres (atual: ${textEl.value.length}). Por favor, resuma o texto para avançar.`,
                            element: textEl?.closest('.question-item') || textEl
                        };
                    }
                    if (textEl.value.split('\n').length > 4) {
                        return {
                            valid: false,
                            message: `A resposta da ${q.label} ultrapassou o limite máximo de 4 linhas. Por favor, resuma o texto para avançar.`,
                            element: textEl?.closest('.question-item') || textEl
                        };
                    }
                }
            }

            return { valid: true };
        }

        function updateStepperUI() {
            for (let i = 0; i < TOTAL_STEPS; i++) {
                const btn = document.getElementById(`step-btn-${i}`);
                const badge = document.getElementById(`step-badge-${i}`);
                if (!btn || !badge) continue;

                const completed = isStepComplete(i);

                btn.classList.toggle('active', i === currentStep);
                btn.classList.toggle('completed', completed);

                if (completed) {
                    badge.innerHTML = '<i class="fas fa-check"></i>';
                } else if (i === 0) {
                    badge.innerHTML = '<i class="fas fa-id-card"></i>';
                } else {
                    badge.textContent = i;
                }
            }
        }

        // ==========================================================================
        // MAPA DAS 28 QUESTÕES (DRAWER / POPUP INTERATIVO)
        // ==========================================================================
        window.toggleQuestionsMap = (open) => {
            const modal = document.getElementById('questionsMapModal');
            if (!modal) return;
            const shouldOpen = open !== undefined ? open : modal.style.display !== 'block';
            modal.style.display = shouldOpen ? 'block' : 'none';
            if (shouldOpen) {
                updateQuestionsMapUI();
            }
        };

        window.updateQuestionsMapUI = () => {
            const container = document.getElementById('mapBlocksContainer');
            if (!container) return;

            const totalQuestions = getTotalApplicableQuestions();
            const q27Val = document.querySelector('input[name="q27"]:checked')?.value || '';
            const q28Applicable = (q27Val.includes('Não') || q27Val.includes('dúvida'));

            let html = '';
            // Identificação
            const identComplete = isStepComplete(0);
            html += `
                <div class="map-block-section">
                    <div class="map-block-title">
                        <span><i class="fas fa-id-card"></i> Identificação Inicial</span>
                        <span style="color: ${identComplete ? '#10b981' : '#f59e0b'}; font-size: 0.75rem;">
                            ${identComplete ? '<i class="fas fa-check"></i> Preenchida' : '<i class="fas fa-clock"></i> Pendente'}
                        </span>
                    </div>
                    <div class="map-pills-grid">
                        <button type="button" class="q-map-pill ${identComplete ? 'answered' : 'pending'} ${currentStep === 0 ? 'current-step' : ''}" onclick="jumpToStep(0)" style="width: auto; padding: 0 12px; gap: 6px;">
                            <i class="fas fa-user-check"></i> Dados do Docente & Escola
                        </button>
                    </div>
                </div>
            `;

            // Blocos 1 a 6
            for (let i = 1; i <= 6; i++) {
                const stepDef = STEP_DEFINITIONS[i];
                if (!stepDef) continue;
                const blockComplete = isStepComplete(i);

                html += `
                    <div class="map-block-section">
                        <div class="map-block-title">
                            <span><strong>Bloco ${i}:</strong> ${escapeHtml(stepDef.label || stepDef.title)}</span>
                            <span style="color: ${blockComplete ? '#10b981' : 'var(--text-secondary)'}; font-size: 0.75rem;">
                                ${blockComplete ? '<i class="fas fa-check"></i> Concluído' : ''}
                            </span>
                        </div>
                        <div class="map-pills-grid">
                            ${stepDef.questions.map(qKey => {
                                const num = qKey.replace('q', '');
                                const isCurrent = (i === currentStep);
                                const isQ28 = (qKey === 'q28');

                                if (isQ28 && !q28Applicable) {
                                    return `
                                        <button type="button" class="q-map-pill answered" onclick="jumpToQuestion('${qKey}', ${i})" title="Questão 28 (Opcional - dispensada pela sua resposta na Q27)" style="opacity: 0.7; border-style: dashed;">
                                            Q28 <span style="font-size: 0.65rem; opacity: 0.8;">(Disp.)</span>
                                        </button>
                                    `;
                                }

                                const answered = isQuestionAnswered(qKey);
                                return `
                                    <button type="button" class="q-map-pill ${answered ? 'answered' : 'pending'} ${isCurrent ? 'current-step' : ''}" onclick="jumpToQuestion('${qKey}', ${i})" title="Questão ${num}">
                                        Q${num}
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            container.innerHTML = html;

            let answeredCount = 0;
            ALL_QUESTION_KEYS.forEach(q => {
                if (q.key === 'q28') {
                    if (totalQuestions === 28 && isQuestionAnswered('q28')) answeredCount++;
                    return;
                }
                if (isQuestionAnswered(q.key)) answeredCount++;
            });

            const countTxt = document.getElementById('mapSummaryCount');
            if (countTxt) countTxt.textContent = `${answeredCount} de ${totalQuestions} respondidas`;

            const floatCount = document.getElementById('floatingMapCount');
            if (floatCount) {
                floatCount.textContent = `${answeredCount}/${totalQuestions}`;
            }
        };

        window.jumpToStep = (stepIdx) => {
            toggleQuestionsMap(false);
            goToStep(stepIdx, true);
        };

        window.jumpToQuestion = (qKey, stepIdx) => {
            toggleQuestionsMap(false);
            goToStep(stepIdx, true);
            setTimeout(() => {
                let el = document.querySelector(`[name="${qKey}"]`) || document.getElementById(qKey);
                if (el) {
                    const card = el.closest('.question-item');
                    if (card) {
                        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        card.classList.add('unanswered-friendly-pulse');
                        setTimeout(() => card.classList.remove('unanswered-friendly-pulse'), 1800);
                        const focusable = card.querySelector('input, textarea');
                        if (focusable) focusable.focus();
                    }
                }
            }, 180);
        };

        // ==========================================================================
        // CARD DE REVISÃO PRÉVIA (ANTES DO ENVIO OFICIAL)
        // ==========================================================================
        window.toggleReviewAccordion = () => {
            const body = document.getElementById('evalReviewBody');
            const btnTxt = document.getElementById('reviewToggleText');
            const chevron = document.getElementById('reviewChevron');
            if (!body) return;

            const isVisible = body.style.display !== 'none';
            if (isVisible) {
                body.style.display = 'none';
                if (btnTxt) btnTxt.textContent = 'Abrir Resumo';
                if (chevron) chevron.className = 'fas fa-chevron-down';
            } else {
                body.style.display = 'block';
                if (btnTxt) btnTxt.textContent = 'Recolher Resumo';
                if (chevron) chevron.className = 'fas fa-chevron-up';
                renderReviewContent();
            }
        };

        function getQuestionAnswerText(qKey) {
            const q = ALL_QUESTION_KEYS.find(item => item.key === qKey);
            if (!q) return '';

            if (q.type === 'radio') {
                const checked = document.querySelector(`input[name="${qKey}"]:checked`);
                return checked ? checked.value : '';
            } else if (q.type === 'checkbox') {
                const checkedBoxes = Array.from(document.querySelectorAll(`input[name="${qKey}"]:checked`)).map(c => c.value);
                const outrosCheck = document.getElementById(`${qKey}-outros-check`);
                const outrosText = document.getElementById(`${qKey}-outros-text`);
                if (outrosCheck && outrosCheck.checked && outrosText && outrosText.value.trim()) {
                    checkedBoxes.push(`Outros: ${outrosText.value.trim()}`);
                }
                return checkedBoxes.join(' • ');
            } else if (q.type === 'text' || q.type === 'conditional_text') {
                const text = document.querySelector(`[name="${qKey}"]`)?.value.trim();
                return text || '';
            }
            return '';
        }

        window.renderReviewContent = () => {
            const container = document.getElementById('reviewBlocksContent');
            if (!container) return;

            let html = '';

            // Dados de Identificação
            const profNome = document.getElementById('eval-professor')?.value.trim() || 'Não preenchido';
            const profEmail = document.getElementById('eval-email')?.value.trim() || 'Não preenchido';
            const profEscola = document.getElementById('eval-escola')?.value || 'Não selecionada';
            const profTurmas = (document.getElementById('eval-ano')?.value || '') + ' ' + (document.getElementById('eval-turma')?.value || '');
            const profTurno = document.getElementById('eval-periodo')?.value || '-';

            html += `
                <div class="review-block-section">
                    <div class="review-block-header">
                        <h4><i class="fas fa-id-card text-primary"></i> Identificação do Docente</h4>
                        <button type="button" class="btn btn-secondary btn-sm" onclick="goToStep(0, true)" style="font-size: 0.74rem; padding: 3px 8px;">
                            <i class="fas fa-pencil"></i> Ajustar
                        </button>
                    </div>
                    <div style="font-size: 0.84rem; color: var(--text-secondary); line-height: 1.5;">
                        <div><strong>Docente:</strong> <span style="color: var(--text-color);">${escapeHtml(profNome)}</span> • <strong>E-mail:</strong> <span style="color: var(--text-color);">${escapeHtml(profEmail)}</span></div>
                        <div><strong>Escola:</strong> <span style="color: var(--text-color);">${escapeHtml(profEscola)}</span> • <strong>Turmas:</strong> <span style="color: var(--text-color);">${escapeHtml(profTurmas)}</span> (${escapeHtml(profTurno)})</div>
                    </div>
                </div>
            `;

            // Blocos 1 a 6
            for (let i = 1; i <= 6; i++) {
                const stepDef = STEP_DEFINITIONS[i];
                if (!stepDef) continue;

                html += `
                    <div class="review-block-section">
                        <div class="review-block-header">
                            <h4><i class="fas fa-layer-group text-primary"></i> Bloco ${i} – ${escapeHtml(stepDef.label || stepDef.title)}</h4>
                            <button type="button" class="btn btn-secondary btn-sm" onclick="goToStep(${i}, true)" style="font-size: 0.74rem; padding: 3px 8px;">
                                <i class="fas fa-pencil"></i> Ajustar
                            </button>
                        </div>
                        <div>
                            ${stepDef.questions.map(qKey => {
                                const num = qKey.replace('q', '');
                                let answer = getQuestionAnswerText(qKey);
                                const isEmpty = !answer || answer.trim() === '';

                                return `
                                    <div class="review-item-row">
                                        <span class="review-item-q">Q${num}.</span>
                                        <span class="review-item-a ${isEmpty ? 'empty' : ''}">
                                            ${isEmpty ? '<i class="fas fa-triangle-exclamation"></i> Pendente' : escapeHtml(answer)}
                                        </span>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            container.innerHTML = html;
        };

        // ==========================================================================
        // CORES SEMÂNTICAS E ÍCONES NAS ESCALAS LIKERT
        // ==========================================================================
        function initOptionSentiments() {
            document.querySelectorAll('.option-label').forEach(label => {
                const text = label.textContent.trim().toLowerCase();
                let sentiment = null;
                let iconHtml = '';

                if (text.includes('excelente')) {
                    sentiment = 'positive';
                    iconHtml = '<i class="fas fa-star option-sentiment-icon"></i>';
                } else if (text.includes('sempre') || text.includes('plenamente') || text.includes('com certeza') || text.includes('totalmente') || text.includes('muito satisfat') || text.includes('muito alto') || text.includes('significativos')) {
                    sentiment = 'positive';
                    iconHtml = '<i class="fas fa-circle-check option-sentiment-icon"></i>';
                } else if (text.includes('bom') || text.includes('satisfatórias') || text.includes('na maioria') || text.includes('frequentemente') || text.includes('alto') || text.includes('sim, foi') || text.includes('moderados')) {
                    sentiment = 'good';
                    iconHtml = '<i class="fas fa-thumbs-up option-sentiment-icon"></i>';
                } else if (text.includes('regular') || text.includes('parcialmente') || text.includes('algumas vezes') || text.includes('médio') || text.includes('dúvida') || text.includes('às vezes')) {
                    sentiment = 'neutral';
                    iconHtml = '<i class="fas fa-minus-circle option-sentiment-icon"></i>';
                } else if (text.includes('melhorar') || text.includes('insatisfat') || text.includes('pouco') || text.includes('raramente') || text.includes('insuficiente') || text.includes('não') || text.includes('baixo')) {
                    sentiment = 'negative';
                    iconHtml = text.includes('melhorar') ? '<i class="fas fa-lightbulb option-sentiment-icon"></i>' : '<i class="fas fa-circle-xmark option-sentiment-icon"></i>';
                }

                if (sentiment) {
                    label.setAttribute('data-sentiment', sentiment);
                    if (!label.querySelector('.option-sentiment-icon')) {
                        const input = label.querySelector('input');
                        if (input) {
                            input.insertAdjacentHTML('afterend', ` ${iconHtml} `);
                        }
                    }
                }
            });

            // Adiciona badges numéricos de atalho (1 a 4) nas questões de escolha única para desktop
            document.querySelectorAll('.question-item').forEach(item => {
                const radios = Array.from(item.querySelectorAll('.option-label input[type="radio"]'));
                radios.forEach((r, idx) => {
                    const label = r.closest('.option-label');
                    if (label && !label.querySelector('.shortcut-key-badge') && idx < 4) {
                        label.insertAdjacentHTML('beforeend', `<kbd class="shortcut-key-badge" title="Pressione a tecla ${idx + 1} no teclado para selecionar">${idx + 1}</kbd>`);
                    }
                });
            });
        }

        // ==========================================================================
        // VALIDAÇÃO AMIGÁVEL COM FOCO AUTOMÁTICO E AVISO EM BALÃO
        // ==========================================================================
        window.highlightUnanswered = (validation) => {
            if (!validation) return;

            // Limpa destaques e balões anteriores
            document.querySelectorAll('.unanswered-friendly-pulse, .unanswered-highlight, .input-error-highlight').forEach(el => {
                el.classList.remove('unanswered-friendly-pulse', 'unanswered-highlight', 'input-error-highlight');
            });
            document.querySelectorAll('.pending-balloon-tag').forEach(b => b.remove());

            if (!validation.element) {
                if (validation.message) {
                    showToast(validation.message, "warning");
                }
                return;
            }

            // Destaque e feedback imediato no botão da Etapa 0
            if (currentStep === 0) {
                const startBtn = document.querySelector('.btn-start-questions');
                if (startBtn) {
                    startBtn.classList.remove('btn-shake');
                    void startBtn.offsetWidth;
                    startBtn.classList.add('btn-shake');
                    setTimeout(() => startBtn.classList.remove('btn-shake'), 600);
                }
                const ctaAlert = document.getElementById('ctaBannerAlert');
                const ctaAlertText = document.getElementById('ctaBannerAlertText');
                if (ctaAlert && ctaAlertText && validation.message) {
                    ctaAlertText.textContent = validation.message;
                    ctaAlert.style.display = 'flex';
                }
            }

            const el = validation.element;
            const card = el.closest('.question-item') || el.closest('.ident-field') || el.closest('.ident-card') || el;

            // Aplica a pulsação suave amigável e destaque visual com borda de erro
            card.classList.add('unanswered-friendly-pulse', 'input-error-highlight');

            // Cria e anexa o balão de aviso amigável
            const balloon = document.createElement('div');
            balloon.className = 'pending-balloon-tag';
            balloon.innerHTML = '<i class="fas fa-hand-point-right"></i> Preenchimento obrigatório';
            card.style.position = 'relative';
            card.appendChild(balloon);

            // Rola suavemente até o elemento de forma robusta e centralizada
            try {
                card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } catch (e) {
                const yOffset = -105;
                const rect = card.getBoundingClientRect();
                const targetY = rect.top + window.pageYOffset + yOffset;
                window.scrollTo({
                    top: Math.max(0, targetY),
                    behavior: 'smooth'
                });
            }

            // Foca o campo interativo sem salto brusco
            const focusable = card.querySelector('input:not([type="hidden"]), textarea, select');
            if (focusable) {
                try { focusable.focus({ preventScroll: true }); } catch (err) {}
            }

            // Exibe notificação flutuante suave (toast)
            if (validation.message) {
                showToast(validation.message, "warning");
            }

            // Remove automaticamente a pulsação e o balão assim que houver preenchimento
            const clearPending = () => {
                card.classList.remove('unanswered-friendly-pulse', 'input-error-highlight');
                const ctaAlert = document.getElementById('ctaBannerAlert');
                if (ctaAlert) ctaAlert.style.display = 'none';
                balloon.style.opacity = '0';
                balloon.style.transform = 'scale(0.8)';
                balloon.style.transition = 'all 0.3s ease';
                setTimeout(() => balloon.remove(), 300);
                card.removeEventListener('input', clearPending);
                card.removeEventListener('change', clearPending);
            };
            card.addEventListener('input', clearPending, { once: true });
            card.addEventListener('change', clearPending, { once: true });
        };

        window.goToStep = (targetStep, skipValidation = false) => {
            if (targetStep < 0 || targetStep >= TOTAL_STEPS) return;

            // Sincroniza sempre currentStep com a pane visualmente ativa no DOM
            const activePane = document.querySelector('.eval-step-pane.active');
            let fromStep = currentStep;
            if (activePane && activePane.id) {
                const parsed = parseInt(activePane.id.replace('step-pane-', ''), 10);
                if (!isNaN(parsed)) fromStep = parsed;
            }
            currentStep = fromStep;

            // Se estiver tentando avançar além da etapa atual, valida a etapa de origem
            if (!skipValidation && targetStep > fromStep) {
                const validation = validateStep(fromStep);
                if (!validation.valid) {
                    highlightUnanswered(validation);
                    return;
                }
                // Celebra a conclusão do bloco que acabou de ser finalizado
                if (typeof triggerBlockCelebration === 'function') {
                    triggerBlockCelebration(fromStep);
                }
            }

            const ctaAlert = document.getElementById('ctaBannerAlert');
            if (ctaAlert) ctaAlert.style.display = 'none';

            // Oculta todas as panes e ativa a selecionada
            document.querySelectorAll('.eval-step-pane').forEach((pane, idx) => {
                pane.classList.toggle('active', idx === targetStep);
            });

            currentStep = targetStep;
            updateStepperUI();
            updateQuestionsMapUI();
            if (typeof updateFloatingQuickNav === 'function') {
                setTimeout(updateFloatingQuickNav, 80);
            }
            if (currentStep === 6) {
                renderReviewContent();
            }
            if (typeof isFocusModeEnabled !== 'undefined' && isFocusModeEnabled && typeof window.ensureActiveFocusItemInCurrentPane === 'function') {
                setTimeout(() => window.ensureActiveFocusItemInCurrentPane(), 60);
            }
            saveDraft();

            // Rola suavemente até o topo da área do formulário
            const stepperBox = document.getElementById('evalStepperContainer');
            if (stepperBox) {
                stepperBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        };

        window.startEvaluationQuestions = () => {
            // Força a identificação como etapa 0
            currentStep = 0;

            const prof = document.getElementById('eval-professor');
            const email = document.getElementById('eval-email');
            const escola = document.getElementById('eval-escola');
            const ano = document.getElementById('eval-ano');
            const turma = document.getElementById('eval-turma');
            const periodo = document.getElementById('eval-periodo');

            const missing = [];
            if (!prof?.value.trim()) missing.push({ el: prof, name: 'Professor(a)' });
            if (!email?.value.trim()) missing.push({ el: email, name: 'E-mail' });
            if (!escola?.value) missing.push({ el: escola, name: 'Escola' });
            if (!ano?.value) missing.push({ el: ano, name: 'Ano' });
            if (!turma?.value) missing.push({ el: turma, name: 'Turma' });
            if (!periodo?.value) missing.push({ el: periodo, name: 'Período / Turno' });

            if (missing.length > 0) {
                // Destaca diretamente todos os campos pendentes com borda vermelha e pulso
                missing.forEach(item => {
                    if (item.el) {
                        item.el.classList.add('input-error-highlight');
                        item.el.closest('.ident-field')?.classList.add('unanswered-friendly-pulse');
                        const clearPendingItem = () => {
                            item.el.classList.remove('input-error-highlight');
                            item.el.closest('.ident-field')?.classList.remove('unanswered-friendly-pulse');
                            item.el.removeEventListener('input', clearPendingItem);
                            item.el.removeEventListener('change', clearPendingItem);
                        };
                        item.el.addEventListener('input', clearPendingItem);
                        item.el.addEventListener('change', clearPendingItem);
                    }
                });

                // Alerta explicativo no banner azul
                const ctaAlert = document.getElementById('ctaBannerAlert');
                const ctaAlertText = document.getElementById('ctaBannerAlertText');
                const missingNames = missing.map(m => m.name).join(', ');
                const msg = `Por favor, selecione: ${missingNames} para liberar as perguntas.`;
                if (ctaAlert && ctaAlertText) {
                    ctaAlertText.textContent = msg;
                    ctaAlert.style.display = 'flex';
                }

                // Shake no botão
                const startBtn = document.querySelector('.btn-start-questions');
                if (startBtn) {
                    startBtn.classList.remove('btn-shake');
                    void startBtn.offsetWidth;
                    startBtn.classList.add('btn-shake');
                    setTimeout(() => startBtn.classList.remove('btn-shake'), 600);
                }

                // Rola suavemente até o primeiro campo pendente e foca
                if (missing[0]?.el) {
                    missing[0].el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    try { missing[0].el.focus({ preventScroll: true }); } catch (e) {}
                }

                if (typeof showToast === 'function') {
                    showToast(msg, "warning");
                }
                return;
            }

            // Atualiza os dados do docente atual com os valores oficiais do formulário
            setAuthenticatedTeacher({
                nome: prof.value.trim().toUpperCase(),
                email: email.value.trim().toLowerCase(),
                escola: escola.value,
                ano: ano.value,
                turma: turma.value,
                turno: periodo.value,
                turmas: turma.value ? `${ano.value} ${turma.value}` : '',
                isGoogle: false
            });

            if (typeof triggerBlockCelebration === 'function') {
                triggerBlockCelebration(0);
            }

            goToStep(1, true);
        };

        window.nextStep = () => {
            const activePane = document.querySelector('.eval-step-pane.active');
            let fromStep = currentStep;
            if (activePane && activePane.id) {
                const parsed = parseInt(activePane.id.replace('step-pane-', ''), 10);
                if (!isNaN(parsed)) fromStep = parsed;
            }
            currentStep = fromStep;

            if (currentStep === 0) {
                window.startEvaluationQuestions();
                return;
            }

            goToStep(currentStep + 1);
        };

        window.prevStep = () => {
            const activePane = document.querySelector('.eval-step-pane.active');
            let fromStep = currentStep;
            if (activePane && activePane.id) {
                const parsed = parseInt(activePane.id.replace('step-pane-', ''), 10);
                if (!isNaN(parsed)) fromStep = parsed;
            }
            currentStep = fromStep;

            goToStep(Math.max(0, currentStep - 1), true);
        };

        window.startNewEvaluationFlow = () => {
            localStorage.removeItem(DRAFT_KEY);
            sessionStorage.removeItem(DRAFT_KEY);
            sessionStorage.removeItem(AUTH_SESSION_KEY);
            currentDocente = null;
            const form = document.getElementById('evaluationForm');
            if (form) form.reset();
            const modal = document.getElementById('successModal');
            if (modal) modal.style.display = 'none';
            hideAlreadySubmittedCard();
            currentStep = 0;
            goToStep(0, true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (typeof showToast === 'function') {
                showToast("Pronto para iniciar uma nova avaliação!", "info");
            }
        };

        // ==========================================================================
        // ACESSIBILIDADE: CONTROLE DINÂMICO DE TAMANHO DA FONTE (A- / A+)
        // ==========================================================================
        const FONT_SCALES = [0.9, 1.0, 1.15, 1.3, 1.45];
        let currentFontScaleIndex = 1; // 1.0 (100%)

        function applyFontSize(index) {
            currentFontScaleIndex = Math.max(0, Math.min(FONT_SCALES.length - 1, index));
            const scale = FONT_SCALES[currentFontScaleIndex];
            document.documentElement.style.setProperty('--eval-font-scale', scale);
            const display = document.getElementById('fontSizeDisplay');
            if (display) {
                display.textContent = `${Math.round(scale * 100)}%`;
                display.classList.toggle('active', scale !== 1.0);
            }
            try {
                localStorage.setItem('eval_font_scale_index', currentFontScaleIndex);
            } catch (e) {}
        }

        window.adjustFontSize = (delta) => {
            applyFontSize(currentFontScaleIndex + delta);
        };

        window.resetFontSize = () => {
            applyFontSize(1); // 100%
        };

        function initFontSize() {
            try {
                const saved = localStorage.getItem('eval_font_scale_index');
                if (saved !== null) {
                    const parsed = parseInt(saved, 10);
                    if (!isNaN(parsed) && parsed >= 0 && parsed < FONT_SCALES.length) {
                        applyFontSize(parsed);
                        return;
                    }
                }
            } catch (e) {}
            applyFontSize(1);
        }

        // ==========================================================================
        // FEEDBACK COMEMORATIVO DE CONCLUSÃO DE BLOCO (MICRO-CONFETES & TOAST)
        // ==========================================================================
        const celebratedSteps = new Set();
        let congratsToastTimer = null;

        window.triggerBlockCelebration = (stepIdx) => {
            if (celebratedSteps.has(stepIdx)) return;
            celebratedSteps.add(stepIdx);

            // 1. Destaca o botão do stepper correspondente com animação pulsante
            const stepBtn = document.getElementById(`step-btn-${stepIdx}`);
            if (stepBtn) {
                stepBtn.classList.add('step-celebrate-burst');
                setTimeout(() => stepBtn.classList.remove('step-celebrate-burst'), 1200);
            }

            // 2. Micro-confetes elegante via canvas-confetti (já presente na página)
            if (typeof confetti === 'function') {
                try {
                    confetti({
                        particleCount: 26,
                        spread: 55,
                        origin: { y: 0.18 },
                        colors: ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#06b6d4']
                    });
                } catch (e) {}
            }

            // 3. Exibe o toast comemorativo elegante
            const toast = document.getElementById('blockCongratsToast');
            const toastIcon = document.getElementById('blockCongratsIcon');
            const toastText = document.getElementById('blockCongratsText');
            if (toast && toastText) {
                clearTimeout(congratsToastTimer);
                if (stepIdx === 0) {
                    if (toastIcon) toastIcon.textContent = '✨';
                    toastText.textContent = 'Identificação concluída! Vamos iniciar a avaliação.';
                } else if (stepIdx >= 1 && stepIdx <= 5) {
                    if (toastIcon) toastIcon.textContent = '🎉';
                    toastText.textContent = `Bloco ${stepIdx} concluído com sucesso! Excelente avanço.`;
                } else if (stepIdx === 6) {
                    if (toastIcon) toastIcon.textContent = '🏆';
                    toastText.textContent = 'Todas as etapas concluídas! Pronto para enviar.';
                }

                toast.classList.add('show');
                congratsToastTimer = setTimeout(() => {
                    toast.classList.remove('show');
                }, 2400);
            }
        };

        // ==========================================================================
        // ATALHOS DE TECLADO PARA NAVEGAÇÃO E PREENCHIMENTO RÁPIDO
        // ==========================================================================
        window.toggleShortcutsModal = (open) => {
            const modal = document.getElementById('shortcutsModal');
            if (!modal) return;
            const shouldOpen = (open !== undefined) ? open : (modal.style.display !== 'block');
            modal.style.display = shouldOpen ? 'block' : 'none';
        };

        function getActiveOrVisibleQuestion(currentPane) {
            if (!currentPane) return null;

            // 1. Se o foco atual já está dentro de uma questão
            if (document.activeElement && currentPane.contains(document.activeElement)) {
                const parentQ = document.activeElement.closest('.question-item');
                if (parentQ) return parentQ;
            }

            // 2. Localiza a questão que está mais próxima do campo de visão central
            const questions = Array.from(currentPane.querySelectorAll('.question-item')).filter(q => q.offsetParent !== null);
            if (questions.length === 0) return null;

            const triggerY = window.innerHeight * 0.45;
            for (let q of questions) {
                const rect = q.getBoundingClientRect();
                if (rect.top <= triggerY && rect.bottom >= triggerY) {
                    return q;
                }
            }

            // 3. Fallback: primeira questão visível no viewport
            const firstVisible = questions.find(q => {
                const rect = q.getBoundingClientRect();
                return rect.bottom > 80 && rect.top < window.innerHeight;
            });

            return firstVisible || questions[0];
        }

        document.addEventListener('keydown', (e) => {
            // Em modo de impressão, desativa atalhos
            if (document.body.classList.contains('print-blank-mode')) return;

            // Se algum modal estiver aberto
            const openModal = document.querySelector('.modal[style*="display: block"], .auth-gate-modal[style*="display: block"]');
            if (openModal) {
                if (e.key === 'Escape') {
                    if (typeof window.closeAuthGateModal === 'function') window.closeAuthGateModal();
                    if (typeof window.toggleShortcutsModal === 'function') window.toggleShortcutsModal(false);
                    if (typeof window.toggleQuestionsMap === 'function') window.toggleQuestionsMap(false);
                    openModal.style.display = 'none';
                }
                return;
            }

            const activeTag = document.activeElement ? document.activeElement.tagName.toUpperCase() : '';
            const isTextarea = (activeTag === 'TEXTAREA');
            const isTextInput = (activeTag === 'INPUT' && ['text', 'email', 'search', 'password', 'number'].includes(document.activeElement.type));

            // 1. Alt + Seta Direita ou Enter (para avançar bloco)
            // Se estiver em textarea, NÃO intercepta Enter (permite quebra de linha normal)
            if (e.altKey && e.key === 'ArrowRight') {
                e.preventDefault();
                nextStep();
                return;
            }

            if (e.key === 'Enter' && !isTextarea) {
                // Não submete se estiver focado em um botão (deixa o clique nativo acontecer)
                if (activeTag === 'BUTTON') return;
                e.preventDefault();
                nextStep();
                return;
            }

            // 2. Alt + Seta Esquerda (para retornar bloco)
            if (e.altKey && e.key === 'ArrowLeft') {
                e.preventDefault();
                prevStep();
                return;
            }

            // 3. Alt + F (alternar Modo Foco / Leitura Limpa)
            if (e.altKey && (e.key === 'f' || e.key === 'F')) {
                e.preventDefault();
                if (typeof window.toggleFocusMode === 'function') {
                    window.toggleFocusMode();
                }
                return;
            }

            // 4. Teclas numéricas 1 a 4 (seleção de alternativa na escala)
            // Ignora se estiver digitando em campos de texto (para não impedir números no nome/email/dissertativa)
            if (!isTextarea && !isTextInput && !e.ctrlKey && !e.altKey && !e.metaKey) {
                let num = null;
                if (e.key >= '1' && e.key <= '4') num = parseInt(e.key, 10);
                else if (e.code && e.code.startsWith('Numpad')) {
                    const digit = parseInt(e.code.replace('Numpad', ''), 10);
                    if (digit >= 1 && digit <= 4) num = digit;
                }

                if (num !== null) {
                    const currentPane = document.querySelector('.eval-step-pane.active');
                    if (currentPane) {
                        const targetQuestion = getActiveOrVisibleQuestion(currentPane);
                        if (targetQuestion) {
                            const radios = Array.from(targetQuestion.querySelectorAll('input[type="radio"]'));
                            if (radios.length > 0 && num <= radios.length) {
                                e.preventDefault();
                                const chosenRadio = radios[num - 1];
                                chosenRadio.checked = true;
                                chosenRadio.dispatchEvent(new Event('change', { bubbles: true }));
                                chosenRadio.focus({ preventScroll: true });
                            }
                        }
                    }
                }
            }
        });

        // Validação Estrita de Preenchimento Completo (confere todas as etapas)
        function validateCompleteEvaluation() {
            for (let stepIdx = 0; stepIdx < TOTAL_STEPS; stepIdx++) {
                const validationStep = validateStep(stepIdx);
                if (!validationStep.valid) {
                    return {
                        valid: false,
                        message: validationStep.message,
                        element: validationStep.element,
                        stepIndex: stepIdx
                    };
                }
            }

            return { valid: true };
        }

        // ==========================================================================
        // ROLAGEM SUAVE AUTOMÁTICA (AUTO-SCROLL AO RESPONDER)
        // ==========================================================================
        let isAutoScrollEnabled = localStorage.getItem('edm_autoscroll_enabled') !== 'false';
        let autoScrollTimer = null;

        window.toggleAutoScroll = () => {
            isAutoScrollEnabled = !isAutoScrollEnabled;
            localStorage.setItem('edm_autoscroll_enabled', isAutoScrollEnabled ? 'true' : 'false');
            updateAutoScrollButtonUI();
            if (typeof window.showToast === 'function') {
                window.showToast(isAutoScrollEnabled ? "⚡ Auto-Scroll ativado: a tela descerá para a próxima questão." : "Auto-Scroll desativado.", isAutoScrollEnabled ? "info" : "warning");
            }
        };

        function updateAutoScrollButtonUI() {
            const btn = document.getElementById('btnToggleAutoScroll');
            if (!btn) return;
            if (isAutoScrollEnabled) {
                btn.innerHTML = '<i class="fas fa-bolt" style="color: #2563eb;"></i> <span>Auto-Scroll: <strong>Ativado</strong></span>';
                btn.style.borderColor = 'rgba(37, 99, 235, 0.4)';
                btn.style.backgroundColor = 'rgba(37, 99, 235, 0.08)';
                btn.title = "Rolagem suave automática ativada. Clique para desativar.";
            } else {
                btn.innerHTML = '<i class="fas fa-bolt" style="color: var(--text-secondary); opacity: 0.6;"></i> <span>Auto-Scroll: <strong>Desativado</strong></span>';
                btn.style.borderColor = 'var(--border-color)';
                btn.style.backgroundColor = 'transparent';
                btn.title = "Rolagem suave automática desativada. Clique para ativar.";
            }
        }

        function triggerAutoScroll(currentItem, currentPane) {
            if (!isAutoScrollEnabled || document.body.classList.contains('print-blank-mode')) return;
            if (!currentItem || !currentPane) return;

            // Encontra todas as questões deste bloco/etapa
            const items = Array.from(currentPane.querySelectorAll('.question-item'));
            const currentIndex = items.indexOf(currentItem);

            // Procura a próxima questão visível no bloco
            let nextTarget = null;
            if (currentIndex >= 0 && currentIndex < items.length - 1) {
                for (let i = currentIndex + 1; i < items.length; i++) {
                    const item = items[i];
                    // Se for o container da Q28, verifica se está visível
                    if (item.id === 'q28-container' && item.style.display === 'none') {
                        continue;
                    }
                    nextTarget = item;
                    break;
                }
            }

            // Se não houver próxima pergunta visível no bloco, direciona suavemente para o rodapé do bloco (botão de avançar)
            if (!nextTarget) {
                nextTarget = currentPane.querySelector('.step-nav-footer');
            }

            if (!nextTarget) return;

            if (autoScrollTimer) clearTimeout(autoScrollTimer);
            autoScrollTimer = setTimeout(() => {
                // Remove destaque anterior
                document.querySelectorAll('.question-item.q-active-focus').forEach(el => el.classList.remove('q-active-focus'));

                if (nextTarget.classList.contains('question-item')) {
                    nextTarget.classList.add('q-active-focus');
                    if (typeof isFocusModeEnabled !== 'undefined' && isFocusModeEnabled && typeof window.setActiveFocusItem === 'function') {
                        window.setActiveFocusItem(nextTarget);
                    }
                    setTimeout(() => nextTarget.classList.remove('q-active-focus'), 1800);
                }

                // Cálculo de scroll com folga para o topo (cabeçalho/progresso)
                const yOffset = -95;
                const rect = nextTarget.getBoundingClientRect();
                const targetY = rect.top + window.pageYOffset + yOffset;

                window.scrollTo({
                    top: Math.max(0, targetY),
                    behavior: 'smooth'
                });
            }, 300);
        }

        // ==========================================================================
        // MODO FOCO / LEITURA LIMPA
        // Destaca nitidamente a questão atual e atenua as vizinhas para foco total
        // ==========================================================================
        let isFocusModeEnabled = localStorage.getItem('edm_focus_mode_enabled') === 'true';

        window.toggleFocusMode = () => {
            isFocusModeEnabled = !isFocusModeEnabled;
            localStorage.setItem('edm_focus_mode_enabled', isFocusModeEnabled ? 'true' : 'false');
            applyFocusModeUI();
            if (typeof window.showToast === 'function') {
                window.showToast(
                    isFocusModeEnabled ? "🎯 Modo Foco ativado: questão atual destacada com leitura limpa." : "Modo Foco desativado: visualização normal restaurada.",
                    isFocusModeEnabled ? "info" : "warning"
                );
            }
        };

        window.setActiveFocusItem = (targetItem) => {
            if (!targetItem || !targetItem.classList.contains('question-item')) return;
            document.querySelectorAll('.question-item.active-focus-item').forEach(el => {
                if (el !== targetItem) el.classList.remove('active-focus-item');
            });
            targetItem.classList.add('active-focus-item');
        };

        window.ensureActiveFocusItemInCurrentPane = () => {
            const activePane = document.querySelector('.eval-step-pane.active');
            if (!activePane) return;
            let currentActive = activePane.querySelector('.question-item.active-focus-item');
            if (!currentActive) {
                const questions = Array.from(activePane.querySelectorAll('.question-item'));
                for (const q of questions) {
                    if (q.id === 'q28-container' && q.style.display === 'none') continue;
                    const inputs = q.querySelectorAll('input, textarea, select');
                    let answered = false;
                    for (const inp of inputs) {
                        if ((inp.type === 'radio' || inp.type === 'checkbox') && inp.checked) answered = true;
                        if ((inp.tagName === 'TEXTAREA' || inp.type === 'text') && inp.value.trim().length > 0) answered = true;
                    }
                    if (!answered) {
                        currentActive = q;
                        break;
                    }
                }
                if (!currentActive && questions.length > 0) {
                    currentActive = questions[0];
                }
            }
            if (currentActive) {
                window.setActiveFocusItem(currentActive);
            }
        };

        function applyFocusModeUI() {
            if (typeof isPrintBlank !== 'undefined' && isPrintBlank) {
                document.body.classList.remove('focus-mode-active');
                return;
            }
            document.body.classList.toggle('focus-mode-active', isFocusModeEnabled);
            const btn = document.getElementById('btnToggleFocusMode');
            if (btn) {
                if (isFocusModeEnabled) {
                    btn.innerHTML = '<i class="fas fa-bullseye" style="color: #8b5cf6;"></i> <span>Modo Foco: <strong>Ativado</strong></span>';
                    btn.style.borderColor = 'rgba(139, 92, 246, 0.45)';
                    btn.style.backgroundColor = 'rgba(139, 92, 246, 0.12)';
                    btn.style.color = '#7c3aed';
                    btn.title = "Modo Foco ativado (destaque na questão atual). Clique para desativar [Alt + F].";
                } else {
                    btn.innerHTML = '<i class="fas fa-bullseye" style="color: var(--text-secondary); opacity: 0.6;"></i> <span>Modo Foco: <strong>Desativado</strong></span>';
                    btn.style.borderColor = 'var(--border-color)';
                    btn.style.backgroundColor = 'transparent';
                    btn.style.color = 'var(--text-color)';
                    btn.title = "Ativar Modo Foco para leitura limpa com destaque na questão ativa [Alt + F].";
                }
            }
            if (isFocusModeEnabled) {
                window.ensureActiveFocusItemInCurrentPane();
            }
        }

        // ==========================================================================
        // BARRA FLUTUANTE DE AÇÃO RÁPIDA (SMART DYNAMIC PILL)
        // ==========================================================================
        window.updateFloatingQuickNav = () => {
            const nav = document.getElementById('floatingQuickNav');
            if (!nav) return;

            const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop;
            const shouldShow = scrollY > 260 && currentStep >= 1 && currentStep <= 6;
            nav.classList.toggle('show', shouldShow);

            if (!shouldShow) return;

            const stepDef = STEP_DEFINITIONS[currentStep];
            if (!stepDef) return;

            const totalInStep = stepDef.questions.length;
            let answeredInStep = 0;
            stepDef.questions.forEach(k => {
                if (isQuestionAnswered(k)) answeredInStep++;
            });

            const isComplete = (answeredInStep === totalInStep);
            const navTitle = document.getElementById('floatingQuickStepTitle');
            const navCounter = document.getElementById('floatingQuickCounter');
            const navAction = document.getElementById('floatingQuickActionBtn');

            if (navTitle) navTitle.textContent = stepDef.title;
            if (navCounter) navCounter.textContent = `${answeredInStep}/${totalInStep}`;
            if (navAction) {
                if (isComplete) {
                    navAction.className = 'floating-quick-btn btn-advance';
                    navAction.innerHTML = currentStep === 6 ? 'Revisar & Enviar <i class="fas fa-paper-plane"></i>' : `Próximo Bloco <i class="fas fa-arrow-right"></i>`;
                    navAction.onclick = () => window.nextStep();
                } else {
                    navAction.className = 'floating-quick-btn btn-pending';
                    navAction.innerHTML = `<i class="fas fa-arrow-down"></i> Pendente (${totalInStep - answeredInStep})`;
                    navAction.onclick = () => window.goToNextUnanswered();
                }
            }
        };

        window.addEventListener('scroll', () => {
            if (typeof window.updateFloatingQuickNav === 'function') {
                window.updateFloatingQuickNav();
            }
        }, { passive: true });

        // Listener global para cliques e foco em questões (ativa o foco da questão selecionada)
        document.addEventListener('click', (e) => {
            const qItem = e.target.closest('.question-item');
            if (qItem && typeof window.setActiveFocusItem === 'function') {
                window.setActiveFocusItem(qItem);
            }
        });

        document.addEventListener('focusin', (e) => {
            const qItem = e.target.closest('.question-item');
            if (qItem && typeof window.setActiveFocusItem === 'function') {
                window.setActiveFocusItem(qItem);
            }
        });

        // Sistema de Notificações Toast
        window.showToast = (message, type = 'info') => {
            const area = document.getElementById('notification-area');
            if (!area) return;
            const notif = document.createElement('div');
            notif.className = `notification ${type}`;
            const iconClass = type === 'success' ? 'fa-check-circle' : type === 'warning' ? 'fa-triangle-exclamation' : 'fa-info-circle';
            notif.innerHTML = `<i class="fas ${iconClass}" style="margin-right: 8px;"></i> ${escapeHtml(message)}`;
            area.appendChild(notif);
            setTimeout(() => {
                notif.style.opacity = '0';
                notif.style.transform = 'translateX(100%)';
                notif.style.transition = 'all 0.4s ease';
                setTimeout(() => notif.remove(), 400);
            }, 3200);
        };

        // Estilização interativa das opções (checked visual)
        document.addEventListener('change', (e) => {
            const input = e.target && e.target.closest ? e.target.closest('.option-label input') : null;
            if (!input) return;

            if (input.type === 'radio') {
                document.querySelectorAll(`input[name="${input.name}"]`).forEach(r => {
                    r.closest('.option-label')?.classList.toggle('checked', r.checked);
                });
            } else {
                input.closest('.option-label')?.classList.toggle('checked', input.checked);
            }
            // Remove destaque vermelho de questão respondida
            input.closest('.question-item')?.classList.remove('unanswered-highlight');
            if (typeof saveDraft === 'function') saveDraft();
            if (typeof updateProgressUI === 'function') updateProgressUI();
            if (typeof updateStepperMiniCounts === 'function') updateStepperMiniCounts();

            // Dispara Auto-Scroll apenas para escolha única (rádios marcados)
            if (input.type === 'radio' && input.checked) {
                const currentItem = input.closest('.question-item');
                const currentPane = input.closest('.eval-step-pane');
                if (typeof triggerAutoScroll === 'function') triggerAutoScroll(currentItem, currentPane);
            }
        });

        // Controle da Pergunta 28 condicional
        window.handleQ27Change = (val) => {
            const box = document.getElementById('q28-container');
            const textarea = document.getElementById('q28-textarea');
            if (!box) return;
            if (val.includes('Não') || val.includes('dúvida')) {
                box.style.display = 'block';
                box.style.borderColor = '#f59e0b';
                box.style.backgroundColor = 'rgba(245, 158, 11, 0.12)';
                textarea?.focus();
            } else {
                box.style.backgroundColor = 'rgba(245, 158, 11, 0.04)';
            }
            updateProgressUI();
        };

        // Rascunho Automático (LocalStorage + Nuvem Firestore)
        const draftStatus = document.getElementById('draftStatus');
        let cloudDraftTimer = null;

        function queueCloudDraftSync(data) {
            clearTimeout(cloudDraftTimer);
            cloudDraftTimer = setTimeout(async () => {
                const email = currentDocente?.email || document.getElementById('eval-email')?.value.trim();
                if (!email) return;
                const docId = email.toLowerCase().replace(/[^a-z0-9]/g, '_');
                try {
                    await setDoc(doc(db, "rascunhos_avaliacoes_2026", docId), {
                        ...data,
                        _savedAt: new Date().toISOString(),
                        email: email,
                        professor: currentDocente?.nome || document.getElementById('eval-professor')?.value.trim() || ''
                    });
                    if (draftStatus) {
                        draftStatus.innerHTML = '<i class="fas fa-cloud-arrow-up"></i> Salvo na nuvem';
                        draftStatus.style.color = '#10b981';
                    }
                } catch (e) {
                    console.warn("Rascunho salvo localmente:", e);
                }
            }, 1200);
        }

        async function checkCloudDraft(email) {
            if (!email) return;
            const docId = email.toLowerCase().replace(/[^a-z0-9]/g, '_');
            try {
                const snap = await getDoc(doc(db, "rascunhos_avaliacoes_2026", docId));
                if (snap.exists()) {
                    const cloudData = snap.data();
                    const localSaved = localStorage.getItem(DRAFT_KEY);
                    const localData = localSaved ? JSON.parse(localSaved) : null;
                    if (!localData || !localData._savedAt || (cloudData._savedAt && new Date(cloudData._savedAt) > new Date(localData._savedAt))) {
                        localStorage.setItem(DRAFT_KEY, JSON.stringify(cloudData));
                        restoreDraft();
                        initCharCounters();
                        initOptionSentiments();
                        if (typeof window.updateQuestionsMapUI === 'function') {
                            window.updateQuestionsMapUI();
                        }
                        if (draftStatus) {
                            draftStatus.innerHTML = '<i class="fas fa-cloud-arrow-down"></i> Rascunho sincronizado';
                            draftStatus.style.color = '#3b82f6';
                        }
                    }
                }
            } catch (e) {
                console.warn("Aviso ao buscar rascunho na nuvem:", e);
            }
            checkAdminDraftControls();
        }

        function checkAdminDraftControls() {
            const isAdmin = sessionStorage.getItem('edm_admin_authenticated') === 'true' ||
                            localStorage.getItem('edm_admin_authenticated') === 'true' ||
                            (auth.currentUser && (
                                auth.currentUser.email === 'madscold@gmail.com' ||
                                auth.currentUser.email === 'sme@educacao.batatais.sp.gov.br' ||
                                (auth.currentUser.email && auth.currentUser.email.endsWith('@educacao.batatais.sp.gov.br'))
                            ));
            const bar = document.getElementById('adminDraftResetBar');
            if (bar) {
                const hasDraft = !!localStorage.getItem(DRAFT_KEY);
                bar.style.display = (isAdmin && hasDraft) ? 'flex' : 'none';
            }
        }

        window.adminResetCurrentEvaluation = async () => {
            const email = currentDocente?.email || document.getElementById('eval-email')?.value.trim();
            const nome = currentDocente?.nome || document.getElementById('eval-professor')?.value.trim() || 'Docente';
            if (!confirm(`Painel do Administrador:\n\nDeseja reiniciar esta avaliação em andamento de "${nome}"?\n\nTodas as respostas preenchidas deste rascunho serão apagadas e o docente poderá iniciar a avaliação do zero.`)) {
                return;
            }

            if (email) {
                const docId = email.toLowerCase().replace(/[^a-z0-9]/g, '_');
                try {
                    await deleteDoc(doc(db, "rascunhos_avaliacoes_2026", docId));
                } catch(e) {
                    console.warn("Aviso ao excluir rascunho na nuvem:", e);
                }
            }

            localStorage.removeItem(DRAFT_KEY);
            sessionStorage.removeItem(DRAFT_KEY);

            const form = document.getElementById('evaluationForm');
            if (form) form.reset();

            alert(`Avaliação de ${nome} foi reiniciada com sucesso! O formulário foi resetado para preenchimento do zero.`);
            window.location.reload();
        };

        function saveDraft() {
            if (document.body.classList.contains('print-blank-mode')) return;
            const form = document.getElementById('evaluationForm');
            if (!form) return;
            const formData = new FormData(form);
            const data = {};
            for (let [k, v] of formData.entries()) {
                if (data[k]) {
                    if (Array.isArray(data[k])) data[k].push(v);
                    else data[k] = [data[k], v];
                } else {
                    data[k] = v;
                }
            }
            // Garante campos de identificação essenciais no rascunho
            const profVal = document.getElementById('eval-professor')?.value.trim() || currentDocente?.nome || '';
            const emailVal = document.getElementById('eval-email')?.value.trim() || currentDocente?.email || '';
            const escolaVal = document.getElementById('eval-escola')?.value || currentDocente?.escola || '';
            const anoVal = document.getElementById('eval-ano')?.value || currentDocente?.ano || '';
            const turmaVal = document.getElementById('eval-turma')?.value || currentDocente?.turma || '';
            const periodoVal = document.getElementById('eval-periodo')?.value || currentDocente?.turno || currentDocente?.periodo || '';

            if (profVal) data['eval-professor'] = profVal;
            if (emailVal) data['eval-email'] = emailVal;
            if (escolaVal) data['eval-escola'] = escolaVal;
            if (anoVal) data['eval-ano'] = anoVal;
            if (turmaVal) data['eval-turma'] = turmaVal;
            if (periodoVal) data['eval-periodo'] = periodoVal;

            data['eval-data'] = getSystemDateISO();
            data._currentStep = currentStep;
            data._savedAt = new Date().toISOString();
            if (currentDocente) data['_docente'] = currentDocente;

            localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
            if (draftStatus) {
                draftStatus.innerHTML = '<i class="fas fa-check"></i> Rascunho salvo';
                draftStatus.style.color = '#16a34a';
            }
            queueCloudDraftSync(data);
            checkAdminDraftControls();
        }

        function restoreDraft() {
            try {
                const saved = localStorage.getItem(DRAFT_KEY);
                checkAdminDraftControls();
                if (!saved) return;
                const data = JSON.parse(saved);
                const form = document.getElementById('evaluationForm');
                if (!form) return;

                const identKeys = ['eval-professor', 'eval-email', 'eval-escola', 'eval-ano', 'eval-turma', 'eval-periodo', 'eval-data'];
                Object.keys(data).forEach(k => {
                    if (k.startsWith('_') || identKeys.includes(k)) return;
                    const val = data[k];
                    const elements = form.querySelectorAll(`[name="${k}"]`);
                    elements.forEach(el => {
                        if (el.type === 'radio') {
                            if (el.value === val) {
                                el.checked = true;
                                el.closest('.option-label')?.classList.add('checked');
                            }
                        } else if (el.type === 'checkbox') {
                            const isArr = Array.isArray(val);
                            if ((isArr && val.includes(el.value)) || (!isArr && val === el.value)) {
                                el.checked = true;
                                el.closest('.option-label')?.classList.add('checked');
                            }
                        } else {
                            el.value = val;
                        }
                    });
                });

                // IDs diretos (apenas restaura professor/email/escola se o docente já estiver confirmado nesta sessão)
                if (currentDocente) {
                    const escolaTarget = currentDocente.escola || data['eval-escola'] || '';
                    if (escolaTarget) selectMatchingOption(document.getElementById('eval-escola'), escolaTarget, true);
                    if (currentDocente.nome || data['eval-professor']) document.getElementById('eval-professor').value = currentDocente.nome || data['eval-professor'];
                    if (currentDocente.email || data['eval-email']) document.getElementById('eval-email').value = currentDocente.email || data['eval-email'];
                }
                if (data['eval-ano'] || currentDocente?.ano) selectMatchingOption(document.getElementById('eval-ano'), data['eval-ano'] || currentDocente?.ano);
                if (data['eval-turma'] || currentDocente?.turma) selectMatchingOption(document.getElementById('eval-turma'), data['eval-turma'] || currentDocente?.turma);
                if (data['eval-periodo'] || currentDocente?.turno) selectMatchingOption(document.getElementById('eval-periodo'), data['eval-periodo'] || currentDocente?.turno);
                // Data é SEMPRE a data atual oficial do sistema para presença (não recupera data antiga de rascunho)
                setSystemDate();
                if (data['q27']) handleQ27Change(data['q27']);

                if (data._currentStep !== undefined && typeof data._currentStep === 'number') {
                    goToStep(data._currentStep, true);
                } else {
                    updateStepperUI();
                }

                updateProgressUI();
            } catch (e) {
                console.warn("Erro ao restaurar rascunho:", e);
            }
        }

        
        // ==========================================================================
        // LIMITADOR E CONTADOR PARA DISSERTATIVAS (250 CARACTERES E MÁXIMO 4 LINHAS)
        // ==========================================================================
        function initCharCounters() {
            document.querySelectorAll('.eval-textarea').forEach(textarea => {
                textarea.setAttribute('maxlength', '250');
                const qName = textarea.getAttribute('name');
                let counter = textarea.parentNode.querySelector(`.char-counter[data-for="${qName}"]`);
                if (!counter) {
                    counter = document.createElement('div');
                    counter.className = 'char-counter';
                    counter.setAttribute('data-for', qName);
                    textarea.insertAdjacentElement('afterend', counter);
                }

                counter.innerHTML = `
                    <div class="char-progress-track"><div class="char-progress-bar" style="width: 0%;"></div></div>
                    <div class="char-counter-row">
                        <span class="char-counter-hint"><i class="fas fa-align-left"></i> Máx. 4 linhas</span>
                        <span class="char-counter-stats">
                            <span class="char-counter-badge"><i class="fas fa-keyboard" style="opacity:0.75;"></i> <strong class="char-count">0</strong> / 250 carac.</span>
                            <span class="char-counter-badge"><i class="fas fa-bars-staggered" style="opacity:0.75;"></i> <strong class="line-count">1</strong> / 4 linhas</span>
                        </span>
                    </div>
                `;

                const countSpan = counter.querySelector('.char-count');
                const lineSpan = counter.querySelector('.line-count');
                const progressBar = counter.querySelector('.char-progress-bar');

                const enforceLimits = () => {
                    let val = textarea.value;
                    let lines = val.split('\n');
                    let modified = false;

                    if (lines.length > 4) {
                        val = lines.slice(0, 4).join('\n');
                        modified = true;
                    }

                    if (val.length > 250) {
                        val = val.slice(0, 250);
                        modified = true;
                    }

                    if (modified) {
                        textarea.value = val;
                    }

                    const currentLen = textarea.value.length;
                    const currentLines = textarea.value ? textarea.value.split('\n').length : 1;

                    if (countSpan) countSpan.textContent = currentLen;
                    if (lineSpan) lineSpan.textContent = currentLines;

                    if (progressBar) {
                        const pct = Math.min(100, Math.round((currentLen / 250) * 100));
                        progressBar.style.width = pct + '%';
                        if (pct >= 90) {
                            progressBar.style.backgroundColor = '#ef4444';
                        } else if (pct >= 30) {
                            progressBar.style.backgroundColor = '#10b981';
                        } else {
                            progressBar.style.backgroundColor = '#3b82f6';
                        }
                    }

                    if (currentLen >= 250 || currentLines >= 4) {
                        counter.classList.add('limit');
                        counter.classList.remove('warning');
                    } else if (currentLen >= 220 || currentLines >= 3) {
                        counter.classList.add('warning');
                        counter.classList.remove('limit');
                    } else {
                        counter.classList.remove('warning', 'limit');
                    }
                };

                textarea.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        const currentLines = textarea.value.split('\n').length;
                        if (currentLines >= 4) {
                            e.preventDefault();
                        }
                    }
                });

                textarea.addEventListener('input', enforceLimits);
                textarea.addEventListener('paste', () => setTimeout(enforceLimits, 10));
                textarea.addEventListener('change', enforceLimits);
                enforceLimits();
            });
        }

        // ==========================================================================
        // MODO DE IMPRESSÃO DE FORMULÁRIO EM BRANCO (?print=blank)
        // ==========================================================================
        const urlParams = new URLSearchParams(window.location.search);
        const isPrintBlank = urlParams.get('print') === 'blank' || urlParams.get('modo') === 'imprimir_em_branco';

        function preparePrintBlankView() {
            document.body.classList.add('print-blank-mode');
            document.body.classList.remove('focus-mode-active');
            isFocusModeEnabled = false;

            const authModal = document.getElementById('authGateModal');
            if (authModal) authModal.style.display = 'none';

            // Abre todas as 7 etapas para impressão integral e corrida
            document.querySelectorAll('.eval-step-pane').forEach(el => {
                el.classList.add('active');
                el.style.display = 'block';
            });

            // Garante que o container condicional da Q28 fique visível para preenchimento em papel
            const q28 = document.getElementById('q28-container');
            if (q28) q28.style.display = 'block';

            const printBanner = document.getElementById('printBlankBanner');
            if (printBanner) printBanner.style.display = 'block';

            // Reseta inputs e desativa valores pré-gravados
            const form = document.getElementById('evaluationForm');
            if (form) form.reset();
            const prof = document.getElementById('eval-professor');
            if (prof) prof.value = '';
            const email = document.getElementById('eval-email');
            if (email) email.value = '';

            document.title = "Avaliação Anual EDM 2026 – Formulário em Branco Oficial";
        }

        if (isPrintBlank) {
            preparePrintBlankView();
            // Dispara diálogo de impressão após garantia da renderização completa
            setTimeout(() => {
                preparePrintBlankView();
                window.print();
            }, 900);
        } else {
            restoreDraft();
        }

        initFontSize();
        initCharCounters();
        initOptionSentiments();
        updateAutoScrollButtonUI();
        if (typeof applyFocusModeUI === 'function') {
            applyFocusModeUI();
        }
        if (typeof window.updateQuestionsMapUI === 'function') {
            window.updateQuestionsMapUI();
        }

        window.printBlankFormDirectly = () => {
            if (window.location.search.includes('print=blank')) {
                window.print();
            } else {
                window.open('avaliacao.html?print=blank', '_blank');
            }
        };

        // Força letras maiúsculas no nome do professor e autocompleta dados cadastrais
        ['eval-professor', 'quickNome'].forEach(id => {
            const inputEl = document.getElementById(id);
            if (!inputEl) return;
            const isQuick = (id === 'quickNome');

            inputEl.addEventListener('input', () => {
                const start = inputEl.selectionStart;
                const end = inputEl.selectionEnd;
                inputEl.value = inputEl.value.replace(/[^a-zA-ZÀ-ÿ\s']/g, '').toUpperCase();
                if (start !== null && end !== null) {
                    inputEl.setSelectionRange(start, end);
                }
                onTeacherNameChange(inputEl, isQuick);
            });

            inputEl.addEventListener('change', () => {
                onTeacherNameChange(inputEl, isQuick);
            });
        });

        // Autocompleta dados cadastrais caso o professor digite ou altere o e-mail
        ['eval-email', 'quickEmail'].forEach(id => {
            const emailEl = document.getElementById(id);
            if (!emailEl) return;
            const isQuick = (id === 'quickEmail');

            emailEl.addEventListener('input', () => {
                onTeacherEmailChange(emailEl, isQuick);
            });
            emailEl.addEventListener('change', () => {
                onTeacherEmailChange(emailEl, isQuick);
            });
        });

        // Salvar e atualizar progresso ao digitar em textareas / inputs / selects (com delegação para elementos dinâmicos)
        const evalFormEl = document.getElementById('evaluationForm');
        if (evalFormEl) {
            const handleDynamicFormEvent = (e) => {
                if (e.target && e.target.matches('input, textarea, select')) {
                    e.target.closest('.question-item')?.classList.remove('unanswered-highlight');
                    if (draftStatus) {
                        draftStatus.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';
                        draftStatus.style.color = 'var(--text-secondary)';
                    }
                    saveDraft();
                    updateProgressUI();
                    updateStepperUI();
                }
            };
            evalFormEl.addEventListener('input', handleDynamicFormEvent);
            evalFormEl.addEventListener('change', handleDynamicFormEvent);
        }

        // Envio do Formulário: Salva Avaliação 2026 E Registra Presença SOMENTE se 100% preenchido
                // ==========================================================================
        // SUBMISSÃO SEGURA E ROBUSTA DA AVALIAÇÃO
        // ==========================================================================
        window.submitEvaluationForm = async (e) => {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();

            // 1. Validação de Identificação Obrigatória com Auto-recuperação
            if (!currentDocente || !currentDocente.email) {
                const emailInput = document.getElementById('eval-email')?.value.trim();
                const nomeInput = document.getElementById('eval-professor')?.value.trim();
                const escolaInput = document.getElementById('eval-escola')?.value;
                const savedSession = sessionStorage.getItem(AUTH_SESSION_KEY) || localStorage.getItem(AUTH_SESSION_KEY);
                if (savedSession) {
                    try { currentDocente = JSON.parse(savedSession); } catch(err) {}
                }
                if ((!currentDocente || !currentDocente.email) && emailInput && nomeInput) {
                    currentDocente = {
                        nome: nomeInput,
                        email: emailInput,
                        escola: escolaInput || '',
                        isGoogle: emailInput.includes('@')
                    };
                }
            }

            if (!currentDocente || !currentDocente.email) {
                alert("Identificação Obrigatória:\nPara que sua presença no Encontro de EDM seja validada, por favor identifique-se com sua Conta Google ou informe seus dados.");
                window.openAuthGateModal();
                return;
            }

            // 2. Validação Estrita de Preenchimento Completo
            const validation = validateCompleteEvaluation();
            if (!validation.valid) {
                if (validation.stepIndex !== undefined && validation.stepIndex !== currentStep) {
                    goToStep(validation.stepIndex, true);
                } else if (validation.element) {
                    const targetPane = validation.element.closest('.eval-step-pane');
                    if (targetPane) {
                        const stepIdx = parseInt(targetPane.id.replace('step-pane-', ''), 10);
                        if (!isNaN(stepIdx) && stepIdx !== currentStep) goToStep(stepIdx, true);
                    }
                }

                setTimeout(() => {
                    highlightUnanswered(validation);
                }, 220);
                return;
            }

            const btn = document.getElementById('btnSubmit');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verificando e Enviando...';
            }

            let isSuccess = false;

            try {
                const now = new Date();
                const dateStrBR = now.toLocaleDateString('pt-BR');
                const timeStrBR = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                const timestampFormatted = `${dateStrBR} às ${timeStrBR}`;
                const protocoloCode = 'EDM-2026-' + Math.floor(100000 + Math.random() * 900000);

                // Coleta de dados da avaliação
                const formData = new FormData(document.getElementById('evaluationForm'));
                const escolaVal = (document.getElementById('eval-escola')?.value || currentDocente.escola || '').toUpperCase().trim();
                const professorVal = (document.getElementById('eval-professor')?.value || currentDocente.nome || '').toUpperCase().trim();
                const emailVal = (document.getElementById('eval-email')?.value || currentDocente.email || '').toLowerCase().trim();
                const anoVal = (document.getElementById('eval-ano')?.value || currentDocente.ano || '').toUpperCase().trim();
                const turmaVal = (document.getElementById('eval-turma')?.value || currentDocente.turma || '').toUpperCase().trim();
                const periodoVal = (document.getElementById('eval-periodo')?.value || currentDocente.turno || '').toUpperCase().trim();
                const turmasCompostasVal = [anoVal, turmaVal ? `Turma ${turmaVal}` : '', periodoVal ? `(${periodoVal})` : ''].filter(Boolean).join(' ');
                setSystemDate();
                const dataAvaliacaoVal = getSystemDateISO();

                // Verificação estrita: Apenas 1 resposta por professor(a)
                const existing = await checkExistingSubmission(emailVal, professorVal);
                if (existing) {
                    if (btn) {
                        btn.disabled = false;
                        btn.innerHTML = '<i class="fas fa-paper-plane"></i> Enviar Avaliação 2026';
                    }
                    alert(`Atenção: Já consta no sistema uma avaliação enviada para o(a) docente ${professorVal} (${emailVal}) com o protocolo ${existing.protocolo || existing.authCode || 'registrado'}.

É permitida apenas uma resposta de cada professor(a). Sua presença já está confirmada!`);
                    showAlreadySubmittedCard(existing);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    return;
                }

                const payloadAvaliacao = {
                    escola: escolaVal,
                    professor: professorVal,
                    email: emailVal,
                    ano: anoVal,
                    turma: turmaVal,
                    periodo: periodoVal,
                    turmas: turmasCompostasVal,
                    dataAvaliacao: dataAvaliacaoVal,
                    createdAt: now.toISOString(),
                    protocolo: protocoloCode,
                    presencaEncontro: true,
                    isGoogleAuth: !!currentDocente.isGoogle,
                    tipo: 'avaliacao_e_presenca',
                    respostas: {}
                };

                for (let [k, v] of formData.entries()) {
                    if (['eval-escola', 'eval-professor', 'eval-email', 'eval-ano', 'eval-turma', 'eval-periodo', 'eval-turmas', 'eval-data'].includes(k)) continue;
                    if (payloadAvaliacao.respostas[k]) {
                        if (Array.isArray(payloadAvaliacao.respostas[k])) payloadAvaliacao.respostas[k].push(v);
                        else payloadAvaliacao.respostas[k] = [payloadAvaliacao.respostas[k], v];
                    } else {
                        payloadAvaliacao.respostas[k] = v;
                    }
                }

                // Payload para a Coleção de Presença Oficial de EDM
                const payloadPresenca = {
                    professor: professorVal,
                    email: emailVal,
                    escola: escolaVal,
                    ano: anoVal,
                    turma: turmaVal,
                    periodo: periodoVal,
                    data: dateStrBR,
                    timestamp: timestampFormatted,
                    authCode: protocoloCode,
                    origem: 'avaliacao_anual_edm',
                    tipo: 'avaliacao_e_presenca',
                    isGoogleAuth: !!currentDocente.isGoogle,
                    createdAt: now.toISOString()
                };

                const docId = emailVal.toLowerCase().replace(/[^a-z0-9]/g, '_');
                try {
                    // 1. Salva Avaliação Anual em avaliacoes_2026 usando docId exclusivo do professor
                    await setDoc(doc(db, "avaliacoes_2026", docId), payloadAvaliacao);
                    console.log("Avaliação salva com sucesso!");

                    // 2. Registra Presença Oficial na coleção presencas (compatível com lista_presenca)
                    try {
                        const presencaDocId = 'presenca_' + docId;
                        await setDoc(doc(db, "presencas", presencaDocId), payloadPresenca);
                        console.log("Presença oficial no Encontro computada com sucesso!");
                    } catch (presencaErr) {
                        console.warn("Aviso ao registrar presença oficial:", presencaErr);
                    }
                } catch (firestoreErr) {
                    console.warn("Firestore offline ou restrito, guardando backup local:", firestoreErr);
                    const savedAll = JSON.parse(localStorage.getItem('edm_avaliacoes_submetidas') || '[]');
                    savedAll.push(payloadAvaliacao);
                    localStorage.setItem('edm_avaliacoes_submetidas', JSON.stringify(savedAll));
                }

                // Salva registro local da avaliação enviada por este e-mail
                try {
                    localStorage.setItem('edm_avaliacao_enviada_' + docId, JSON.stringify(payloadAvaliacao));
                } catch (e) {}

                // Atualiza status do Card de Presença para Confirmado
                const presenceBadge = document.getElementById('presenceStatusBadge');
                if (presenceBadge) {
                    presenceBadge.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
                    presenceBadge.style.color = '#059669';
                    presenceBadge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
                    presenceBadge.innerHTML = '<i class="fas fa-check-double"></i> Presença no Encontro CONFIRMADA';
                }

                // Limpa rascunho local e na nuvem
                localStorage.removeItem(DRAFT_KEY);
                const emailForDraft = emailVal || currentDocente?.email;
                if (emailForDraft) {
                    const docId = emailForDraft.toLowerCase().replace(/[^a-z0-9]/g, '_');
                    deleteDoc(doc(db, "rascunhos_avaliacoes_2026", docId)).catch(() => {});
                }

                // Exibe modal de confirmação comemorativo
                document.getElementById('successProtocol').textContent = protocoloCode;
                document.getElementById('successTeacher').textContent = `${professorVal} (${escolaVal})`;
                document.getElementById('successModal').style.display = 'block';

                // Efeito de confetes festivos
                if (typeof confetti === 'function') {
                    try {
                        confetti({
                            particleCount: 90,
                            spread: 70,
                            origin: { y: 0.6 }
                        });
                    } catch (confettiErr) {}
                }

                isSuccess = true;
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fas fa-check-double"></i> Enviado & Presença Confirmada!';
                }
            } catch (err) {
                console.error("Erro ao enviar avaliação:", err);
                alert("Ocorreu um erro ao enviar a avaliação:\n" + (err.message || err) + "\n\nPor favor, tente novamente.");
            } finally {
                if (!isSuccess && btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fas fa-paper-plane"></i> Enviar Avaliação 2026';
                }
            }
        };

        const evalForm = document.getElementById('evaluationForm');
        if (evalForm) {
            evalForm.addEventListener('submit', window.submitEvaluationForm);
        }

        // Navegador Rápido de Questões Pendentes
        window.goToNextUnanswered = () => {
            const validation = validateCompleteEvaluation();
            if (!validation.valid) {
                if (validation.stepIndex !== undefined && validation.stepIndex !== currentStep) {
                    goToStep(validation.stepIndex, true);
                } else if (validation.element) {
                    const targetPane = validation.element.closest('.eval-step-pane');
                    if (targetPane) {
                        const stepIdx = parseInt(targetPane.id.replace('step-pane-', ''), 10);
                        if (!isNaN(stepIdx) && stepIdx !== currentStep) goToStep(stepIdx, true);
                    }
                }

                setTimeout(() => {
                    highlightUnanswered(validation);
                }, 220);
            } else {
                showToast("Parabéns! Todas as 28 questões foram preenchidas. Você já pode enviar sua avaliação.", "success");
                goToStep(6, true);
                const btnSubmit = document.getElementById('btnSubmit');
                if (btnSubmit) {
                    btnSubmit.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    btnSubmit.focus();
                }
            }
        };

        // Gerar Comprovante Oficial de Presença em PDF
        window.downloadComprovantePDF = (customData) => {
            const dataObj = customData || window._lastFoundExisting || null;
            const protocolo = dataObj?.protocolo || dataObj?.authCode || document.getElementById('successProtocol')?.textContent || 'EDM-2026';
            const rawProf = dataObj?.professor || document.getElementById('successTeacher')?.textContent || currentDocente?.nome || 'Docente';
            const professor = rawProf.includes('(') ? rawProf : `${rawProf}${dataObj?.escola ? ' (' + dataObj.escola + ')' : ''}`;
            const escola = dataObj?.escola || document.getElementById('eval-escola')?.value || currentDocente?.escola || '-';
            const email = dataObj?.email || document.getElementById('eval-email')?.value || currentDocente?.email || '-';
            const ano = document.getElementById('eval-ano')?.value || '';
            const turma = document.getElementById('eval-turma')?.value || '';
            const periodo = document.getElementById('eval-periodo')?.value || '';
            const turmas = dataObj?.turmas || [ano, turma ? `Turma ${turma}` : '', periodo ? `(${periodo})` : ''].filter(Boolean).join(' ') || '-';
            const now = new Date();
            const dateStr = dataObj?.data || (dataObj?.createdAt ? new Date(dataObj.createdAt).toLocaleDateString('pt-BR') : now.toLocaleDateString('pt-BR'));
            const timeStr = dataObj?.timestamp || now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

            const printWin = window.open('', '_blank');
            if (!printWin) {
                alert("Por favor, permita pop-ups para gerar e imprimir o comprovante em PDF.");
                window.print();
                return;
            }

            const certCss = [
                'body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 40px; color: #1e293b; background: #fff; }',
                '.cert-card { border: 3px double #2563eb; border-radius: 16px; padding: 36px 40px; max-width: 760px; margin: 0 auto; position: relative; background: #fff; }',
                '.cert-header { text-align: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }',
                '.cert-title { font-size: 1.40rem; font-weight: 800; color: #1e3a8a; text-transform: uppercase; letter-spacing: 0.02em; margin: 8px 0 4px 0; }',
                '.cert-subtitle { font-size: 0.95rem; color: #64748b; font-weight: 600; }',
                '.cert-badge-row { text-align: center; margin: 20px 0; }',
                '.presence-pill { display: inline-block; background: #ecfdf5; color: #047857; border: 1.5px solid #a7f3d0; padding: 8px 20px; border-radius: 30px; font-weight: 800; font-size: 1rem; }',
                '.cert-body { font-size: 1rem; line-height: 1.7; color: #334155; margin: 24px 0; text-align: justify; }',
                '.data-grid { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px 22px; margin: 22px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; font-size: 0.92rem; }',
                '.data-grid div strong { display: block; font-size: 0.78rem; text-transform: uppercase; color: #64748b; margin-bottom: 2px; }',
                '.cert-footer { border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 28px; display: flex; justify-content: space-between; align-items: center; font-size: 0.84rem; color: #64748b; }',
                '.cert-auth { font-family: monospace; font-size: 1.05rem; font-weight: 700; color: #2563eb; }',
                '@media print { body { padding: 0; } .no-print { display: none; } }'
            ].join('\n');

            const bodyContent = [
                '<div class="cert-card">',
                '    <div class="cert-header">',
                '        <div class="cert-title">Secretaria Municipal de Educação de Batatais</div>',
                '        <div class="cert-subtitle">Educação Digital e Midiática (EDM) • Ano Letivo de 2026</div>',
                '    </div>',
                '    <div class="cert-badge-row">',
                '        <div class="presence-pill">✓ COMPROVANTE OFICIAL DE PRESENÇA E AVALIAÇÃO</div>',
                '    </div>',
                '    <div class="cert-body">',
                '        Certificamos que o(a) docente abaixo identificado(a) participou ativamente e concluiu integralmente a <strong>Avaliação Anual de Educação Digital e Midiática 2026</strong>, tendo sua presença oficial e frequência acadêmica devidamente registradas e homologadas no Encontro Formativo de EDM.',
                '    </div>',
                '    <div class="data-grid">',
                '        <div><strong>Professor(a)</strong>' + escapeHtml(professor) + '</div>',
                '        <div><strong>E-mail Institucional</strong>' + escapeHtml(email) + '</div>',
                '        <div><strong>Escola de Atuação</strong>' + escapeHtml(escola) + '</div>',
                '        <div><strong>Ano / Turma / Período</strong>' + escapeHtml(turmas) + '</div>',
                '        <div><strong>Data da Frequência</strong>' + dateStr + ' às ' + timeStr + '</div>',
                '        <div><strong>Código de Autenticidade</strong><span class="cert-auth">' + escapeHtml(protocolo) + '</span></div>',
                '    </div>',
                '    <div class="cert-footer">',
                '        <div>Sistema Oficial de Educação Digital e Midiática<br>Prefeitura Municipal da Estância Turística de Batatais</div>',
                '        <div style="text-align: right;">Documento gerado eletronicamente em:<br><strong>' + dateStr + ' às ' + timeStr + '</strong></div>',
                '    </div>',
                '</div>',
                '<div class="no-print" style="text-align: center; margin-top: 24px;">',
                '    <button onclick="window.print()" style="background: #2563eb; color: #fff; border: none; padding: 11px 26px; border-radius: 8px; font-size: 1rem; font-weight: 700; cursor: pointer; box-shadow: 0 4px 12px rgba(37,99,235,0.25);">',
                '        Salvar como PDF / Imprimir Comprovante',
                '    </button>',
                '</div>'
            ].join('\n');

            printWin.document.open();
            printWin.document.write('<!' + 'DOCTYPE html>\n<' + 'html lang="pt-BR">\n<' + 'head>\n<' + 'meta charset="UTF-8">\n<' + 'title>Comprovante de Presença - ' + escapeHtml(protocolo) + '<' + '/title>\n<' + 'style>\n' + certCss + '\n<' + '/style>\n<' + '/head>\n<' + 'body>\n' + bodyContent + '\n<' + '/body>\n<' + '/html>');
            printWin.document.close();
            setTimeout(() => {
                try {
                    printWin.focus();
                    printWin.print();
                } catch (e) {
                    console.warn("Aviso ao disparar impressão:", e);
                }
            }, 450);
        };

        window.printComprovante = (customData) => {
            window.downloadComprovantePDF(customData);
        };

        // Alternador de tema
        const themeBtn = document.getElementById('theme-toggle');
        if (themeBtn) {
            themeBtn.onclick = () => {
                const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
                const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
                document.documentElement.setAttribute('data-theme', nextTheme);
                localStorage.setItem('theme', nextTheme);
                const icon = themeBtn.querySelector('i');
                if (icon) icon.className = nextTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
            };
            const savedTheme = localStorage.getItem('theme');
            if (savedTheme) {
                document.documentElement.setAttribute('data-theme', savedTheme);
                const icon = themeBtn.querySelector('i');
                if (icon) icon.className = savedTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
            }
        }

        // Exportação de PDF da Avaliação
        window.exportEvaluationPDF = () => {
            window.print();
        };

        // ==========================================================================
        // MELHORIAS DE UI/UX — COMBOBOX CUSTOMIZADO, TOASTS, RESUMO FINAL & ESC
        // ==========================================================================

        window.showEvalToast = (message, type = 'info', duration = 3800) => {
            let container = document.getElementById('evalToastContainer');
            if (!container) {
                container = document.createElement('div');
                container.id = 'evalToastContainer';
                container.className = 'eval-toast-container';
                document.body.appendChild(container);
            }
            const iconMap = {
                success: 'fa-check-circle',
                warning: 'fa-exclamation-triangle',
                error: 'fa-times-circle',
                info: 'fa-info-circle'
            };
            const colorMap = {
                success: '#10b981',
                warning: '#f59e0b',
                error: '#ef4444',
                info: '#2563eb'
            };
            const toast = document.createElement('div');
            toast.className = `eval-toast toast-${type}`;
            toast.innerHTML = `<i class="fas ${iconMap[type] || iconMap.info}" style="color:${colorMap[type] || colorMap.info}; font-size:1.05rem;"></i><span>${escapeHtml(message)}</span>`;
            container.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateX(16px)';
                toast.style.transition = 'opacity 0.25s, transform 0.25s';
                setTimeout(() => toast.remove(), 260);
            }, duration);
        };

        // Atualiza o Resumo Final (Etapa 7) e a Barra Flutuante de Pendências
        function updateFinalConfirmSummary() {
            const prof = document.getElementById('eval-professor')?.value.trim() || currentDocente?.nome || '-';
            const email = document.getElementById('eval-email')?.value.trim() || currentDocente?.email || '-';
            const escola = document.getElementById('eval-escola')?.value || currentDocente?.escola || '-';
            const ano = document.getElementById('eval-ano')?.value || '';
            const turma = document.getElementById('eval-turma')?.value || '';
            const periodo = document.getElementById('eval-periodo')?.value || '';
            const turmaStr = [ano, turma ? `Turma ${turma}` : '', periodo ? `(${periodo})` : ''].filter(Boolean).join(' ') || '-';

            const totalQuestions = typeof getTotalApplicableQuestions === 'function' ? getTotalApplicableQuestions() : 27;
            let answered = 0;
            if (Array.isArray(ALL_QUESTION_KEYS) && typeof isQuestionAnswered === 'function') {
                ALL_QUESTION_KEYS.forEach(q => {
                    if (q.key === 'q28' && totalQuestions < 28) return;
                    if (isQuestionAnswered(q.key)) answered++;
                });
            }
            const missing = Math.max(0, totalQuestions - answered);
            const pct = totalQuestions > 0 ? Math.min(100, Math.round((answered / totalQuestions) * 100)) : 0;

            const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
            setTxt('summaryProfNome', prof);
            setTxt('summaryProfEmail', email);
            setTxt('summaryProfEscola', escola);
            setTxt('summaryProfTurma', turmaStr);
            const progEl = document.getElementById('summaryProgresso');
            if (progEl) {
                progEl.textContent = `${answered}/${totalQuestions} (${pct}%)`;
                progEl.style.color = pct >= 100 ? '#059669' : '#d97706';
            }

            // Barra flutuante de pendências (aparece quando o docente já avançou e ainda faltam questões)
            const pendingBar = document.getElementById('floatingPendingBar');
            const pendingText = document.getElementById('floatingPendingText');
            if (pendingBar && pendingText) {
                const isLastStep = document.getElementById('step-pane-6')?.classList.contains('active');
                if (isLastStep && missing > 0) {
                    pendingText.textContent = `Falta${missing > 1 ? 'm' : ''} ${missing} questão${missing > 1 ? 'ões' : ''} obrigatória${missing > 1 ? 's' : ''}`;
                    pendingBar.style.display = 'flex';
                } else {
                    pendingBar.style.display = 'none';
                }
            }
        }

        // Combobox customizado de busca de professores (funciona perfeitamente no Desktop, Android e iOS)
        function initTeacherCombobox(inputId, isQuick) {
            const input = document.getElementById(inputId);
            if (!input || input.dataset.comboboxReady) return;
            input.dataset.comboboxReady = '1';

            // Envolve o input em um container relativo para posicionar a lista
            const wrap = document.createElement('div');
            wrap.className = 'teacher-combobox-wrap';
            input.parentNode.insertBefore(wrap, input);
            wrap.appendChild(input);

            const listEl = document.createElement('div');
            listEl.className = 'teacher-combobox-list';
            listEl.setAttribute('role', 'listbox');
            wrap.appendChild(listEl);

            let activeIdx = -1;
            let currentMatches = [];

            const closeList = () => {
                listEl.classList.remove('open');
                activeIdx = -1;
            };

            const selectMatch = (teacher) => {
                if (!teacher) return;
                input.value = (teacher.nome || '').toUpperCase();
                closeList();
                onTeacherNameChange(input, isQuick);
                updateFinalConfirmSummary();
                window.showEvalToast(`Dados de ${teacher.nome} preenchidos automaticamente.`, 'success', 2600);
            };

            const renderMatches = () => {
                const q = normalizeStr(input.value || '');
                if (!Array.isArray(professoresListCache) || professoresListCache.length === 0) {
                    closeList();
                    return;
                }
                if (q.length < 1) {
                    currentMatches = professoresListCache.slice(0, 8);
                } else {
                    currentMatches = professoresListCache.filter(p => {
                        const n = normalizeStr(p.nome || '');
                        const e = (p.email || '').toLowerCase();
                        const s = normalizeStr(p.escola || '');
                        return n.includes(q) || e.includes(q.toLowerCase()) || s.includes(q);
                    }).slice(0, 8);
                }

                if (currentMatches.length === 0) {
                    closeList();
                    return;
                }

                // Se já é correspondência exata única e o usuário não está focado digitando, não precisa manter aberto
                if (currentMatches.length === 1 && normalizeStr(currentMatches[0].nome) === q) {
                    closeList();
                    return;
                }

                listEl.innerHTML = currentMatches.map((p, idx) => `
                    <button type="button" class="teacher-combobox-item ${idx === activeIdx ? 'active' : ''}" data-idx="${idx}">
                        <span class="teacher-combobox-name">${escapeHtml(p.nome || '')}</span>
                        <span class="teacher-combobox-meta">
                            ${p.escola ? `<span class="teacher-combobox-school">${escapeHtml(p.escola)}</span>` : ''}
                            <span>${p.email ? escapeHtml(p.email) : 'Sem e-mail cadastrado'}</span>
                        </span>
                    </button>
                `).join('');

                listEl.querySelectorAll('.teacher-combobox-item').forEach(btn => {
                    btn.addEventListener('mousedown', (ev) => {
                        ev.preventDefault();
                        const i = parseInt(btn.dataset.idx, 10);
                        selectMatch(currentMatches[i]);
                    });
                });

                listEl.classList.add('open');
            };

            input.addEventListener('focus', renderMatches);
            input.addEventListener('input', () => {
                activeIdx = -1;
                renderMatches();
            });
            input.addEventListener('keydown', (e) => {
                if (!listEl.classList.contains('open')) return;
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    activeIdx = Math.min(currentMatches.length - 1, activeIdx + 1);
                    renderMatches();
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    activeIdx = Math.max(0, activeIdx - 1);
                    renderMatches();
                } else if (e.key === 'Enter' && activeIdx >= 0 && currentMatches[activeIdx]) {
                    e.preventDefault();
                    selectMatch(currentMatches[activeIdx]);
                } else if (e.key === 'Escape') {
                    closeList();
                }
            });
            input.addEventListener('blur', () => setTimeout(closeList, 160));
        }

        initTeacherCombobox('eval-professor', false);
        initTeacherCombobox('quickNome', true);

        // Atualiza resumo final em mudanças de campos ou etapas
        document.getElementById('evaluationForm')?.addEventListener('input', updateFinalConfirmSummary);
        document.getElementById('evaluationForm')?.addEventListener('change', updateFinalConfirmSummary);
        document.getElementById('evalStepper')?.addEventListener('click', () => setTimeout(updateFinalConfirmSummary, 60));
        document.querySelectorAll('.step-nav-footer button').forEach(btn => {
            btn.addEventListener('click', () => setTimeout(updateFinalConfirmSummary, 80));
        });
        setTimeout(updateFinalConfirmSummary, 400);

        // Fecha modais ao pressionar Escape
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            const authModal = document.getElementById('authGateModal');
            if (authModal && authModal.style.display === 'block') {
                window.closeAuthGateModal();
            }
            const successModal = document.getElementById('successModal');
            if (successModal && successModal.style.display === 'block') {
                successModal.style.display = 'none';
            }
        });

        // ==========================================================================
        // BLOCO 2 — CONTAGEM POR ETAPA NO STEPPER, SALVO ÀS HH:MM & LINK PRÉ-IDENTIFICADO
        // ==========================================================================

        function updateStepperMiniCounts() {
            if (typeof STEP_DEFINITIONS === 'undefined' || typeof isQuestionAnswered !== 'function') return;
            const q27Val = document.querySelector('input[name="q27"]:checked')?.value || '';
            const needsQ28 = q27Val.includes('Não') || q27Val.includes('dúvida');

            STEP_DEFINITIONS.forEach((stepDef, idx) => {
                if (idx === 0 || !stepDef || !Array.isArray(stepDef.questions)) return;
                const btn = document.getElementById(`step-btn-${idx}`);
                if (!btn) return;
                let pill = document.getElementById(`step-count-${idx}`);
                if (!pill) {
                    pill = document.createElement('span');
                    pill.id = `step-count-${idx}`;
                    pill.className = 'stepper-mini-count';
                    btn.appendChild(pill);
                }
                const applicable = stepDef.questions.filter(qKey => qKey !== 'q28' || needsQ28);
                const answered = applicable.filter(qKey => isQuestionAnswered(qKey)).length;
                const isDone = applicable.length > 0 && answered >= applicable.length;
                pill.textContent = isDone ? `${answered}/${applicable.length} ✓` : `${answered}/${applicable.length}`;
                pill.classList.toggle('done', isDone);
            });
        }

        function stampAutosaveTime() {
            const ds = document.getElementById('draftStatus');
            if (!ds) return;
            const now = new Date();
            const hh = String(now.getHours()).padStart(2, '0');
            const mm = String(now.getMinutes()).padStart(2, '0');
            ds.innerHTML = `<i class="fas fa-check-circle"></i> Salvo às ${hh}:${mm}`;
            ds.style.color = '#10b981';
        }

        // Vincula atualização das contagens do Stepper e timestamp de salvamento
        let _autosaveStampTimer = null;
        document.getElementById('evaluationForm')?.addEventListener('input', () => {
            updateStepperMiniCounts();
            clearTimeout(_autosaveStampTimer);
            _autosaveStampTimer = setTimeout(stampAutosaveTime, 650);
        });
        document.getElementById('evaluationForm')?.addEventListener('change', () => {
            updateStepperMiniCounts();
            clearTimeout(_autosaveStampTimer);
            _autosaveStampTimer = setTimeout(stampAutosaveTime, 450);
        });
        setTimeout(updateStepperMiniCounts, 500);

        // Link Direto Pré-identificado (?email=...&nome=...&prof=...&escola=...)
        (async function applyPreIdentifiedUrlParams() {
            try {
                const params = new URLSearchParams(window.location.search);
                const paramEmail = (params.get('email') || '').trim().toLowerCase();
                const paramNome = (params.get('nome') || params.get('prof') || '').trim();
                const paramEscola = (params.get('escola') || '').trim();
                if (!paramEmail && !paramNome && !paramEscola) return;

                // Aguarda brevemente o carregamento da lista de professores para enriquecer escola/ano/turma
                let tries = 0;
                while ((!Array.isArray(professoresListCache) || professoresListCache.length === 0) && tries < 15) {
                    await new Promise(r => setTimeout(r, 150));
                    tries++;
                }

                const matched = findTeacherInCache(paramEmail, paramNome);
                const finalNome = (matched?.nome || paramNome || '').toUpperCase();
                const finalEmail = (matched?.email || paramEmail || '').toLowerCase();
                if (!finalEmail && !finalNome) return;

                setAuthenticatedTeacher({
                    nome: finalNome,
                    email: finalEmail,
                    escola: paramEscola || matched?.escola || '',
                    ano: matched?.ano || '',
                    turma: matched?.turma || '',
                    turno: matched?.turno || '',
                    turmas: matched?.turma ? `${matched.ano || ''} ${matched.turma}` : '',
                    isGoogle: false
                });
                updateFinalConfirmSummary();
                updateStepperMiniCounts();
                window.showEvalToast(`Bem-vindo(a), ${finalNome || finalEmail}! Seus dados foram preenchidos automaticamente.`, 'success', 4200);
            } catch (err) {
                console.warn('Aviso ao aplicar parâmetros de pré-identificação:', err);
            }
        })();
    