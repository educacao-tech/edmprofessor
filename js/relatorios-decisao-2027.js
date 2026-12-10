        // =========================================================================
        // RELATÓRIO ESTRATÉGICO DE DECISÃO — PLANEJAMENTO EDM 2027 (PDF & WORD)
        // =========================================================================
        (function initStrategicDecisionReport2027() {
            const esc = (s) => String(s || '')
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
            const safeStr = (v) => Array.isArray(v) ? v.join(' ').trim() : String(v || '').trim();

            function computeDecisionData() {
                const evals = Array.isArray(window.allAvaliacoes) ? window.allAvaliacoes : (typeof allAvaliacoes !== 'undefined' ? allAvaliacoes : []);
                const total = evals.length;
                if (total === 0) return null;

                const keys = typeof window.resolveAdvancedKeys === 'function' ? window.resolveAdvancedKeys() : {
                    planejamento: 'q1', adequacao: 'q2', tempo: 'q3', metodologias: 'q6',
                    aproveitamento: 'q8', competencias: 'q9', interesse: 'q10', seguranca: 'q15', continuidade: 'q22'
                };

                const calcPct = (k, pred) => {
                    let valid = 0, pos = 0;
                    evals.forEach(a => {
                        const v = a.respostas?.[k];
                        if (v !== undefined && v !== null && safeStr(v) !== '') {
                            valid++;
                            if (pred(norm(safeStr(v)))) pos++;
                        }
                    });
                    return valid > 0 ? Math.round((pos / valid) * 100) : 0;
                };

                const kpis = [
                    { label: 'Planejamento Anual (Excelente/Bom)', pct: calcPct(keys.planejamento || 'q1', v => v.includes('excelente') || v.includes('bom')) },
                    { label: 'Adequação à Faixa Etária (Sempre/Maioria)', pct: calcPct(keys.adequacao || 'q2', v => v.includes('sempre') || v.includes('maioria')) },
                    { label: 'Tempo de Aula Suficiente (Sim)', pct: calcPct(keys.tempo || 'q3', v => v.startsWith('sim') || (v.includes('suficiente') && !v.includes('nao') && !v.includes('parcial'))) },
                    { label: 'Metodologias (Muito Satisf./Satisf.)', pct: calcPct(keys.metodologias || 'q6', v => v.includes('satisf')) },
                    { label: 'Aproveitamento dos Alunos (Excelente/Bom)', pct: calcPct(keys.aproveitamento || 'q8', v => v.includes('excelente') || v.includes('bom')) },
                    { label: 'Engajamento dos Alunos (Sempre/Maioria)', pct: calcPct(keys.interesse || 'q10', v => v.includes('sempre') || v.includes('maioria')) },
                    { label: 'Segurança Docente (Sempre/Maioria)', pct: calcPct(keys.seguranca || 'q15', v => v.includes('sempre') || v.includes('maioria') || v === 'sim' || v.startsWith('sim.')) },
                    { label: 'Intenção de Continuidade 2027', pct: calcPct(keys.continuidade || 'q22', v => v.includes('com certeza') || v.includes('provavelmente') || v.includes('dependendo')) }
                ];

                const bySchool = {};
                evals.forEach(a => {
                    const sc = (a.escola || 'NÃO INFORMADA').toUpperCase().trim();
                    bySchool[sc] = (bySchool[sc] || 0) + 1;
                });
                const schoolBreakdown = Object.entries(bySchool).sort((a, b) => b[1] - a[1]);

                // Ranking dos 8 temas mais citados nas respostas dissertativas
                const THEMES = [
                    { id: 'formacao', label: 'Formação Continuada, Oficinas Práticas & HTPC Online', action: 'Estruturar oficinas práticas nos 3 eixos da BNCC Computação e manter/fortalecer o HTPC Online.', re: /formac|capacitac|curso|oficina|treinamento|orientac|aprender|aperfeico|estudo|pratica/ },
                    { id: 'planejamento_troca', label: 'Planejamento Integrado, Troca entre Pares & Clareza Curricular', action: 'Definir trilha curricular já no 1º bimestre com blocos fixos de troca entre professores do mesmo ano.', re: /planejamento|troca|compartilh|htpc|parceria|colega|reuniao|colabora|apoio|acompanhamento|coordenac|orientac/ },
                    { id: 'material_didatico', label: 'Material Didático Estruturado / Apostila / Banco de Atividades Prontas', action: 'Entregar Kit Curricular 2027 com banco de atividades práticas por ano/habilidade (incluindo opções desplugadas).', re: /apostila|livro|material didatico|caderno|sequencia|sugestoes de atividade|banco de atividade|atividades prontas|jogo|jogos|ludic|plataform|site|aplicativo|app|recurso/ },
                    { id: 'tempo', label: 'Tempo Reduzido de Aula (1 aula/semana + deslocamento)', action: 'Desenhar sequências modulares em blocos de 2 a 3 aulas e alinhar logística prévia de equipamentos.', re: /\btempo\b|curto|reduzido|pouco tempo|uma aula|1 aula|50 min|45 min|horario|carga horaria|deslocamento|corrido/ },
                    { id: 'gestao_espaco', label: 'Logística, Espaço Físico & Apoio da Gestão Escolar', action: 'Alinhar com diretores antes do início letivo a escala fixa de uso das salas e equipamentos.', re: /gestao|direc|espaco|sala propria|ambiente|organizacao da escola|agendamento|disponibilidade/ },
                    { id: 'infra_equip', label: 'Equipamentos & Acesso à Sala de Informática', action: 'Realizar vistoria preventiva de Chromebooks/tablets/computadores nas unidades prioritárias.', re: /equipament|computador|chromebook|tablet|celular|notebook|laboratorio|sala de informatica|lousa|televisao|\btv\b|projetor|datashow|mouse|teclado|impressora|aparelho|maquina|fone/ },
                    { id: 'alfabetizacao', label: 'Adaptação para Alfabetização (1º–2º ano) & Heterogeneidade', action: 'Criar trilha lúdica pronta para turmas em fase de alfabetização e estratégias de inclusão.', re: /alfabetiz|leitura|escrita|nivel|niveis|dificuldade de aprendizagem|inclusao|aee|defasagem|adaptac|faixa etaria|1º ano|2º ano/ },
                    { id: 'internet', label: 'Internet / Wi-Fi Instável ou Ausente', action: 'Mapear pontos críticos de Wi-Fi junto à TI e disponibilizar acervo de aulas offline/desplugadas.', re: /internet|wi-?fi|conexao|rede|sinal|offline|carregamento/ }
                ];

                const openKeys = ['q4', 'q12', 'q13', 'q19', 'q20'];
                const themeStats = THEMES.map(t => {
                    let docentes = 0, mencoes = 0;
                    const escMap = {};
                    evals.forEach(a => {
                        let hit = false;
                        openKeys.forEach(k => {
                            const txt = norm(a.respostas?.[k]);
                            if (txt && t.re.test(txt)) { mencoes++; hit = true; }
                        });
                        if (hit) {
                            docentes++;
                            const sc = (a.escola || 'OUTRA').toUpperCase().trim();
                            escMap[sc] = (escMap[sc] || 0) + 1;
                        }
                    });
                    const topSchools = Object.entries(escMap).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s, c]) => `${s} (${c})`).join(', ');
                    return { ...t, docentes, pct: Math.round((docentes / total) * 100), mencoes, topSchools };
                }).sort((a, b) => b.docentes - a.docentes);

                // Competências Q9 (Consolidados vs Lacunas)
                const compCounts = {};
                evals.forEach(a => {
                    const v = a.respostas?.[keys.competencias || 'q9'];
                    const arr = Array.isArray(v) ? v : (v ? [v] : []);
                    arr.forEach(it => {
                        const s = String(it || '').trim();
                        if (s && s.length > 4) compCounts[s] = (compCounts[s] || 0) + 1;
                    });
                });
                const competencias = Object.entries(compCounts)
                    .map(([label, count]) => ({ label, count, pct: Math.round((count / total) * 100) }))
                    .sort((a, b) => b.count - a.count);

                // Motivos de dúvida/saída 2027 (Q23)
                const q23List = evals
                    .map(a => ({ escola: (a.escola || '-').toUpperCase().trim(), texto: safeStr(a.respostas?.q23) }))
                    .filter(x => x.texto.length > 2);

                // Ideias de Acolhimento 2027 (Q21)
                const ignoreRe = /^(nao tenho|nada|sem ideia|nenhuma|nao pensei|no momento|infelizmente|\.+|-+)$/i;
                const q21Ideas = evals
                    .map(a => ({ escola: (a.escola || '-').toUpperCase().trim(), texto: safeStr(a.respostas?.q21) }))
                    .filter(x => x.texto.length >= 25 && !ignoreRe.test(norm(x.texto)) && !norm(x.texto).startsWith('nao tenho') && !norm(x.texto).startsWith('infelizmente nao') && !norm(x.texto).startsWith('no momento da avaliacao nao'))
                    .slice(0, 8);

                return { total, nowStr: new Date().toLocaleString('pt-BR'), schoolBreakdown, kpis, themeStats, competencias, q23List, q21Ideas };
            }

            window.exportStrategicDecisionReport2027PDF = () => {
                const d = computeDecisionData();
                if (!d) { alert('Nenhuma avaliação carregada para gerar o relatório.'); return; }
                const win = window.open('', '_blank', 'width=1020,height=800');
                if (!win) { alert('Permita pop-ups para gerar o Relatório Estratégico em PDF.'); return; }

                const css = 'body{font-family:Arial,sans-serif;color:#1e293b;margin:24px 28px;line-height:1.48;font-size:12.5px;}' +
                    'h1{font-size:18px;color:#383d7f;margin:0 0 4px;}h2{font-size:14px;color:#0f172a;border-bottom:2px solid #383d7f;padding-bottom:4px;margin:20px 0 10px;page-break-after:avoid;}' +
                    '.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #383d7f;padding-bottom:10px;margin-bottom:14px;}' +
                    '.callout{background:#f0fdf4;border-left:4px solid #0f766e;padding:10px 14px;border-radius:6px;margin:10px 0 14px;}' +
                    '.warn{background:#fffbeb;border-left:4px solid #f59e0b;padding:10px 14px;border-radius:6px;margin:10px 0 14px;}' +
                    'table{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:11.5px;}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;}th{background:#f1f5f9;font-size:10.5px;text-transform:uppercase;color:#334155;}' +
                    '.num{text-align:center;font-weight:700;}.bar-wrap{background:#e2e8f0;height:8px;border-radius:999px;overflow:hidden;min-width:70px;}.bar-fill{height:100%;background:#383d7f;}' +
                    '.pill-ok{color:#047857;font-weight:800;}.pill-warn{color:#b45309;font-weight:800;}.pill-crit{color:#b91c1c;font-weight:800;}' +
                    'ul{margin:6px 0 12px 18px;padding:0;}li{margin-bottom:5px;}@media print{.no-print{display:none;}body{margin:14px;}}';

                const kpiRows = d.kpis.map(k => {
                    const cls = k.pct >= 85 ? 'pill-ok' : (k.pct >= 70 ? 'pill-warn' : 'pill-crit');
                    return `<tr><td><strong>${esc(k.label)}</strong></td><td class="num ${cls}">${k.pct}%</td><td><div class="bar-wrap"><div class="bar-fill" style="width:${k.pct}%;background:${k.pct >= 85 ? '#10b981' : (k.pct >= 70 ? '#f59e0b' : '#ef4444')};"></div></div></td></tr>`;
                }).join('');

                const themeRows = d.themeStats.map((t, i) =>
                    `<tr><td class="num">${i + 1}º</td><td><strong>${esc(t.label)}</strong></td><td class="num">${t.docentes}/${d.total} (${t.pct}%)</td><td class="num">${t.mencoes}</td><td>${esc(t.topSchools || '-')}</td></tr>`
                ).join('');

                const strongComp = d.competencias.filter(c => c.pct >= 50);
                const gapComp = d.competencias.filter(c => c.pct < 50);
                const compHtml = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">` +
                    `<div class="callout" style="margin:0;"><strong>Competências Consolidadas (≥ 50%):</strong><ul>${strongComp.map(c => `<li>${esc(c.label)}: <strong>${c.pct}%</strong> (${c.count})</li>`).join('') || '<li>Sem registros</li>'}</ul></div>` +
                    `<div class="warn" style="margin:0;"><strong>Lacunas Críticas para 2027 (&lt; 50%):</strong><ul>${gapComp.map(c => `<li>${esc(c.label)}: <strong>${c.pct}%</strong> (${c.count})</li>`).join('') || '<li>Nenhuma lacuna crítica abaixo de 50%</li>'}</ul></div>` +
                    `</div>`;

                const q23Html = d.q23List.length > 0
                    ? `<ul>${d.q23List.map(x => `<li><strong>[${esc(x.escola)}]</strong> ${esc(x.texto)}</li>`).join('')}</ul>`
                    : `<p style="color:#047857;font-weight:700;">Nenhum relato de dúvida ou desistência registrado na Q23.</p>`;

                const topActionsHtml = d.themeStats.filter(t => t.docentes > 0).slice(0, 6).map((t, i) =>
                    `<li><strong>Prioridade ${i + 1} — ${esc(t.label)} (${t.pct}% dos docentes):</strong> ${esc(t.action)}</li>`
                ).join('');

                const q21Html = d.q21Ideas.length > 0
                    ? `<ul>${d.q21Ideas.map(x => `<li><strong>[${esc(x.escola)}]</strong> ${esc(x.texto)}</li>`).join('')}</ul>`
                    : `<p>Sem sugestões registradas na Q21.</p>`;

                const htmlDoc = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório Estratégico de Decisão — EDM 2027</title><style>' + css + '<' + '/style><' + '/head><body>' +
                    '<div class="header"><div><h1>Relatório Estratégico de Decisão — Planejamento EDM 2027</h1>' +
                    '<div style="font-size:12px;color:#475569;">Secretaria Municipal de Educação de Batatais • Educação Digital e Midiática</div></div>' +
                    '<div style="text-align:right;font-size:11px;color:#64748b;">Gerado em: ' + esc(d.nowStr) + '<br>Base: <strong>' + d.total + ' avaliações</strong> (' + d.schoolBreakdown.map(([s, c]) => `${esc(s)}: ${c}`).join(' • ') + ')</div></div>' +
                    '<h2>1. Termômetro Geral da Rede (Indicadores Quantitativos)</h2>' +
                    '<table><thead><tr><th>Indicador Pedagógico / Operacional</th><th style="width:110px;text-align:center;">Índice Positivo</th><th style="width:160px;">Desempenho</th></tr></thead><tbody>' + kpiRows + '</tbody></table>' +
                    '<h2>2. Ranking dos Pontos Mais Citados (Respostas Dissertativas)</h2>' +
                    '<table><thead><tr><th style="width:45px;text-align:center;">#</th><th>Tema Recorrente (Q4, Q12, Q13, Q19, Q20)</th><th style="width:125px;text-align:center;">Docentes</th><th style="width:75px;text-align:center;">Menções</th><th>Escolas com Maior Incidência</th></tr></thead><tbody>' + themeRows + '</tbody></table>' +
                    '<h2>3. Forças × Lacunas de Aprendizagem dos Alunos (Q9)</h2>' + compHtml +
                    '<h2>4. Retenção Docente 2027 — Relatos de Dúvida ou Saída (Q23)</h2>' + q23Html +
                    '<h2>5. Plano de Decisões e Atitudes Priorizadas para 2027</h2><ul>' + topActionsHtml + '</ul>' +
                    '<h2>6. Banco de Ideias — Semana de Acolhimento 2027 (Q21)</h2>' + q21Html +
                    '<div class="no-print" style="text-align:center;margin-top:22px;"><button onclick="window.print()" style="padding:10px 24px;background:#0f766e;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">Imprimir / Salvar em PDF</button></div>' +
                    '<' + '/body><' + '/html>';

                win.document.write(htmlDoc);
                win.document.close();
            };

            window.exportStrategicDecisionReport2027DOCX = async () => {
                const d = computeDecisionData();
                if (!d) { alert('Nenhuma avaliação carregada para gerar o relatório.'); return; }
                let docxLib = window.docx;
                if (!docxLib && typeof window.ensureDocxLibraryLoaded === 'function') {
                    try { docxLib = await window.ensureDocxLibraryLoaded(); } catch (e) {}
                }
                if (!docxLib) { alert('Biblioteca Word (.docx) não pôde ser carregada. Verifique sua conexão e tente novamente.'); return; }
                const { Document, Packer, Paragraph, TextRun, HeadingLevel } = docxLib;

                const children = [
                    new Paragraph({ text: 'RELATÓRIO ESTRATÉGICO DE DECISÃO — PLANEJAMENTO EDM 2027', heading: HeadingLevel.HEADING_1 }),
                    new Paragraph({ children: [new TextRun({ text: `Secretaria Municipal de Educação de Batatais • Base: ${d.total} avaliações • Gerado em ${d.nowStr}`, italics: true, color: '555555', size: 19 })], spacing: { after: 180 } }),
                    new Paragraph({ text: '1. Termômetro Geral da Rede (Indicadores Quantitativos)', heading: HeadingLevel.HEADING_2 }),
                    ...d.kpis.map(k => new Paragraph({ children: [new TextRun({ text: `• ${k.label}: `, bold: true, size: 20 }), new TextRun({ text: `${k.pct}%`, bold: true, color: k.pct >= 85 ? '047857' : 'B45309', size: 20 })], spacing: { after: 60 } })),
                    new Paragraph({ text: '2. Ranking dos Pontos Mais Citados nas Respostas Dissertativas', heading: HeadingLevel.HEADING_2, spacing: { before: 160 } }),
                    ...d.themeStats.map((t, i) => new Paragraph({ children: [
                        new TextRun({ text: `${i + 1}º ${t.label} — `, bold: true, size: 20 }),
                        new TextRun({ text: `${t.docentes}/${d.total} docentes (${t.pct}%) | ${t.mencoes} menções`, bold: true, color: '383D7F', size: 20 }),
                        new TextRun({ text: t.topSchools ? ` • Escolas: ${t.topSchools}` : '', size: 19, color: '475569' })
                    ], spacing: { after: 80 } })),
                    new Paragraph({ text: '3. Competências dos Alunos (Q9) — Forças × Lacunas', heading: HeadingLevel.HEADING_2, spacing: { before: 160 } }),
                    ...d.competencias.map(c => new Paragraph({ children: [
                        new TextRun({ text: `${c.pct < 50 ? '[LACUNA 2027] ' : '[CONSOLIDADO] '}`, bold: true, color: c.pct < 50 ? 'B45309' : '047857', size: 19 }),
                        new TextRun({ text: `${c.label}: ${c.pct}% (${c.count} docentes)`, size: 20 })
                    ], spacing: { after: 60 } })),
                    new Paragraph({ text: '4. Retenção Docente 2027 — Relatos da Q23', heading: HeadingLevel.HEADING_2, spacing: { before: 160 } }),
                    ...(d.q23List.length > 0
                        ? d.q23List.map(x => new Paragraph({ children: [new TextRun({ text: `[${x.escola}] `, bold: true, size: 20 }), new TextRun({ text: x.texto, size: 20 })], spacing: { after: 70 } }))
                        : [new Paragraph({ children: [new TextRun({ text: 'Nenhum relato de dúvida ou desistência registrado.', size: 20 })] })]),
                    new Paragraph({ text: '5. Plano de Decisões e Atitudes Priorizadas para 2027', heading: HeadingLevel.HEADING_2, spacing: { before: 160 } }),
                    ...d.themeStats.filter(t => t.docentes > 0).slice(0, 6).map((t, i) => new Paragraph({ children: [
                        new TextRun({ text: `${i + 1}. ${t.label} (${t.pct}%): `, bold: true, size: 20 }),
                        new TextRun({ text: t.action, size: 20 })
                    ], spacing: { after: 90 } })),
                    new Paragraph({ text: '6. Ideias Selecionadas para a Semana de Acolhimento 2027 (Q21)', heading: HeadingLevel.HEADING_2, spacing: { before: 160 } }),
                    ...d.q21Ideas.map(x => new Paragraph({ children: [new TextRun({ text: `[${x.escola}] `, bold: true, size: 20 }), new TextRun({ text: x.texto, size: 20 })], spacing: { after: 80 } }))
                ];

                const docFile = new Document({ sections: [{ children }] });
                const blob = await Packer.toBlob(docFile);
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `relatorio_estrategico_decisao_edm2027_${new Date().toISOString().slice(0, 10)}.docx`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            };
        })();
