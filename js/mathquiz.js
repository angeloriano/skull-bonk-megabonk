// Procedural math question generator for Brazilian grades: 6th EF to 3rd EM.
export const MATH_GRADES = [
  { id: 'off', color: '#8F8AD6' },
  { id: 'ef6', color: '#6CE07A' },
  { id: 'ef7', color: '#5FE0FF' },
  { id: 'ef8', color: '#FFC85C' },
  { id: 'ef9', color: '#FF8A3D' },
  { id: 'em1', color: '#FF5A6E' },
  { id: 'em2', color: '#C460FF' },
  { id: 'em3', color: '#FFD84D' },
];

export const MATH_GRADE_BY_ID = Object.fromEntries(MATH_GRADES.map(g => [g.id, g]));

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const signed = n => (n >= 0 ? `+ ${n}` : `- ${Math.abs(n)}`);

function packOptions(correct, candidates, format = v => String(v)) {
  const seen = new Set([format(correct)]);
  const distractors = [];
  for (const c of candidates) {
    const s = format(c);
    if (!seen.has(s)) {
      seen.add(s);
      distractors.push(s);
      if (distractors.length === 3) break;
    }
  }
  let delta = 1;
  while (distractors.length < 3) {
    const fallback = typeof correct === 'number' ? correct + (delta % 2 ? delta : -delta) : `${correct}`;
    const s = format(fallback);
    if (!seen.has(s)) { seen.add(s); distractors.push(s); }
    delta++;
  }
  const options = [format(correct), ...distractors];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { options, answerIdx: options.indexOf(format(correct)) };
}

function makeQ(topic, prompt, correct, wrongList, hint, format = v => String(v)) {
  const { options, answerIdx } = packOptions(correct, wrongList, format);
  return { topic, prompt, options, answerIdx, hint };
}

const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);

