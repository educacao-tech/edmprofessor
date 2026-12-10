// Matriz padrão de questões da Avaliação Anual EDM 2026 (fallback caso Firestore esteja offline)
        export const DEFAULT_QUESTIONS_DATA = [
    {
        "key": "q1",
        "num": 1,
        "bloco": 1,
        "blocoTitle": "Bloco 1 – Planejamento e Organização",
        "title": "1. Como você avalia o planejamento das aulas de Educação Digital e Midiática desenvolvido durante o ano?",
        "type": "radio",
        "required": true,
        "options": [
            "Excelente",
            "Bom",
            "Regular",
            "Precisa melhorar"
        ]
    },
    {
        "key": "q2",
        "num": 2,
        "bloco": 1,
        "blocoTitle": "Bloco 1 – Planejamento e Organização",
        "title": "2. Os conteúdos e as habilidades trabalhados foram adequados à faixa etária e às necessidades dos alunos?",
        "type": "radio",
        "required": true,
        "options": [
            "Sempre",
            "Na maioria das vezes",
            "Algumas vezes",
            "Raramente"
        ]
    },
    {
        "key": "q3",
        "num": 3,
        "bloco": 1,
        "blocoTitle": "Bloco 1 – Planejamento e Organização",
        "title": "3. O tempo destinado às aulas foi suficiente para desenvolver as propostas planejadas?",
        "type": "radio",
        "required": true,
        "options": [
            "Sim, foi suficiente.",
            "Parcialmente.",
            "Não foi suficiente."
        ]
    },
    {
        "key": "q4",
        "num": 4,
        "bloco": 1,
        "blocoTitle": "Bloco 1 – Planejamento e Organização",
        "title": "4. Quais foram as principais dificuldades encontradas na organização e no planejamento das aulas?",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q5",
        "num": 5,
        "bloco": 2,
        "blocoTitle": "Bloco 2 – Desenvolvimento e Práticas Pedagógicas",
        "title": "5. Como você avalia as propostas e metodologias utilizadas nas aulas?",
        "type": "radio",
        "required": true,
        "options": [
            "Muito satisfatórias",
            "Satisfatórias",
            "Pouco satisfatórias",
            "Insatisfatórias"
        ]
    },
    {
        "key": "q6",
        "num": 6,
        "bloco": 2,
        "blocoTitle": "Bloco 2 – Desenvolvimento e Práticas Pedagógicas",
        "title": "6. Quais estratégias despertaram maior interesse e participação dos alunos?",
        "type": "checkbox",
        "required": true,
        "options": [
            "Jogos e atividades interativas.",
            "Atividades práticas no computador ou tablet.",
            "Atividades impressas e de registro.",
            "Produção de textos, imagens e conteúdos digitais.",
            "Pesquisas e trabalhos investigativos.",
            "Projetos e atividades coletivas."
        ]
    },
    {
        "key": "q7",
        "num": 7,
        "bloco": 2,
        "blocoTitle": "Bloco 2 – Desenvolvimento e Práticas Pedagógicas",
        "title": "7. Os recursos tecnológicos disponíveis atenderam às necessidades das aulas?",
        "type": "radio",
        "required": true,
        "options": [
            "Sim.",
            "Parcialmente.",
            "Não."
        ]
    },
    {
        "key": "q8",
        "num": 8,
        "bloco": 2,
        "blocoTitle": "Bloco 2 – Desenvolvimento e Práticas Pedagógicas",
        "title": "8. Quais atividades ou experiências você considera que tiveram maior sucesso durante o ano? Por quê?",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q9",
        "num": 9,
        "bloco": 3,
        "blocoTitle": "Bloco 3 – Aprendizagem e Desenvolvimento dos Alunos",
        "title": "9. De maneira geral, como você avalia o aproveitamento dos alunos nas aulas de Educação Digital e Midiática?",
        "type": "radio",
        "required": true,
        "options": [
            "Excelente",
            "Bom",
            "Regular",
            "Insatisfatório"
        ]
    },
    {
        "key": "q10",
        "num": 10,
        "bloco": 3,
        "blocoTitle": "Bloco 3 – Aprendizagem e Desenvolvimento dos Alunos",
        "title": "10. Você percebeu avanços dos alunos em relação às habilidades e aos conhecimentos trabalhados?",
        "type": "radio",
        "required": true,
        "options": [
            "Sim, avanços significativos.",
            "Sim, avanços parciais.",
            "Poucos avanços.",
            "Não foi possível perceber avanços."
        ]
    },
    {
        "key": "q11",
        "num": 11,
        "bloco": 3,
        "blocoTitle": "Bloco 3 – Aprendizagem e Desenvolvimento dos Alunos",
        "title": "11. Em quais aspectos você percebeu maior desenvolvimento dos alunos?",
        "type": "checkbox",
        "required": true,
        "options": [
            "Uso consciente e responsável das tecnologias.",
            "Segurança e proteção no ambiente digital.",
            "Identificação de informações confiáveis e falsas.",
            "Criatividade e produção de conteúdos digitais.",
            "Pensamento computacional e resolução de problemas.",
            "Autonomia no uso dos recursos tecnológicos.",
            "Colaboração e trabalho em equipe."
        ]
    },
    {
        "key": "q12",
        "num": 12,
        "bloco": 3,
        "blocoTitle": "Bloco 3 – Aprendizagem e Desenvolvimento dos Alunos",
        "title": "12. Os alunos demonstraram interesse e envolvimento nas propostas desenvolvidas?",
        "type": "radio",
        "required": true,
        "options": [
            "Sempre.",
            "Na maioria das vezes.",
            "Algumas vezes.",
            "Raramente."
        ]
    },
    {
        "key": "q13",
        "num": 13,
        "bloco": 3,
        "blocoTitle": "Bloco 3 – Aprendizagem e Desenvolvimento dos Alunos",
        "title": "13. Quais aprendizagens você considera mais significativas para os alunos neste ano? Há alguma habilidade que precisa ser retomada ou fortalecida?",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q14",
        "num": 14,
        "bloco": 4,
        "blocoTitle": "Bloco 4 – Desafios e Necessidades",
        "title": "14. Quais foram os principais desafios enfrentados durante as aulas?",
        "type": "checkbox",
        "required": true,
        "options": [
            "Falta ou insuficiência de equipamentos.",
            "Problemas de conexão com a internet.",
            "Tempo reduzido para as atividades.",
            "Dificuldade dos alunos em utilizar os recursos.",
            "Diferenças nos níveis de aprendizagem das turmas.",
            "Dificuldade em ter apoio da Gestão Escolar."
        ]
    },
    {
        "key": "q15",
        "num": 15,
        "bloco": 4,
        "blocoTitle": "Bloco 4 – Desafios e Necessidades",
        "title": "15. Você considera que recebeu orientações e materiais suficientes para desenvolver as aulas?",
        "type": "radio",
        "required": true,
        "options": [
            "Sim.",
            "Parcialmente.",
            "Não."
        ]
    },
    {
        "key": "q16",
        "num": 16,
        "bloco": 4,
        "blocoTitle": "Bloco 4 – Desafios e Necessidades",
        "title": "16. Que recursos, materiais, formações ou orientações poderiam contribuir para melhorar seu trabalho em 2027?",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q17",
        "num": 17,
        "bloco": 5,
        "blocoTitle": "Bloco 5 – Autoavaliação Docente",
        "title": "17. Como você avalia seu envolvimento e comprometimento com as aulas de Educação Digital e Midiática?",
        "type": "radio",
        "required": true,
        "options": [
            "Excelente.",
            "Bom.",
            "Regular.",
            "Precisa melhorar."
        ]
    },
    {
        "key": "q18",
        "num": 18,
        "bloco": 5,
        "blocoTitle": "Bloco 5 – Autoavaliação Docente",
        "title": "18. Você se sentiu preparado(a) e seguro(a) para desenvolver os conteúdos propostos?",
        "type": "radio",
        "required": true,
        "options": [
            "Sempre.",
            "Na maioria das vezes.",
            "Algumas vezes.",
            "Raramente."
        ]
    },
    {
        "key": "q19",
        "num": 19,
        "bloco": 5,
        "blocoTitle": "Bloco 5 – Autoavaliação Docente",
        "title": "19. Durante o ano, você buscou diversificar as estratégias de ensino para atender às diferentes necessidades dos alunos?",
        "type": "radio",
        "required": true,
        "options": [
            "Sempre.",
            "Na maioria das vezes.",
            "Algumas vezes.",
            "Raramente."
        ]
    },
    {
        "key": "q20",
        "num": 20,
        "bloco": 5,
        "blocoTitle": "Bloco 5 – Autoavaliação Docente",
        "title": "20. Você conseguiu acompanhar e identificar as dificuldades e os avanços individuais e coletivos dos alunos?",
        "type": "radio",
        "required": true,
        "options": [
            "Sim, satisfatoriamente.",
            "Parcialmente.",
            "Com dificuldades."
        ]
    },
    {
        "key": "q21",
        "num": 21,
        "bloco": 5,
        "blocoTitle": "Bloco 5 – Autoavaliação Docente",
        "title": "21. Você considera que suas intervenções contribuíram para o desenvolvimento da autonomia, da criatividade e do pensamento crítico dos alunos?",
        "type": "radio",
        "required": true,
        "options": [
            "Sim, significativamente.",
            "Sim, parcialmente.",
            "Pouco.",
            "Não consigo avaliar."
        ]
    },
    {
        "key": "q22",
        "num": 22,
        "bloco": 5,
        "blocoTitle": "Bloco 5 – Autoavaliação Docente",
        "title": "22. Olhando para sua trajetória neste ano, o que você considera que realizou bem? O que faria diferente se pudesse recomeçar?",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q23",
        "num": 23,
        "bloco": 5,
        "blocoTitle": "Bloco 5 – Autoavaliação Docente",
        "title": "23. Em qual aspecto da sua prática pedagógica você gostaria de investir mais para o próximo ano?",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q24",
        "num": 24,
        "bloco": 6,
        "blocoTitle": "Bloco 6 – Perspectivas e Propostas para 2027",
        "title": "24. Que mudanças você considera necessárias para tornar as aulas mais significativas, atrativas e eficientes?",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q25",
        "num": 25,
        "bloco": 6,
        "blocoTitle": "Bloco 6 – Perspectivas e Propostas para 2027",
        "title": "25. Deixe uma sugestão ou contribuição que possa colaborar com a organização e o fortalecimento do trabalho de Educação Digital e Midiática em nossa rede de ensino.",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q26",
        "num": 26,
        "bloco": 6,
        "blocoTitle": "Bloco 6 – Perspectivas e Propostas para 2027",
        "title": "26. Em poucas palavras, como você definiria sua experiência como professor(a) de Educação Digital e Midiática em 2026?",
        "type": "text",
        "required": true,
        "options": []
    },
    {
        "key": "q27",
        "num": 27,
        "bloco": 6,
        "blocoTitle": "Bloco 6 – Perspectivas e Propostas para 2027",
        "title": "27. Você pretende continuar ministrando as aulas de Educação Digital e Midiática (EDM) no próximo ano?",
        "type": "radio",
        "required": true,
        "options": [
            "Sim, com certeza.",
            "Provavelmente sim, dependendo da atribuição/horários",
            "Não pretendo pegar essas aulas no próximo ano.",
            "Ainda estou em dúvida."
        ]
    },
    {
        "key": "q28",
        "num": 28,
        "bloco": 6,
        "blocoTitle": "Bloco 6 – Perspectivas e Propostas para 2027",
        "title": "28. Caso tenha marcado \"Não\" ou \"Em dúvida\" na pergunta anterior, poderia nos contar o principal motivo?",
        "type": "conditional_text",
        "required": false,
        "options": []
    }
];