const GENERATORS = {
  ef6: [
    () => {
      const a = ri(3, 12), b = ri(2, 9), c = ri(2, 8);
      const ans = a + b * c;
      return makeQ('Expressões', `${a} + ${b} × ${c} = ?`, ans, [(a + b) * c, a * b + c, ans + b],
        'Multiplique antes de somar!');
    },
    () => {
      const pct = pick([10, 20, 25, 50]);
      const base = pct === 25 ? ri(2, 12) * 4 : ri(2, 15) * 10;
      const ans = (base * pct) / 100;
      return makeQ('Porcentagem', `Quanto é ${pct}% de ${base}?`, ans, [base / 10, ans * 2, base - ans, ans + 5],
        `${pct}% equivale a dividir por ${100 / pct}.`);
    },
    () => {
      const [a, b] = pick([[4, 6], [6, 8], [6, 9], [4, 10], [8, 12], [9, 12], [5, 6], [3, 8]]);
      const ans = lcm(a, b);
      return makeQ('Múltiplos (MMC)', `Qual é o MMC(${a}, ${b})?`, ans, [a * b, gcd(a, b), ans * 2, a + b],
        'Ache o menor múltiplo comum diferente de zero.');
    },
    () => {
      const den = pick([2, 3, 4, 5]);
      const num = den === 2 ? 1 : ri(1, den - 1);
      const total = ri(2, 12) * den;
      const ans = (total / den) * num;
      return makeQ('Frações', `Quanto vale ${num}/${den} de ${total}?`, ans, [total / den, total - ans, ans + den, total * num],
        `Divida ${total} por ${den} e multiplique por ${num}.`);
    },
  ],

  ef7: [
    () => {
      const a = ri(2, 9), b = -ri(2, 8), c = ri(-10, 12);
      const ans = a * b + c;
      return makeQ('Inteiros', `${a} × (${b}) ${signed(c)} = ?`, ans, [-a * b + c, a * b - c, ans + 4, ans - 4],
        'Na multiplicação, sinais diferentes dão negativo.');
    },
    () => {
      const x = ri(-4, 12), a = ri(2, 6), b = ri(-10, 12);
      const c = a * x + b;
      return makeQ('Equação 1º Grau', `Resolva: ${a}x ${signed(b)} = ${c}`, x, [x + 2, -x, x - 2, Math.round((c + b) / a)],
        `Isole x passando ${signed(b)} com sinal trocado e dividindo por ${a}.`);
    },
    () => {
      const n1 = ri(2, 5), unit = ri(3, 9), n2 = ri(n1 + 2, n1 + 6);
      const p1 = n1 * unit, ans = n2 * unit;
      return makeQ('Proporção', `${n1} itens custam R$ ${p1}. Quanto custam ${n2}?`, ans, [p1 + n2, (n2 - n1) * unit, ans + unit, ans - unit],
        `Cada item custa R$ ${p1} ÷ ${n1} = R$ ${unit}.`, v => `R$ ${v}`);
    },
    () => {
      const sup = Math.random() < 0.5;
      const ang = ri(25, sup ? 145 : 75);
      const ans = (sup ? 180 : 90) - ang;
      return makeQ('Ângulos', `Qual o ${sup ? 'suplemento' : 'complemento'} de ${ang}°?`, ans,
        [(sup ? 90 : 180) - ang, ans + 10, ans - 10, 360 - ang],
        `Ângulos ${sup ? 'suplementares somam 180°' : 'complementares somam 90°'}.`, v => `${v}°`);
    },
  ],

  ef8: [
    () => {
      const b = ri(2, 6), sq = pick([4, 9, 16, 25, 36, 49, 64, 81, 100]);
      const r = Math.sqrt(sq), ans = b * b + r;
      return makeQ('Potências e Raízes', `${b}² + √${sq} = ?`, ans, [b * 2 + r, b * b + sq, ans + 2, ans - 2],
        `${b}² = ${b * b} e √${sq} = ${r}.`);
    },
    () => {
      const disc = Math.random() < 0.5;
      const pct = pick([10, 15, 20, 25, 30]);
      const base = ri(2, 10) * 20;
      const diff = (base * pct) / 100;
      const ans = disc ? base - diff : base + diff;
      return makeQ('Porcentagem', `Valor ${base} com ${pct}% de ${disc ? 'desconto' : 'acréscimo'}:`, ans,
        [disc ? base + diff : base - diff, diff, base - pct, base + pct],
        `${pct}% de ${base} = ${diff}.`);
    },
    () => {
      const a = ri(2, 5), x = ri(-3, 5), b = ri(-8, 9);
      const ans = a * x * x + b;
      return makeQ('Álgebra', `Se P(x) = ${a}x² ${signed(b)}, quanto vale P(${x})?`, ans,
        [a * x + b, (a * x) ** 2 + b, -a * x * x + b, ans + a],
        `Substitua x por (${x}) e calcule primeiro (${x})² = ${x * x}.`);
    },
    () => {
      const base = ri(4, 14), h = ri(3, 10);
      const ans = (base * h) / 2;
      return makeQ('Geometria', `Área do triângulo de base ${base} e altura ${h}:`, ans,
        [base * h, base + h, ans * 2 + 2, ans + 4],
        'Área do triângulo = (base × altura) ÷ 2.');
    },
  ],

  ef9: [
    () => {
      const [a, b, c] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]]);
      const findHyp = Math.random() < 0.5;
      if (findHyp) {
        return makeQ('Pitágoras', `Triângulo retângulo com catetos ${a} e ${b}. Hipotenusa = ?`, c,
          [a + b, c + 2, c - 1, Math.max(a, b) + 1], `Use c² = ${a}² + ${b}².`);
      }
      return makeQ('Pitágoras', `Hipotenusa ${c} e um cateto ${a}. Outro cateto = ?`, b,
        [c - a, b + 2, b - 1, c + a], `Use ${c}² = ${a}² + b².`);
    },
    () => {
      const r1 = ri(1, 7), r2 = ri(r1 + 1, 9);
      const S = r1 + r2, P = r1 * r2;
      const askSum = Math.random() < 0.5;
      if (askSum) {
        return makeQ('Equação 2º Grau', `Soma das raízes de x² - ${S}x + ${P} = 0:`, S,
          [-S, P, S - 1, S + 2], 'Soma = -b/a.');
      }
      return makeQ('Equação 2º Grau', `Raízes de x² - ${S}x + ${P} = 0:`, `${r1} e ${r2}`,
        [`${-r1} e ${-r2}`, `${r1} e ${S}`, `${r2} e ${P}`, `${r1 + 1} e ${r2}`],
        `Procure dois números que somam ${S} e multiplicam ${P}.`, v => String(v));
    },
    () => {
      const a = ri(2, 6), r = ri(-4, 8), b = -a * r;
      return makeQ('Função Afim', `Qual a raiz (zero) da função f(x) = ${a}x ${signed(b)}?`, r,
        [-r, b, a, r + 1], `Igualar ${a}x ${signed(b)} = 0.`);
    },
    () => {
      const [prompt, num, den, hint] = pick([
        ['Ao lançar um dado comum (1 a 6), chance de sair número PAR:', '1/2', '6', 'Há 3 pares (2, 4, 6) em 6 lados: 3/6 = 1/2.'],
        ['Ao lançar um dado comum, chance de sair número MAIOR que 4:', '1/3', '6', 'Apenas 5 e 6 são maiores que 4: 2/6 = 1/3.'],
        ['Em uma urna com 3 bolas azuis e 7 vermelhas, chance de tirar AZUL:', '3/10', '10', '3 favoráveis de 10 no total.'],
      ]);
      return makeQ('Probabilidade', prompt, num, ['1/6', '2/3', '1/4', '3/5', '5/6'], hint, v => String(v));
    },
  ],

  em1: [
    () => {
      const a = pick([1, -1, 2]), xv = ri(-3, 5), k = ri(-6, 8);
      const b = -2 * a * xv;
      const bStr = b === 0 ? '' : ` ${signed(b)}x`;
      return makeQ('Função Quadrática', `Qual o x do vértice de f(x) = ${a === 1 ? '' : a === -1 ? '-' : a}x²${bStr} ${signed(k)}?`, xv,
        [-xv, b, k, xv + 2], 'Use xv = -b / (2a).');
    },
    () => {
      const a1 = ri(2, 10), r = ri(2, 7), n = ri(5, 10);
      const ans = a1 + (n - 1) * r;
      return makeQ('Progressão Aritmética', `Na PA (${a1}, ${a1 + r}, ${a1 + 2 * r}, ...), qual é o ${n}º termo?`, ans,
        [a1 + n * r, ans - r, ans + r, a1 * n], `aₙ = a₁ + (n - 1)·r com r = ${r}.`);
    },
    () => {
      const [prompt, ans, wrongs, hint] = pick([
        ['Valor exato de sen(30°) + cos(60°):', '1', ['1/2', '√3', '√2/2', '2'], 'sen(30°) = 1/2 e cos(60°) = 1/2.'],
        ['Valor de tg(45°) + 2·sen(30°):', '2', ['1', '3', '√3', '1/2'], 'tg(45°) = 1 e sen(30°) = 1/2.'],
        ['Num triângulo retângulo, hipotenusa = 12 e ângulo = 30°. Cateto oposto =', '6', ['4', '6√3', '12', '8'], 'sen(30°) = cateto oposto ÷ hipotenusa = 1/2.'],
      ]);
      return makeQ('Trigonometria', prompt, ans, wrongs, hint, v => String(v));
    },
    () => {
      const a = ri(12, 24), b = ri(10, 20), inter = ri(3, 8);
      const ans = a + b - inter;
      return makeQ('Conjuntos', `n(A) = ${a}, n(B) = ${b} e n(A ∩ B) = ${inter}. Qual n(A ∪ B)?`, ans,
        [a + b, a + b + inter, ans - inter, Math.abs(a - b)], 'n(A ∪ B) = n(A) + n(B) - n(A ∩ B).');
    },
  ],

  em2: [
    () => {
      const a1 = ri(1, 5), q = pick([2, 3]), n = q === 2 ? ri(4, 6) : 4;
      const ans = a1 * Math.pow(q, n - 1);
      return makeQ('Progressão Geométrica', `Na PG (${a1}, ${a1 * q}, ${a1 * q * q}, ...), qual é o ${n}º termo?`, ans,
        [a1 * Math.pow(q, n), ans / q, a1 + (n - 1) * q, ans + q], `Razão q = ${q}: aₙ = a₁ · q^(n-1).`);
    },
    () => {
      const [b, exp] = pick([[2, 3], [2, 4], [2, 5], [2, 6], [3, 3], [3, 4], [5, 3], [10, 3], [4, 3]]);
      const val = Math.pow(b, exp);
      return makeQ('Logaritmos', `Calcule log_${b}(${val}):`, exp, [exp + 1, exp - 1, b, val / b],
        `${b}^x = ${val} → x = ${exp}.`);
    },
    () => {
      const a = ri(1, 6), b = ri(1, 5), c = ri(1, 5), d = ri(2, 7);
      const ans = a * d - b * c;
      return makeQ('Matrizes 2×2', `Determinante de [[${a}, ${b}], [${c}, ${d}]]:`, ans,
        [a * d + b * c, a * c - b * d, b * c - a * d, ans + 2], 'det = (diagonal principal) - (secundária).');
    },
    () => {
      const n = ri(4, 5);
      const fact = k => (k <= 1 ? 1 : k * fact(k - 1));
      const ans = fact(n);
      return makeQ('Combinatória', `Quantos anagramas tem uma palavra de ${n} letras distintas?`, ans,
        [n * n, fact(n - 1), ans + n, n * 2], `Permutação simples: ${n}!`);
    },
  ],

  em3: [
    () => {
      const [dx, dy, dist] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13]]);
      const x1 = ri(-2, 4), y1 = ri(-2, 4);
      const x2 = x1 + dx, y2 = y1 + dy;
      return makeQ('Geometria Analítica', `Distância entre A(${x1}, ${y1}) e B(${x2}, ${y2}):`, dist,
        [dx + dy, dist + 2, dist - 1, dx * dy], `d = √((Δx)² + (Δy)²) = √(${dx}² + ${dy}²).`);
    },
    () => {
      const m = ri(5, 14), d1 = ri(1, 3), d2 = ri(2, 4);
      const nums = [m - d2, m - d1, m, m + d1, m + d2];
      const askMed = Math.random() < 0.5;
      const shown = [nums[3], nums[0], nums[4], nums[1], nums[2]];
      return makeQ('Estatística', `${askMed ? 'Mediana' : 'Média'} de [${shown.join(', ')}]:`, m,
        [m + 1, m - 1, shown[2], m + 2], askMed ? 'Ordene os 5 números e pegue o do meio!' : 'Some os 5 valores e divida por 5.');
    },
    () => {
      const x1 = ri(-4, 6), y1 = ri(-4, 6), mx = ri(-2, 5), my = ri(-2, 5);
      const x2 = 2 * mx - x1, y2 = 2 * my - y1;
      return makeQ('Ponto Médio', `Ponto médio entre (${x1}, ${y1}) e (${x2}, ${y2}):`, `(${mx}, ${my})`,
        [`(${x1 + x2}, ${y1 + y2})`, `(${mx + 1}, ${my})`, `(${mx}, ${my - 1})`, `(${x2 - x1}, ${y2 - y1})`],
        'M = ((x₁+x₂)/2, (y₁+y₂)/2).', v => String(v));
    },
    () => {
      const a = ri(1, 2), b = ri(-3, 4), c = ri(-4, 5), x = ri(-2, 3);
      const ans = a * x ** 3 + b * x + c;
      return makeQ('Polinômios', `Se P(x) = ${a === 1 ? '' : a}x³ ${signed(b)}x ${signed(c)}, ache P(${x}):`, ans,
        [a * x + b * x + c, -ans, ans + 3, ans - 2], `Substitua x = ${x} em cada termo.`);
    },
  ],
};

export function generateQuestion(gradeId) {
  const pool = GENERATORS[gradeId] || GENERATORS.ef6;
  return pick(pool)();
}
