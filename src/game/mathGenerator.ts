import { EducationLevelId, QuestionFormat, QuizQuestion } from './types';

let generatedSeqCounter = 1;

export function normalizePromptKey(prompt: string): string {
  return prompt
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

interface Rng {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(arr: readonly T[]) => T;
  shuffle: <T>(arr: T[]) => T[];
}

function createEntropyRng(seedHint: number): Rng {
  const counter = generatedSeqCounter++;
  const nowMix = Date.now() ^ (counter * 2654435761);
  const hintMix = Math.floor(seedHint * 4294967296);
  const randMix = Math.floor(Math.random() * 4294967296);
  let state = (nowMix ^ hintMix ^ randMix ^ (counter * 1597334677)) >>> 0;
  if (state === 0) state = 0x9e3779b9;

  const next = (): number => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => {
    if (max <= min) return min;
    return min + Math.floor(next() * (max - min + 1));
  };

  const pick = <T>(arr: readonly T[]): T => arr[int(0, arr.length - 1)];

  const shuffle = <T>(arr: T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(0, i);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  return { next, int, pick, shuffle };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

function formatViNumber(n: number, maxDecimals = 2): string {
  const rounded = Math.round(n * Math.pow(10, maxDecimals)) / Math.pow(10, maxDecimals);
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  const raw = String(safe).replace('.', ',');
  return raw.startsWith('-') ? `−${raw.slice(1)}` : raw;
}

function formatAsciiNumber(n: number, maxDecimals = 2): string {
  const rounded = Math.round(n * Math.pow(10, maxDecimals)) / Math.pow(10, maxDecimals);
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  return String(safe);
}

function formatSignedTerm(coef: number, variable = '', isFirst = false): string {
  if (coef === 0) return '';
  const abs = Math.abs(coef);
  const mag = variable && abs === 1 ? variable : `${abs}${variable}`;
  if (isFirst) return coef < 0 ? `−${mag}` : mag;
  return coef < 0 ? ` − ${mag}` : ` + ${mag}`;
}

function formatFraction(num: number, den: number): { vi: string; ascii: string; num: number; den: number } {
  const sign = (num < 0 ? -1 : 1) * (den < 0 ? -1 : 1);
  const an = Math.abs(num);
  const ad = Math.abs(den);
  const g = gcd(an, ad);
  const rn = sign * (an / g);
  const rd = ad / g;
  if (rd === 1) {
    return { vi: formatViNumber(rn, 0), ascii: String(rn), num: rn, den: 1 };
  }
  const vi = rn < 0 ? `−${Math.abs(rn)}/${rd}` : `${rn}/${rd}`;
  return { vi, ascii: `${rn}/${rd}`, num: rn, den: rd };
}

interface MathSpec {
  category: string;
  prompt: string;
  answerNum?: number;
  answerText: string;
  acceptedAnswers: string[];
  distractors?: string[];
  unit?: string;
  prefix?: string;
  hint: string;
  allowNegativeDistractors?: boolean;
  decimals?: number;
}

function buildNumericDistractors(
  correct: number,
  rng: Rng,
  allowNegative: boolean,
  decimals: number,
  unit = '',
  prefix = ''
): string[] {
  const formatVal = (v: number): string =>
    `${prefix}${formatViNumber(v, decimals)}${unit ? ` ${unit}` : ''}`.trim();

  const correctStr = formatVal(correct);
  const set = new Set<string>([correctStr]);
  const out: string[] = [];

  const step = decimals === 0 ? 1 : decimals === 1 ? 0.5 : 0.25;
  const scale = Math.max(1, Math.round(Math.abs(correct) * 0.15));
  const candidateOffsets = rng.shuffle([
    step,
    -step,
    step * 2,
    -step * 2,
    step * 3,
    -step * 3,
    scale,
    -scale,
    10,
    -10,
    5,
    -5,
    4,
    -4,
    7,
    -7,
  ]);

  for (const off of candidateOffsets) {
    if (out.length >= 3) break;
    const cand = Math.round((correct + off) * Math.pow(10, decimals)) / Math.pow(10, decimals);
    if (!allowNegative && cand < 0) continue;
    const str = formatVal(cand);
    if (!set.has(str)) {
      set.add(str);
      out.push(str);
    }
  }

  let bump = 1;
  while (out.length < 3) {
    const cand = correct + bump * (decimals === 0 ? 1 : step);
    const str = formatVal(cand);
    if (!set.has(str)) {
      set.add(str);
      out.push(str);
    }
    bump += 1;
  }

  return out.slice(0, 3);
}

function specToQuestion(
  levelId: EducationLevelId,
  format: QuestionFormat,
  spec: MathSpec,
  rng: Rng
): QuizQuestion {
  const id = `gen-${levelId}-${format === 'written' ? 'tl' : 'tn'}-${Date.now().toString(36)}-${generatedSeqCounter++}`;
  const displayAnswer = `${spec.prefix ?? ''}${spec.answerText}${spec.unit ? ` ${spec.unit}` : ''}`.trim();

  if (format === 'written') {
    return {
      id,
      levelId,
      format: 'written',
      category: spec.category,
      prompt: spec.prompt,
      acceptedAnswers: spec.acceptedAnswers,
      displayAnswer,
      hint: spec.hint,
    };
  }

  const uniqueDistractors: string[] = [];
  const seen = new Set<string>([displayAnswer]);
  if (spec.distractors) {
    for (const d of spec.distractors) {
      const formatted = d.trim();
      if (formatted && !seen.has(formatted)) {
        seen.add(formatted);
        uniqueDistractors.push(formatted);
      }
      if (uniqueDistractors.length >= 3) break;
    }
  }

  if (uniqueDistractors.length < 3) {
    const fallbackNum = spec.answerNum ?? 10;
    const extras = buildNumericDistractors(
      fallbackNum,
      rng,
      Boolean(spec.allowNegativeDistractors),
      spec.decimals ?? 0,
      spec.unit ?? '',
      spec.prefix ?? ''
    );
    for (const e of extras) {
      if (!seen.has(e)) {
        seen.add(e);
        uniqueDistractors.push(e);
      }
      if (uniqueDistractors.length >= 3) break;
    }
  }

  const allChoices = rng.shuffle([displayAnswer, ...uniqueDistractors.slice(0, 3)]) as [
    string,
    string,
    string,
    string,
  ];
  const correctIndex = allChoices.indexOf(displayAnswer) as 0 | 1 | 2 | 3;

  return {
    id,
    levelId,
    format: 'multiple-choice',
    category: spec.category,
    prompt: spec.prompt,
    choices: allChoices,
    correctIndex,
  };
}

// ============================================================================
// PROCEDURAL GENERATORS PER GRADE LEVEL (LỚP 1 -> ĐẠI HỌC)
// ============================================================================

const NAMES = ['Lan', 'Minh', 'An', 'Hà', 'Nam', 'Linh', 'Khánh', 'Vy', 'Bảo', 'Trang', 'Huy', 'My'];
const ITEMS_COUNT = [
  { noun: 'quả táo', unit: 'quả' },
  { noun: 'viên bi', unit: 'viên bi' },
  { noun: 'chiếc bút chì', unit: 'chiếc' },
  { noun: 'bông hoa', unit: 'bông' },
  { noun: 'quả cam', unit: 'quả' },
  { noun: 'quyển vở', unit: 'quyển' },
];

function genLop1(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Addition without carrying (or within 20)
    const within20 = rng.int(0, 1) === 0;
    const a = within20 ? rng.int(3, 14) : rng.int(11, 64);
    const maxB = within20 ? 20 - a : Math.min(99 - a, (9 - (a % 10)) + 10 * rng.int(1, Math.max(1, 8 - Math.floor(a / 10))));
    const b = within20 ? rng.int(2, Math.max(2, maxB)) : rng.int(1, 9 - (a % 10) || 1) + 10 * rng.int(1, Math.max(1, 8 - Math.floor(a / 10)));
    const ans = a + b;
    return {
      category: 'Toán · Số học',
      prompt: `Kết quả của phép cộng ${a} + ${b} là bao nhiêu?`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: 'Cộng hàng đơn vị rồi cộng hàng chục.',
    };
  }
  if (kind === 1) {
    // Subtraction within 99 without borrowing
    const tensA = rng.int(2, 9);
    const onesA = rng.int(2, 9);
    const tensB = rng.int(0, tensA - 1);
    const onesB = rng.int(1, onesA);
    const a = tensA * 10 + onesA;
    const b = tensB * 10 + onesB;
    const ans = a - b;
    return {
      category: 'Toán · Số học',
      prompt: `Kết quả của phép trừ ${a} − ${b} bằng bao nhiêu?`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: 'Trừ hàng đơn vị trước, sau đó trừ hàng chục.',
    };
  }
  if (kind === 2) {
    // Missing addend
    const a = rng.int(4, 35);
    const x = rng.int(3, 25);
    const sum = a + x;
    return {
      category: 'Toán · Số học',
      prompt: `Điền số thích hợp vào dấu ? biết: ${a} + ? = ${sum}`,
      answerNum: x,
      answerText: String(x),
      acceptedAnswers: [String(x)],
      hint: `Lấy ${sum} trừ đi ${a}.`,
    };
  }
  if (kind === 3) {
    // Word problem
    const name = rng.pick(NAMES);
    const item = rng.pick(ITEMS_COUNT);
    const addMode = rng.int(0, 1) === 0;
    if (addMode) {
      const a = rng.int(6, 24);
      const b = rng.int(4, 15);
      const ans = a + b;
      return {
        category: 'Toán · Có lời văn',
        prompt: `${name} có ${a} ${item.noun}, được tặng thêm ${b} ${item.noun}. Hỏi ${name} có tất cả bao nhiêu ${item.noun}?`,
        answerNum: ans,
        answerText: String(ans),
        acceptedAnswers: [String(ans)],
        hint: `Thực hiện phép cộng ${a} + ${b}.`,
      };
    }
    const a = rng.int(16, 48);
    const b = rng.int(4, Math.min(15, a - 3));
    const ans = a - b;
    return {
      category: 'Toán · Có lời văn',
      prompt: `${name} có ${a} ${item.noun}, đem cho bạn ${b} ${item.noun}. Hỏi ${name} còn lại bao nhiêu ${item.noun}?`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: `Thực hiện phép trừ ${a} − ${b}.`,
    };
  }
  if (kind === 4) {
    // Predecessor / Successor
    const n = rng.int(12, 98);
    const nextMode = rng.int(0, 1) === 0;
    const ans = nextMode ? n + 1 : n - 1;
    return {
      category: 'Toán · Số học',
      prompt: nextMode
        ? `Số liền sau của số ${n} là số nào?`
        : `Số liền trước của số ${n} là số nào?`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: nextMode ? `Lấy ${n} cộng thêm 1.` : `Lấy ${n} trừ đi 1.`,
    };
  }
  // Tens + ones
  const tens = rng.int(2, 9);
  const ones = rng.int(1, 9);
  const ans = tens * 10 + ones;
  return {
    category: 'Toán · Số học',
    prompt: `Số gồm ${tens} chục và ${ones} đơn vị là số nào?`,
    answerNum: ans,
    answerText: String(ans),
    acceptedAnswers: [String(ans)],
    distractors: [String(ones * 10 + tens), String(tens * 10), String(ans + 10)],
    hint: 'Chữ số hàng chục đứng trước, chữ số hàng đơn vị đứng sau.',
  };
}

function genLop2(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // 2-digit addition with carrying
    const a = rng.int(17, 68);
    const b = rng.int(15, 99 - a);
    const ans = a + b;
    return {
      category: 'Toán · Số học',
      prompt: `Tính tổng: ${a} + ${b} = ?`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: 'Cộng hàng đơn vị rồi nhớ sang hàng chục nếu cần.',
    };
  }
  if (kind === 1) {
    // 2-digit subtraction with borrowing
    const a = rng.int(42, 95);
    const b = rng.int(14, a - 12);
    const ans = a - b;
    return {
      category: 'Toán · Số học',
      prompt: `Tính hiệu: ${a} − ${b} = ?`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: 'Đặt tính thẳng cột hàng đơn vị và hàng chục.',
    };
  }
  if (kind === 2) {
    // Multiplication table 2..5 with addition
    const a = rng.int(2, 5);
    const b = rng.int(4, 10);
    const c = rng.int(5, 28);
    const ans = a * b + c;
    return {
      category: 'Toán · Nhân chia',
      prompt: `Tính giá trị biểu thức: ${a} × ${b} + ${c} = ?`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: 'Thực hiện phép nhân trước, rồi mới cộng.',
    };
  }
  if (kind === 3) {
    // Exact division (tables 2..5)
    const d = rng.int(2, 5);
    const q = rng.int(3, 10);
    const dividend = d * q;
    return {
      category: 'Toán · Nhân chia',
      prompt: `Thương của phép chia ${dividend} : ${d} bằng bao nhiêu?`,
      answerNum: q,
      answerText: String(q),
      acceptedAnswers: [String(q)],
      hint: `Nhẩm bảng nhân ${d}.`,
    };
  }
  if (kind === 4) {
    // Find x
    const subMode = rng.int(0, 1) === 0;
    const a = rng.int(14, 48);
    const b = rng.int(22, 65);
    if (subMode) {
      const ans = a + b;
      return {
        category: 'Toán · Tìm x',
        prompt: `Tìm x biết: x − ${a} = ${b}`,
        answerNum: ans,
        answerText: String(ans),
        acceptedAnswers: [String(ans)],
        prefix: 'x = ',
        hint: `Muốn tìm số bị trừ, lấy ${b} + ${a}.`,
      };
    }
    const sum = a + b;
    return {
      category: 'Toán · Tìm x',
      prompt: `Tìm x biết: x + ${a} = ${sum}`,
      answerNum: b,
      answerText: String(b),
      acceptedAnswers: [String(b)],
      prefix: 'x = ',
      hint: `Muốn tìm số hạng chưa biết, lấy ${sum} − ${a}.`,
    };
  }
  // Triangle or quadrilateral perimeter
  const s1 = rng.int(5, 14);
  const s2 = rng.int(6, 15);
  const s3 = rng.int(7, 16);
  const ans = s1 + s2 + s3;
  return {
    category: 'Toán · Hình học',
    prompt: `Tính chu vi hình tam giác có độ dài 3 cạnh là ${s1} cm, ${s2} cm và ${s3} cm.`,
    answerNum: ans,
    answerText: String(ans),
    acceptedAnswers: [String(ans)],
    unit: 'cm',
    hint: 'Chu vi hình tam giác bằng tổng độ dài 3 cạnh.',
  };
}

function genLop3(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // 2-digit × 1-digit
    const a = rng.int(12, 48);
    const b = rng.int(3, 9);
    const ans = a * b;
    return {
      category: 'Toán · Nhân chia',
      prompt: `Tính tích của phép nhân: ${a} × ${b} = ?`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: `Nhân lần lượt hàng đơn vị và hàng chục của ${a} với ${b}.`,
    };
  }
  if (kind === 1) {
    // Order of operations
    const b = rng.int(6, 9);
    const c = rng.int(4, 9);
    const prod = b * c;
    const subMode = rng.int(0, 1) === 0;
    const a = subMode ? prod + rng.int(15, 75) : rng.int(18, 85);
    const ans = subMode ? a - prod : a + prod;
    return {
      category: 'Toán · Biểu thức',
      prompt: subMode
        ? `Tính giá trị của biểu thức: ${a} − ${b} × ${c}`
        : `Tính giá trị của biểu thức: ${a} + ${b} × ${c}`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: `Tính ${b} × ${c} trước, sau đó mới ${subMode ? 'trừ' : 'cộng'}.`,
    };
  }
  if (kind === 2) {
    // Rectangle area or perimeter
    const w = rng.int(4, 12);
    const l = w + rng.int(3, 14);
    const areaMode = rng.int(0, 1) === 0;
    const ans = areaMode ? l * w : (l + w) * 2;
    return {
      category: 'Toán · Hình học',
      prompt: areaMode
        ? `Tính diện tích hình chữ nhật có chiều dài ${l} cm và chiều rộng ${w} cm.`
        : `Tính chu vi hình chữ nhật có chiều dài ${l} cm và chiều rộng ${w} cm.`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      unit: areaMode ? 'cm²' : 'cm',
      hint: areaMode ? 'Diện tích = dài × rộng.' : 'Chu vi = (dài + rộng) × 2.',
    };
  }
  if (kind === 3) {
    // Find x with multiplication or division
    const a = rng.int(4, 9);
    const x = rng.int(7, 18);
    const divMode = rng.int(0, 1) === 0;
    if (divMode) {
      const res = a * x;
      return {
        category: 'Toán · Tìm x',
        prompt: `Tìm x biết: x : ${a} = ${x}`,
        answerNum: res,
        answerText: String(res),
        acceptedAnswers: [String(res)],
        prefix: 'x = ',
        hint: `Muốn tìm số bị chia, lấy ${x} × ${a}.`,
      };
    }
    const prod = a * x;
    return {
      category: 'Toán · Tìm x',
      prompt: `Tìm x biết: ${a} × x = ${prod}`,
      answerNum: x,
      answerText: String(x),
      acceptedAnswers: [String(x)],
      prefix: 'x = ',
      hint: `Muốn tìm thừa số chưa biết, lấy ${prod} : ${a}.`,
    };
  }
  if (kind === 4) {
    // Division remainder
    const d = rng.int(4, 9);
    const q = rng.int(5, 14);
    const rem = rng.int(1, d - 1);
    const dividend = d * q + rem;
    return {
      category: 'Toán · Nhân chia',
      prompt: `Tìm số dư trong phép chia ${dividend} : ${d}.`,
      answerNum: rem,
      answerText: String(rem),
      acceptedAnswers: [String(rem)],
      hint: `Số dư luôn nhỏ hơn số chia ${d}.`,
    };
  }
  // Unit conversion: km & m or hours & minutes
  const kmMode = rng.int(0, 1) === 0;
  if (kmMode) {
    const km = rng.int(2, 9);
    const m = rng.int(1, 95) * 10;
    const ans = km * 1000 + m;
    return {
      category: 'Toán · Đo lường',
      prompt: `Đổi ${km} km ${m} m ra đơn vị mét (m).`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      unit: 'm',
      hint: '1 km = 1000 m.',
    };
  }
  const h = rng.int(2, 6);
  const mins = rng.int(5, 55);
  const ans = h * 60 + mins;
  return {
    category: 'Toán · Đo lường',
    prompt: `Đổi ${h} giờ ${mins} phút ra đơn vị phút.`,
    answerNum: ans,
    answerText: String(ans),
    acceptedAnswers: [String(ans)],
    unit: 'phút',
    hint: '1 giờ = 60 phút.',
  };
}

function genLop4(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Average of 3 numbers (guaranteed integer)
    const avg = rng.int(14, 48);
    const d1 = rng.int(3, 12);
    const d2 = rng.int(2, 10);
    const n1 = avg - d1;
    const n2 = avg + d2;
    const n3 = avg + d1 - d2;
    return {
      category: 'Toán · Trung bình cộng',
      prompt: `Tìm trung bình cộng của ba số: ${n1}, ${n2} và ${n3}.`,
      answerNum: avg,
      answerText: String(avg),
      acceptedAnswers: [String(avg)],
      hint: 'Cộng cả 3 số rồi chia cho 3.',
    };
  }
  if (kind === 1) {
    // Sum & Difference problem
    const small = rng.int(12, 46);
    const diff = rng.int(6, 28);
    const big = small + diff;
    const sum = big + small;
    const askBig = rng.int(0, 1) === 0;
    const ans = askBig ? big : small;
    return {
      category: 'Toán · Tổng - Hiệu',
      prompt: `Tổng của hai số là ${sum}, hiệu của hai số là ${diff}. Tìm ${askBig ? 'số lớn' : 'số bé'}.`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: askBig ? 'Số lớn = (Tổng + Hiệu) : 2.' : 'Số bé = (Tổng − Hiệu) : 2.',
    };
  }
  if (kind === 2) {
    // Fraction of a number
    const den = rng.pick([3, 4, 5, 6, 7, 8, 9]);
    const num = rng.int(2, den - 1);
    const mult = rng.int(4, 18);
    const total = den * mult;
    const ans = num * mult;
    return {
      category: 'Toán · Phân số',
      prompt: `Tìm ${num}/${den} của ${total}.`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: `Lấy ${total} chia cho ${den}, sau đó nhân với ${num}.`,
    };
  }
  if (kind === 3) {
    // Fraction addition with reduced answer
    const d1 = rng.pick([2, 3, 4, 5, 6]);
    const mult = rng.pick([2, 3]);
    const d2 = d1 * mult;
    const n1 = rng.int(1, d1 - 1);
    const n2 = rng.int(1, d2 - 1);
    const sumNum = n1 * mult + n2;
    const frac = formatFraction(sumNum, d2);
    const dec = sumNum / d2;
    const accepted = [frac.ascii];
    if (Number.isInteger(dec * 100)) accepted.push(formatAsciiNumber(dec, 2));
    const alt1 = formatFraction(sumNum + 1, d2).vi;
    const alt2 = formatFraction(Math.max(1, sumNum - 1), d2).vi;
    const alt3 = formatFraction(n1 + n2, d1 + d2).vi;
    return {
      category: 'Toán · Phân số',
      prompt: `Tính kết quả tối giản của phép cộng: ${n1}/${d1} + ${n2}/${d2}`,
      answerNum: dec,
      answerText: frac.vi,
      acceptedAnswers: accepted,
      distractors: [alt1, alt2, alt3],
      hint: 'Quy đồng mẫu số rồi rút gọn phân số kết quả.',
    };
  }
  if (kind === 4) {
    // Parallelogram or Rhombus area
    const rhombus = rng.int(0, 1) === 0;
    if (rhombus) {
      const d1 = rng.int(4, 14) * 2;
      const d2 = rng.int(5, 19);
      const ans = (d1 * d2) / 2;
      return {
        category: 'Toán · Hình học',
        prompt: `Tính diện tích hình thoi có độ dài hai đường chéo là ${d1} cm và ${d2} cm.`,
        answerNum: ans,
        answerText: String(ans),
        acceptedAnswers: [String(ans)],
        unit: 'cm²',
        hint: 'Diện tích hình thoi = tích hai đường chéo chia 2.',
      };
    }
    const base = rng.int(9, 26);
    const h = rng.int(5, 16);
    const ans = base * h;
    return {
      category: 'Toán · Hình học',
      prompt: `Tính diện tích hình bình hành có độ dài đáy ${base} cm và chiều cao ${h} cm.`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      unit: 'cm²',
      hint: 'Diện tích hình bình hành = đáy × chiều cao.',
    };
  }
  // Mass conversion: tấn + kg
  const tons = rng.int(2, 12);
  const kg = rng.int(2, 95) * 10;
  const ans = tons * 1000 + kg;
  return {
    category: 'Toán · Đo lường',
    prompt: `Đổi ${tons} tấn ${kg} kg ra đơn vị ki-lô-gam (kg).`,
    answerNum: ans,
    answerText: String(ans),
    acceptedAnswers: [String(ans)],
    unit: 'kg',
    hint: '1 tấn = 1000 kg.',
  };
}

function genLop5(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Percentage p% of N (clean integer)
    const p = rng.pick([5, 10, 15, 20, 25, 30, 35, 40, 45, 60, 75, 80]);
    const step = p % 25 === 0 ? 4 : p % 20 === 0 ? 5 : p % 10 === 0 ? 10 : 20;
    const total = step * rng.int(6, 40);
    const ans = (total * p) / 100;
    return {
      category: 'Toán · Tỉ số phần trăm',
      prompt: `Tính ${p}% của ${total}.`,
      answerNum: ans,
      answerText: formatViNumber(ans, 2),
      acceptedAnswers: [formatAsciiNumber(ans, 2)],
      hint: `Lấy ${total} × ${p} : 100.`,
    };
  }
  if (kind === 1) {
    // Decimal addition / multiplication
    const mulMode = rng.int(0, 1) === 0;
    if (mulMode) {
      const aTenths = rng.int(12, 95);
      const b = rng.pick([0.2, 0.4, 0.5, 1.5, 2.5, 4, 5, 6, 8]);
      const a = aTenths / 10;
      const ans = Math.round(a * b * 100) / 100;
      return {
        category: 'Toán · Số thập phân',
        prompt: `Tính kết quả phép nhân: ${formatViNumber(a, 1)} × ${formatViNumber(b, 1)}`,
        answerNum: ans,
        answerText: formatViNumber(ans, 2),
        acceptedAnswers: [formatAsciiNumber(ans, 2)],
        decimals: Number.isInteger(ans) ? 0 : Number.isInteger(ans * 10) ? 1 : 2,
        hint: 'Nhân như số tự nhiên rồi đếm tổng chữ số phần thập phân.',
      };
    }
    const a = rng.int(125, 895) / 10;
    const b = rng.int(115, 685) / 10;
    const ans = Math.round((a + b) * 10) / 10;
    return {
      category: 'Toán · Số thập phân',
      prompt: `Tính tổng hai số thập phân: ${formatViNumber(a, 1)} + ${formatViNumber(b, 1)}`,
      answerNum: ans,
      answerText: formatViNumber(ans, 1),
      acceptedAnswers: [formatAsciiNumber(ans, 1)],
      decimals: Number.isInteger(ans) ? 0 : 1,
      hint: 'Đặt dấu phẩy thẳng cột nhau rồi cộng.',
    };
  }
  if (kind === 2) {
    // Triangle or Trapezoid area
    const trap = rng.int(0, 1) === 0;
    if (trap) {
      const a = rng.int(6, 18);
      const b = a + rng.int(2, 12);
      const h = (a + b) % 2 === 0 ? rng.int(5, 15) : rng.int(3, 8) * 2;
      const ans = ((a + b) * h) / 2;
      return {
        category: 'Toán · Hình học',
        prompt: `Tính diện tích hình thang có hai đáy lần lượt ${a} cm, ${b} cm và chiều cao ${h} cm.`,
        answerNum: ans,
        answerText: String(ans),
        acceptedAnswers: [String(ans)],
        unit: 'cm²',
        hint: 'S = (đáy lớn + đáy bé) × chiều cao : 2.',
      };
    }
    const base = rng.int(4, 16) * 2;
    const h = rng.int(5, 19);
    const ans = (base * h) / 2;
    return {
      category: 'Toán · Hình học',
      prompt: `Tính diện tích hình tam giác có đáy ${base} cm và chiều cao ${h} cm.`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      unit: 'cm²',
      hint: 'S = (đáy × chiều cao) : 2.',
    };
  }
  if (kind === 3) {
    // Uniform motion S = v * t
    const v = rng.int(6, 18) * 4;
    const t = rng.pick([1.5, 2, 2.5, 3, 3.5, 4]);
    const s = Math.round(v * t * 10) / 10;
    const askV = rng.int(0, 1) === 0;
    if (askV) {
      return {
        category: 'Toán · Chuyển động đều',
        prompt: `Một xe đi quãng đường ${formatViNumber(s, 1)} km hết ${formatViNumber(t, 1)} giờ. Vận tốc của xe là bao nhiêu km/giờ?`,
        answerNum: v,
        answerText: String(v),
        acceptedAnswers: [String(v)],
        unit: 'km/giờ',
        hint: 'Vận tốc v = S : t.',
      };
    }
    return {
      category: 'Toán · Chuyển động đều',
      prompt: `Một xe chạy với vận tốc ${v} km/giờ trong ${formatViNumber(t, 1)} giờ. Quãng đường đi được là bao nhiêu km?`,
      answerNum: s,
      answerText: formatViNumber(s, 1),
      acceptedAnswers: [formatAsciiNumber(s, 1)],
      unit: 'km',
      hint: 'Quãng đường S = v × t.',
    };
  }
  if (kind === 4) {
    // Rectangular box volume
    const l = rng.int(4, 12);
    const w = rng.int(3, 9);
    const h = rng.int(3, 8);
    const ans = l * w * h;
    return {
      category: 'Toán · Thể tích',
      prompt: `Tính thể tích hình hộp chữ nhật có chiều dài ${l} dm, chiều rộng ${w} dm và chiều cao ${h} dm.`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      unit: 'dm³',
      hint: 'V = dài × rộng × cao.',
    };
  }
  // Circle circumference with pi = 3.14
  const d = rng.int(3, 25);
  const ans = Math.round(d * 3.14 * 100) / 100;
  return {
    category: 'Toán · Hình tròn',
    prompt: `Tính chu vi hình tròn có đường kính d = ${d} cm (lấy π ≈ 3,14).`,
    answerNum: ans,
    answerText: formatViNumber(ans, 2),
    acceptedAnswers: [formatAsciiNumber(ans, 2)],
    unit: 'cm',
    decimals: 2,
    hint: 'Chu vi hình tròn C = d × 3,14.',
  };
}

function genLop6(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Signed integer arithmetic
    const a = rng.int(12, 48);
    const b = rng.int(10, 55);
    const c = rng.int(5, 35);
    const ans = -a + b + c;
    return {
      category: 'Toán · Số nguyên',
      prompt: `Tính giá trị biểu thức: (−${a}) + ${b} − (−${c})`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: 'Chú ý trừ đi số âm thành cộng với số dương.',
    };
  }
  if (kind === 1) {
    // GCD or LCM
    const g = rng.pick([3, 4, 5, 6, 7, 8, 9, 12, 15]);
    const coprimePairs: Array<[number, number]> = [
      [2, 3],
      [2, 5],
      [3, 4],
      [3, 5],
      [4, 5],
      [3, 7],
      [2, 7],
      [5, 6],
    ];
    const [p, q] = rng.pick(coprimePairs);
    const a = g * p;
    const b = g * q;
    const gcdMode = rng.int(0, 1) === 0;
    const ans = gcdMode ? gcd(a, b) : lcm(a, b);
    return {
      category: 'Toán · Ước & Bội',
      prompt: gcdMode
        ? `Tìm ước chung lớn nhất ƯCLN(${a}, ${b}).`
        : `Tìm bội chung nhỏ nhất BCNN(${a}, ${b}).`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: `Phân tích ${a} và ${b} ra thừa số nguyên tố.`,
    };
  }
  if (kind === 2) {
    // Powers expression
    const base1 = rng.int(2, 5);
    const exp1 = base1 === 2 ? rng.int(3, 6) : base1 === 3 ? rng.int(2, 4) : rng.int(2, 3);
    const base2 = rng.int(2, 6);
    const exp2 = 2;
    const subMode = rng.int(0, 1) === 0;
    const v1 = Math.pow(base1, exp1);
    const v2 = Math.pow(base2, exp2);
    const ans = subMode ? v1 - v2 : v1 + v2;
    const sup = (e: number) => ({ 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶' }[e] ?? `^${e}`);
    return {
      category: 'Toán · Lũy thừa',
      prompt: `Tính giá trị biểu thức: ${base1}${sup(exp1)} ${subMode ? '−' : '+'} ${base2}${sup(exp2)}`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: 'Tính từng lũy thừa trước rồi thực hiện phép cộng/trừ.',
    };
  }
  if (kind === 3) {
    // Linear equation over integers: ax + b = c
    const a = rng.int(2, 7);
    const x = rng.int(-12, 14) || 3;
    const b = rng.int(-20, 20) || 5;
    const c = a * x + b;
    return {
      category: 'Toán · Tìm x',
      prompt: `Tìm số nguyên x thỏa mãn: ${a}x${formatSignedTerm(b)} = ${formatViNumber(c, 0)}`,
      answerNum: x,
      answerText: formatViNumber(x, 0),
      acceptedAnswers: [String(x)],
      prefix: 'x = ',
      allowNegativeDistractors: true,
      hint: 'Chuyển hằng số sang vế phải rồi chia hai vế cho hệ số của x.',
    };
  }
  if (kind === 4) {
    // Signed integer product
    const a = rng.int(4, 16);
    const b = rng.int(3, 14);
    const bothNeg = rng.int(0, 1) === 0;
    const ans = bothNeg ? a * b : -(a * b);
    return {
      category: 'Toán · Số nguyên',
      prompt: bothNeg
        ? `Tính tích hai số nguyên âm: (−${a}) × (−${b})`
        : `Tính tích hai số nguyên khác dấu: (−${a}) × ${b}`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: 'Tích hai số cùng dấu mang dấu dương, khác dấu mang dấu âm.',
    };
  }
  // Supplementary angles
  const angle = rng.int(25, 155);
  const ans = 180 - angle;
  return {
    category: 'Toán · Hình học',
    prompt: `Cho hai góc kề bù, biết một góc có số đo bằng ${angle}°. Số đo góc còn lại bằng bao nhiêu độ?`,
    answerNum: ans,
    answerText: String(ans),
    acceptedAnswers: [String(ans)],
    unit: '°',
    hint: 'Tổng số đo hai góc kề bù bằng 180°.',
  };
}

function genLop7(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Proportion: x / a = b / c
    const k = rng.int(2, 9);
    const c = rng.int(2, 8);
    const b = rng.int(2, 11);
    const a = c * k;
    const x = b * k;
    return {
      category: 'Toán · Tỉ lệ thức',
      prompt: `Tìm x biết tỉ lệ thức: x / ${a} = ${b} / ${c}`,
      answerNum: x,
      answerText: String(x),
      acceptedAnswers: [String(x)],
      prefix: 'x = ',
      hint: `Nhân chéo: x = (${a} × ${b}) : ${c}.`,
    };
  }
  if (kind === 1) {
    // Triangle interior angles
    const iso = rng.int(0, 1) === 0;
    if (iso) {
      const top = rng.int(15, 75) * 2;
      const base = (180 - top) / 2;
      return {
        category: 'Toán · Hình học',
        prompt: `Một tam giác cân có góc ở đỉnh bằng ${top}°. Mỗi góc ở đáy có số đo bao nhiêu độ?`,
        answerNum: base,
        answerText: String(base),
        acceptedAnswers: [String(base)],
        unit: '°',
        hint: 'Góc ở đáy = (180° − góc ở đỉnh) : 2.',
      };
    }
    const a = rng.int(30, 85);
    const b = rng.int(25, 140 - a);
    const c = 180 - a - b;
    return {
      category: 'Toán · Hình học',
      prompt: `Cho ΔABC có góc A = ${a}°, góc B = ${b}°. Tính số đo góc C.`,
      answerNum: c,
      answerText: String(c),
      acceptedAnswers: [String(c)],
      unit: '°',
      hint: 'Tổng ba góc trong một tam giác bằng 180°.',
    };
  }
  if (kind === 2) {
    // Evaluate polynomial P(x) = ax² + bx + c
    const a = rng.int(1, 4);
    const b = rng.int(-6, 6) || 2;
    const c = rng.int(-9, 12) || 3;
    const x = rng.int(-3, 5) || 2;
    const ans = a * x * x + b * x + c;
    const poly = `${formatSignedTerm(a, 'x²', true)}${formatSignedTerm(b, 'x')}${formatSignedTerm(c)}`;
    return {
      category: 'Toán · Đa thức',
      prompt: `Tính giá trị của đa thức P(x) = ${poly} tại x = ${formatViNumber(x, 0)}.`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: `Thay x = ${formatViNumber(x, 0)} vào đa thức P(x).`,
    };
  }
  if (kind === 3) {
    // Direct proportion y = k * x
    const k = rng.int(-7, 8) || 3;
    const x1 = rng.int(2, 8);
    const y1 = k * x1;
    const x2 = rng.int(-9, 11) || -4;
    const y2 = k * x2;
    return {
      category: 'Toán · Tỉ lệ thuận',
      prompt: `Biết đại lượng y tỉ lệ thuận với x và khi x = ${x1} thì y = ${formatViNumber(y1, 0)}. Tính y khi x = ${formatViNumber(x2, 0)}.`,
      answerNum: y2,
      answerText: formatViNumber(y2, 0),
      acceptedAnswers: [String(y2)],
      allowNegativeDistractors: true,
      hint: 'Tìm hệ số tỉ lệ k = y / x trước.',
    };
  }
  if (kind === 4) {
    // Rational fraction multiplication with sign
    const n1 = rng.int(2, 9);
    const d1 = rng.int(3, 10);
    const n2 = rng.int(2, 10);
    const d2 = rng.int(3, 9);
    const frac = formatFraction(-n1 * n2, d1 * d2);
    const alt1 = formatFraction(n1 * n2, d1 * d2).vi;
    const alt2 = formatFraction(-n1 * n2 - 1, d1 * d2).vi;
    const alt3 = formatFraction(-n1 * d2, d1 * n2).vi;
    return {
      category: 'Toán · Số hữu tỉ',
      prompt: `Tính kết quả tối giản của phép nhân: (−${n1}/${d1}) × (${n2}/${d2})`,
      answerNum: frac.num / frac.den,
      answerText: frac.vi,
      acceptedAnswers: [frac.ascii],
      distractors: [alt1, alt2, alt3],
      allowNegativeDistractors: true,
      hint: 'Nhân tử với tử, mẫu với mẫu, rút gọn và giữ dấu âm.',
    };
  }
  // Root of linear polynomial Q(x) = ax + b
  const a = rng.int(2, 9);
  const root = rng.int(-12, 12) || 4;
  const b = -a * root;
  return {
    category: 'Toán · Đa thức',
    prompt: `Tìm nghiệm của đa thức Q(x) = ${a}x${formatSignedTerm(b)}.`,
    answerNum: root,
    answerText: formatViNumber(root, 0),
    acceptedAnswers: [String(root)],
    prefix: 'x = ',
    allowNegativeDistractors: true,
    hint: 'Giải phương trình Q(x) = 0.',
  };
}

function genLop8(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Linear equation ax + b = cx + d
    const c = rng.int(1, 6);
    const diff = rng.int(2, 6);
    const a = c + diff;
    const x = rng.int(-9, 12) || 5;
    const b = rng.int(-18, 18) || -7;
    const d = (a - c) * x + b;
    return {
      category: 'Toán · Phương trình',
      prompt: `Giải phương trình bậc nhất: ${a}x${formatSignedTerm(b)} = ${c === 1 ? 'x' : `${c}x`}${formatSignedTerm(d)}. Tìm x.`,
      answerNum: x,
      answerText: formatViNumber(x, 0),
      acceptedAnswers: [String(x)],
      prefix: 'x = ',
      allowNegativeDistractors: true,
      hint: 'Chuyển các hạng tử chứa x sang vế trái, hằng số sang vế phải.',
    };
  }
  if (kind === 1) {
    // Pythagorean theorem
    const triples: Array<[number, number, number]> = [
      [3, 4, 5],
      [5, 12, 13],
      [8, 15, 17],
      [7, 24, 25],
      [9, 40, 41],
    ];
    const [p, q, r] = rng.pick(triples);
    const k = rng.int(1, p > 7 ? 2 : 5);
    const a = p * k;
    const b = q * k;
    const c = r * k;
    const askHyp = rng.int(0, 1) === 0;
    if (askHyp) {
      return {
        category: 'Toán · Định lý Pythagore',
        prompt: `Tam giác vuông có hai cạnh góc vuông dài ${a} cm và ${b} cm. Độ dài cạnh huyền là bao nhiêu cm?`,
        answerNum: c,
        answerText: String(c),
        acceptedAnswers: [String(c)],
        unit: 'cm',
        hint: 'Áp dụng c = √(a² + b²).',
      };
    }
    return {
      category: 'Toán · Định lý Pythagore',
      prompt: `Tam giác vuông có cạnh huyền dài ${c} cm và một cạnh góc vuông dài ${a} cm. Cạnh góc vuông còn lại dài bao nhiêu cm?`,
      answerNum: b,
      answerText: String(b),
      acceptedAnswers: [String(b)],
      unit: 'cm',
      hint: 'Áp dụng b = √(c² − a²).',
    };
  }
  if (kind === 2) {
    // Difference of squares a² - b²
    const halfSum = rng.int(15, 95);
    const halfDiff = rng.int(2, Math.min(12, halfSum - 3));
    const a = halfSum + halfDiff;
    const b = halfSum - halfDiff;
    const ans = (a - b) * (a + b);
    return {
      category: 'Toán · Hằng đẳng thức',
      prompt: `Tính nhanh giá trị biểu thức: ${a}² − ${b}²`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: 'Áp dụng hằng đẳng thức a² − b² = (a − b)(a + b).',
    };
  }
  if (kind === 3) {
    // Thales theorem
    const k = rng.int(2, 7);
    const am = rng.int(2, 9);
    const mb = am * k;
    const an = rng.int(3, 11);
    const nc = an * k;
    return {
      category: 'Toán · Định lý Thales',
      prompt: `Cho ΔABC có MN // BC (M ∈ AB, N ∈ AC). Biết AM = ${am}, MB = ${mb} và AN = ${an}. Tính độ dài NC.`,
      answerNum: nc,
      answerText: String(nc),
      acceptedAnswers: [String(nc)],
      hint: 'Theo định lý Thales: AM / MB = AN / NC.',
    };
  }
  if (kind === 4) {
    // Linear function y = ax + b evaluation
    const a = rng.int(-6, 8) || 3;
    const b = rng.int(-15, 15) || -4;
    const x = rng.pick([-3, -2, -1.5, -0.5, 1.5, 2.5, 3, 4, 5]);
    const y = Math.round((a * x + b) * 10) / 10;
    return {
      category: 'Toán · Hàm số bậc nhất',
      prompt: `Cho hàm số bậc nhất y = ${formatSignedTerm(a, 'x', true)}${formatSignedTerm(b)}. Tính giá trị y khi x = ${formatViNumber(x, 1)}.`,
      answerNum: y,
      answerText: formatViNumber(y, 1),
      acceptedAnswers: [formatAsciiNumber(y, 1)],
      allowNegativeDistractors: true,
      decimals: Number.isInteger(y) ? 0 : 1,
      hint: `Thay x = ${formatViNumber(x, 1)} vào công thức hàm số.`,
    };
  }
  // Square identity expansion value (a + b)² - 2ab = a² + b²
  const a = rng.int(4, 15);
  const b = rng.int(3, 14);
  const ans = a * a + b * b;
  return {
    category: 'Toán · Hằng đẳng thức',
    prompt: `Tính giá trị biểu thức (${a} + ${b})² − 2·${a}·${b}.`,
    answerNum: ans,
    answerText: String(ans),
    acceptedAnswers: [String(ans)],
    hint: 'Rút gọn theo hằng đẳng thức (a + b)² − 2ab = a² + b².',
  };
}

function genLop9(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Vieta's formulas
    const r1 = rng.int(-7, 9);
    const r2 = rng.int(-6, 10);
    const a = rng.pick([1, 2, 3]);
    const b = -a * (r1 + r2);
    const c = a * r1 * r2;
    const eq = `${formatSignedTerm(a, 'x²', true)}${formatSignedTerm(b, 'x')}${formatSignedTerm(c)} = 0`;
    const askType = rng.int(0, 2);
    if (askType === 0) {
      const ans = r1 + r2;
      return {
        category: 'Toán · Phương trình bậc hai',
        prompt: `Theo hệ thức Vi-ét, tổng hai nghiệm x₁ + x₂ của phương trình ${eq} bằng bao nhiêu?`,
        answerNum: ans,
        answerText: formatViNumber(ans, 0),
        acceptedAnswers: [String(ans)],
        allowNegativeDistractors: true,
        hint: 'x₁ + x₂ = −b / a.',
      };
    }
    if (askType === 1) {
      const ans = r1 * r2;
      return {
        category: 'Toán · Phương trình bậc hai',
        prompt: `Theo hệ thức Vi-ét, tích hai nghiệm x₁·x₂ của phương trình ${eq} bằng bao nhiêu?`,
        answerNum: ans,
        answerText: formatViNumber(ans, 0),
        acceptedAnswers: [String(ans)],
        allowNegativeDistractors: true,
        hint: 'x₁·x₂ = c / a.',
      };
    }
    const ans = r1 * r1 + r2 * r2;
    return {
      category: 'Toán · Phương trình bậc hai',
      prompt: `Gọi x₁, x₂ là hai nghiệm của phương trình ${eq}. Tính giá trị x₁² + x₂².`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: 'Dùng x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂.',
    };
  }
  if (kind === 1) {
    // Discriminant Delta
    const a = rng.int(1, 5);
    const b = rng.int(-11, 11) || 5;
    const c = rng.int(-6, 7) || 2;
    const delta = b * b - 4 * a * c;
    const eq = `${formatSignedTerm(a, 'x²', true)}${formatSignedTerm(b, 'x')}${formatSignedTerm(c)} = 0`;
    return {
      category: 'Toán · Phương trình bậc hai',
      prompt: `Tính biệt thức Δ của phương trình bậc hai: ${eq}`,
      answerNum: delta,
      answerText: formatViNumber(delta, 0),
      acceptedAnswers: [String(delta)],
      allowNegativeDistractors: true,
      hint: 'Δ = b² − 4ac.',
    };
  }
  if (kind === 2) {
    // 2x2 Linear system with integer solution
    const x = rng.int(-6, 10) || 4;
    const y = rng.int(-6, 10) || 3;
    const a1 = rng.int(1, 4);
    const a2 = rng.int(1, 3);
    const rhs1 = a1 * x + y;
    const rhs2 = a2 * x - y;
    const askX = rng.int(0, 1) === 0;
    const ans = askX ? x : y;
    return {
      category: 'Toán · Hệ phương trình',
      prompt: `Giải hệ phương trình { ${a1 === 1 ? 'x' : `${a1}x`} + y = ${formatViNumber(rhs1, 0)} ; ${a2 === 1 ? 'x' : `${a2}x`} − y = ${formatViNumber(rhs2, 0)} }. Tìm giá trị của ${askX ? 'x' : 'y'}.`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      prefix: `${askX ? 'x' : 'y'} = `,
      allowNegativeDistractors: true,
      hint: 'Cộng vế theo vế hai phương trình để khử ẩn y.',
    };
  }
  if (kind === 3) {
    // Square root arithmetic
    const a = rng.int(3, 14);
    const b = rng.int(3, 14);
    const c = rng.int(2, Math.min(a + b - 1, 12));
    const ans = a + b - c;
    return {
      category: 'Toán · Căn thức',
      prompt: `Tính giá trị biểu thức: √${a * a} + √${b * b} − √${c * c}`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: 'Tính từng căn bậc hai số học trước.',
    };
  }
  if (kind === 4) {
    // Inscribed & central angle in circle
    const inscribed = rng.int(18, 84);
    const central = inscribed * 2;
    const askInscribed = rng.int(0, 1) === 0;
    return {
      category: 'Toán · Đường tròn',
      prompt: askInscribed
        ? `Trong đường tròn (O), góc ở tâm chắn cung AB có số đo ${central}°. Tính số đo góc nội tiếp cùng chắn cung AB.`
        : `Trong đường tròn (O), góc nội tiếp chắn cung AB có số đo ${inscribed}°. Tính số đo góc ở tâm cùng chắn cung AB.`,
      answerNum: askInscribed ? inscribed : central,
      answerText: String(askInscribed ? inscribed : central),
      acceptedAnswers: [String(askInscribed ? inscribed : central)],
      unit: '°',
      hint: 'Góc nội tiếp bằng nửa góc ở tâm cùng chắn một cung.',
    };
  }
  // Right triangle altitude theorem h² = b' * c'
  const k = rng.int(2, 9);
  const p = rng.int(1, 5);
  const bPrime = p * p * rng.int(1, 2);
  const cPrime = k * k * (bPrime === p * p ? 1 : 2);
  const h = Math.round(Math.sqrt(bPrime * cPrime));
  return {
    category: 'Toán · Hệ thức lượng',
    prompt: `Trong tam giác vuông, hình chiếu của hai cạnh góc vuông trên cạnh huyền lần lượt là ${bPrime} cm và ${cPrime} cm. Tính độ dài đường cao ứng với cạnh huyền.`,
    answerNum: h,
    answerText: String(h),
    acceptedAnswers: [String(h)],
    unit: 'cm',
    hint: "Áp dụng hệ thức lượng h² = b' · c'.",
  };
}

function genLop10(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Combinations C(n, k) or Permutations A(n, k)
    const isComb = rng.int(0, 1) === 0;
    const n = rng.int(5, 11);
    const k = rng.int(2, 3);
    const fact = (m: number): number => (m <= 1 ? 1 : m * fact(m - 1));
    const ans = isComb ? Math.round(fact(n) / (fact(k) * fact(n - k))) : Math.round(fact(n) / fact(n - k));
    return {
      category: 'Toán · Tổ hợp',
      prompt: isComb
        ? `Tính giá trị của tổ hợp C(${n}, ${k}).`
        : `Tính giá trị của chỉnh hợp A(${n}, ${k}).`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: isComb ? 'C(n, k) = n! / (k!(n − k)!).' : 'A(n, k) = n! / (n − k)!.',
    };
  }
  if (kind === 1) {
    // Dot product of 2D vectors
    const x1 = rng.int(-8, 9) || 3;
    const y1 = rng.int(-8, 9) || -2;
    const x2 = rng.int(-8, 9) || 4;
    const y2 = rng.int(-8, 9) || 5;
    const ans = x1 * x2 + y1 * y2;
    return {
      category: 'Toán · Vectơ',
      prompt: `Cho hai vectơ u = (${formatViNumber(x1, 0)}; ${formatViNumber(y1, 0)}) và v = (${formatViNumber(x2, 0)}; ${formatViNumber(y2, 0)}). Tính tích vô hướng u · v.`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: 'u · v = x₁x₂ + y₁y₂.',
    };
  }
  if (kind === 2) {
    // Parabola minimum/maximum value
    const a = rng.pick([1, 2, 3]);
    const h = rng.int(-6, 6) || 3;
    const k = rng.int(-12, 14);
    const b = -2 * a * h;
    const c = a * h * h + k;
    const expr = `${formatSignedTerm(a, 'x²', true)}${formatSignedTerm(b, 'x')}${formatSignedTerm(c)}`;
    return {
      category: 'Toán · Hàm số bậc hai',
      prompt: `Tìm giá trị nhỏ nhất của hàm số bậc hai y = ${expr} trên ℝ.`,
      answerNum: k,
      answerText: formatViNumber(k, 0),
      acceptedAnswers: [String(k)],
      allowNegativeDistractors: true,
      hint: 'Hoành độ đỉnh x = −b / (2a), thay vào y để tìm tung độ đỉnh.',
    };
  }
  if (kind === 3) {
    // Distance between A and B (Pythagorean triple)
    const triples: Array<[number, number, number]> = [
      [3, 4, 5],
      [6, 8, 10],
      [5, 12, 13],
      [8, 15, 17],
      [9, 12, 15],
    ];
    const [dx, dy, dist] = rng.pick(triples);
    const ax = rng.int(-5, 6);
    const ay = rng.int(-5, 6);
    const sx = rng.int(0, 1) === 0 ? 1 : -1;
    const sy = rng.int(0, 1) === 0 ? 1 : -1;
    const bx = ax + sx * dx;
    const by = ay + sy * dy;
    return {
      category: 'Toán · Tọa độ Oxy',
      prompt: `Trong mặt phẳng Oxy, tính độ dài đoạn thẳng AB biết A(${formatViNumber(ax, 0)}; ${formatViNumber(ay, 0)}) và B(${formatViNumber(bx, 0)}; ${formatViNumber(by, 0)}).`,
      answerNum: dist,
      answerText: String(dist),
      acceptedAnswers: [String(dist)],
      hint: 'AB = √((xB − xA)² + (yB − yA)²).',
    };
  }
  if (kind === 4) {
    // Set union cardinality |A ∪ B|
    const inter = rng.int(3, 14);
    const onlyA = rng.int(5, 22);
    const onlyB = rng.int(5, 22);
    const nA = onlyA + inter;
    const nB = onlyB + inter;
    const union = onlyA + onlyB + inter;
    return {
      category: 'Toán · Tập hợp',
      prompt: `Cho hai tập hợp hữu hạn A, B có |A| = ${nA}, |B| = ${nB} và |A ∩ B| = ${inter}. Tính số phần tử của tập hợp A ∪ B.`,
      answerNum: union,
      answerText: String(union),
      acceptedAnswers: [String(union)],
      hint: 'Áp dụng công thức |A ∪ B| = |A| + |B| − |A ∩ B|.',
    };
  }
  // Law of Cosines with C = 60° or 120°
  const a = rng.int(4, 14);
  const b = rng.int(5, 15);
  const angle60 = rng.int(0, 1) === 0;
  const cSq = angle60 ? a * a + b * b - a * b : a * a + b * b + a * b;
  return {
    category: 'Toán · Hệ thức lượng',
    prompt: `Cho ΔABC có a = ${a}, b = ${b} và góc C = ${angle60 ? '60°' : '120°'}. Theo định lý côsin, giá trị c² bằng bao nhiêu?`,
    answerNum: cSq,
    answerText: String(cSq),
    acceptedAnswers: [String(cSq)],
    hint: 'c² = a² + b² − 2ab·cos(C).',
  };
}

function genLop11(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Arithmetic progression u_n
    const u1 = rng.int(-8, 15);
    const d = rng.int(2, 9) * (rng.int(0, 1) === 0 ? 1 : -1);
    const n = rng.int(6, 20);
    const un = u1 + (n - 1) * d;
    return {
      category: 'Toán · Cấp số cộng',
      prompt: `Cho cấp số cộng có u₁ = ${formatViNumber(u1, 0)} và công sai d = ${formatViNumber(d, 0)}. Tính số hạng u_${n}.`,
      answerNum: un,
      answerText: formatViNumber(un, 0),
      acceptedAnswers: [String(un)],
      allowNegativeDistractors: true,
      hint: 'uₙ = u₁ + (n − 1)d.',
    };
  }
  if (kind === 1) {
    // Geometric progression u_n
    const u1 = rng.int(2, 7);
    const q = rng.pick([2, 3, -2, 4]);
    const n = q === 4 ? rng.int(3, 4) : rng.int(4, 6);
    const un = u1 * Math.pow(q, n - 1);
    return {
      category: 'Toán · Cấp số nhân',
      prompt: `Cho cấp số nhân có u₁ = ${u1} và công bội q = ${formatViNumber(q, 0)}. Tính số hạng u_${n}.`,
      answerNum: un,
      answerText: formatViNumber(un, 0),
      acceptedAnswers: [String(un)],
      allowNegativeDistractors: true,
      hint: 'uₙ = u₁ · q^(n − 1).',
    };
  }
  if (kind === 2) {
    // Derivative at point f'(x0)
    const a = rng.int(1, 3);
    const b = rng.int(-5, 5);
    const c = rng.int(-7, 9);
    const d = rng.int(-6, 6);
    const x0 = rng.int(-2, 4) || 2;
    const deriv = 3 * a * x0 * x0 + 2 * b * x0 + c;
    const poly = `${formatSignedTerm(a, 'x³', true)}${formatSignedTerm(b, 'x²')}${formatSignedTerm(c, 'x')}${formatSignedTerm(d)}`;
    return {
      category: 'Toán · Đạo hàm',
      prompt: `Cho hàm số f(x) = ${poly}. Tính giá trị đạo hàm f'(${formatViNumber(x0, 0)}).`,
      answerNum: deriv,
      answerText: formatViNumber(deriv, 0),
      acceptedAnswers: [String(deriv)],
      allowNegativeDistractors: true,
      hint: "Tính f'(x) = 3ax² + 2bx + c rồi thay x₀ vào.",
    };
  }
  if (kind === 3) {
    // Limit (x² - a²) / (x - a) or rational sequence limit
    const seqMode = rng.int(0, 1) === 0;
    if (seqMode) {
      const k = rng.int(2, 12);
      const den = rng.int(1, 5);
      const num = k * den;
      const p = rng.int(1, 15);
      const q = rng.int(1, 12);
      return {
        category: 'Toán · Giới hạn dãy số',
        prompt: `Tính giới hạn lim (n → +∞) của (${num}n + ${p}) / (${den === 1 ? 'n' : `${den}n`} − ${q}).`,
        answerNum: k,
        answerText: String(k),
        acceptedAnswers: [String(k)],
        hint: 'Chia cả tử và mẫu cho n.',
      };
    }
    const a = rng.int(2, 15);
    const ans = 2 * a;
    return {
      category: 'Toán · Giới hạn',
      prompt: `Tính giới hạn lim (x → ${a}) của (x² − ${a * a}) / (x − ${a}).`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: `Phân tích tử số thành (x − ${a})(x + ${a}) rồi rút gọn.`,
    };
  }
  if (kind === 4) {
    // Logarithms sum
    const b1 = rng.pick([2, 3, 5]);
    const e1 = b1 === 2 ? rng.int(2, 6) : b1 === 3 ? rng.int(2, 4) : rng.int(2, 3);
    const b2 = rng.pick([2, 3, 4]);
    const e2 = b2 === 2 ? rng.int(2, 5) : rng.int(2, 3);
    const sub = rng.int(0, 1) === 0;
    const ans = sub ? e1 - e2 : e1 + e2;
    const subDigit = (n: number) => ({ 2: '₂', 3: '₃', 4: '₄', 5: '₅' }[n] ?? String(n));
    return {
      category: 'Toán · Logarit',
      prompt: `Tính giá trị biểu thức: log${subDigit(b1)}(${Math.pow(b1, e1)}) ${sub ? '−' : '+'} log${subDigit(b2)}(${Math.pow(b2, e2)})`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: 'Đưa các số trong logarit về lũy thừa cùng cơ số.',
    };
  }
  // Exponential equation a^(px + q) = a^r
  const base = rng.pick([2, 3, 5]);
  const p = rng.int(1, 3);
  const x = rng.int(1, 6);
  const q = rng.int(-4, 4);
  const r = p * x + q;
  if (r >= 2 && r <= 5 && Math.pow(base, r) <= 1024) {
    const expStr = `${p === 1 ? 'x' : `${p}x`}${formatSignedTerm(q)}`;
    return {
      category: 'Toán · Hàm số mũ',
      prompt: `Giải phương trình mũ: ${base}^(${expStr}) = ${Math.pow(base, r)}. Tìm x.`,
      answerNum: x,
      answerText: String(x),
      acceptedAnswers: [String(x)],
      prefix: 'x = ',
      hint: `Đưa vế phải về lũy thừa cơ số ${base} rồi cho hai số mũ bằng nhau.`,
    };
  }
  const u1 = rng.int(2, 12);
  const d = rng.int(2, 6);
  const n = rng.int(5, 10);
  const sum = (n * (2 * u1 + (n - 1) * d)) / 2;
  return {
    category: 'Toán · Cấp số cộng',
    prompt: `Cho cấp số cộng có u₁ = ${u1} và công sai d = ${d}. Tính tổng ${n} số hạng đầu S_${n}.`,
    answerNum: sum,
    answerText: String(sum),
    acceptedAnswers: [String(sum)],
    hint: 'Sₙ = n(2u₁ + (n − 1)d) / 2.',
  };
}

function genLop12(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // Definite integral ∫_a^b (3px² + 2qx + r) dx = [px³ + qx² + rx]_a^b (always integer!)
    const p = rng.int(1, 3);
    const q = rng.int(-3, 4);
    const r = rng.int(-5, 6);
    const a = rng.int(0, 2);
    const b = a + rng.int(1, 3);
    const F = (x: number) => p * x * x * x + q * x * x + r * x;
    const ans = F(b) - F(a);
    const integrand = `${formatSignedTerm(3 * p, 'x²', true)}${formatSignedTerm(2 * q, 'x')}${formatSignedTerm(r)}`;
    return {
      category: 'Toán · Tích phân',
      prompt: `Tính giá trị tích phân xác định: ∫ từ ${a} đến ${b} của (${integrand}) dx`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: 'Tìm nguyên hàm F(x) = px³ + qx² + rx rồi tính F(b) − F(a).',
    };
  }
  if (kind === 1) {
    // 3D vector magnitude (integer 3D Pythagorean quadruples)
    const quads: Array<[number, number, number, number]> = [
      [1, 2, 2, 3],
      [2, 3, 6, 7],
      [2, 6, 9, 11],
      [3, 4, 12, 13],
      [1, 4, 8, 9],
      [4, 4, 7, 9],
    ];
    const [p, q, r, mag] = rng.pick(quads);
    const k = rng.int(1, 3);
    const sx = rng.int(0, 1) === 0 ? 1 : -1;
    const sy = rng.int(0, 1) === 0 ? 1 : -1;
    const sz = rng.int(0, 1) === 0 ? 1 : -1;
    const [vx, vy, vz] = rng.shuffle([sx * p * k, sy * q * k, sz * r * k]);
    const ans = mag * k;
    return {
      category: 'Toán · Tọa độ Oxyz',
      prompt: `Trong không gian Oxyz, tính độ dài của vectơ a = (${formatViNumber(vx, 0)}; ${formatViNumber(vy, 0)}; ${formatViNumber(vz, 0)}).`,
      answerNum: ans,
      answerText: String(ans),
      acceptedAnswers: [String(ans)],
      hint: '|a| = √(x² + y² + z²).',
    };
  }
  if (kind === 2) {
    // Distance from origin to plane (ax + by + cz + d = 0) with clean normal length
    const normals: Array<[number, number, number, number]> = [
      [1, 2, 2, 3],
      [2, 3, 6, 7],
      [2, -1, 2, 3],
      [3, 4, 0, 5],
    ];
    const [nx, ny, nz, len] = rng.pick(normals);
    const dist = rng.int(2, 12);
    const d = (rng.int(0, 1) === 0 ? 1 : -1) * dist * len;
    const plane = `${formatSignedTerm(nx, 'x', true)}${formatSignedTerm(ny, 'y')}${formatSignedTerm(nz, 'z')}${formatSignedTerm(d)} = 0`;
    return {
      category: 'Toán · Tọa độ Oxyz',
      prompt: `Trong không gian Oxyz, tính khoảng cách từ gốc tọa độ O(0; 0; 0) đến mặt phẳng (P): ${plane}`,
      answerNum: dist,
      answerText: String(dist),
      acceptedAnswers: [String(dist)],
      hint: 'd(O, (P)) = |d| / √(a² + b² + c²).',
    };
  }
  if (kind === 3) {
    // Local minimum / maximum x-coordinate of cubic y = x³ - 3k²x + c
    const k = rng.int(1, 6);
    const c = rng.int(-9, 12);
    const askMin = rng.int(0, 1) === 0;
    const ans = askMin ? k : -k;
    return {
      category: 'Toán · Cực trị',
      prompt: `Tìm hoành độ điểm ${askMin ? 'cực tiểu' : 'cực đại'} của hàm số y = x³ − ${3 * k * k}x${formatSignedTerm(c)}.`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      prefix: 'x = ',
      allowNegativeDistractors: true,
      hint: "Giải y' = 3x² − 3k² = 0 và xét dấu y'.",
    };
  }
  if (kind === 4) {
    // 3D Dot product
    const a1 = rng.int(-6, 7);
    const a2 = rng.int(-6, 7);
    const a3 = rng.int(-6, 7);
    const b1 = rng.int(-6, 7);
    const b2 = rng.int(-6, 7);
    const b3 = rng.int(-6, 7);
    const ans = a1 * b1 + a2 * b2 + a3 * b3;
    return {
      category: 'Toán · Tọa độ Oxyz',
      prompt: `Trong Oxyz, cho u = (${formatViNumber(a1, 0)}; ${formatViNumber(a2, 0)}; ${formatViNumber(a3, 0)}) và v = (${formatViNumber(b1, 0)}; ${formatViNumber(b2, 0)}; ${formatViNumber(b3, 0)}). Tính tích vô hướng u · v.`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: 'u · v = x₁x₂ + y₁y₂ + z₁z₂.',
    };
  }
  // Conditional probability P(A|B)
  const pB = rng.pick([0.2, 0.25, 0.4, 0.5, 0.6, 0.8]);
  const pAB_given = rng.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8]);
  const pInter = Math.round(pB * pAB_given * 1000) / 1000;
  return {
    category: 'Toán · Xác suất có điều kiện',
    prompt: `Biết P(A ∩ B) = ${formatViNumber(pInter, 3)} và P(B) = ${formatViNumber(pB, 2)}. Tính xác suất có điều kiện P(A|B).`,
    answerNum: pAB_given,
    answerText: formatViNumber(pAB_given, 2),
    acceptedAnswers: [formatAsciiNumber(pAB_given, 2)],
    decimals: 2,
    hint: 'P(A|B) = P(A ∩ B) / P(B).',
  };
}

function genDaiHoc(rng: Rng): MathSpec {
  const kind = rng.int(0, 5);
  if (kind === 0) {
    // 2x2 matrix determinant
    const a = rng.int(-7, 9);
    const b = rng.int(-7, 9);
    const c = rng.int(-7, 9);
    const d = rng.int(-7, 9);
    const det = a * d - b * c;
    return {
      category: 'Toán · Đại số tuyến tính',
      prompt: `Tính định thức det(A) của ma trận 2×2 có hàng một [${formatViNumber(a, 0)}, ${formatViNumber(b, 0)}] và hàng hai [${formatViNumber(c, 0)}, ${formatViNumber(d, 0)}].`,
      answerNum: det,
      answerText: formatViNumber(det, 0),
      acceptedAnswers: [String(det)],
      allowNegativeDistractors: true,
      hint: 'det(A) = a·d − b·c.',
    };
  }
  if (kind === 1) {
    // 3x3 matrix trace or upper-triangular determinant
    const d1 = rng.int(-6, 9) || 2;
    const d2 = rng.int(-6, 9) || -3;
    const d3 = rng.int(-6, 9) || 4;
    const traceMode = rng.int(0, 1) === 0;
    if (traceMode) {
      const tr = d1 + d2 + d3;
      return {
        category: 'Toán · Đại số tuyến tính',
        prompt: `Tính vết ma trận tr(A) của ma trận vuông 3×3 có đường chéo chính gồm các phần tử ${formatViNumber(d1, 0)}, ${formatViNumber(d2, 0)} và ${formatViNumber(d3, 0)}.`,
        answerNum: tr,
        answerText: formatViNumber(tr, 0),
        acceptedAnswers: [String(tr)],
        allowNegativeDistractors: true,
        hint: 'Vết ma trận bằng tổng các phần tử trên đường chéo chính.',
      };
    }
    const u1 = rng.int(-4, 5);
    const u2 = rng.int(-4, 5);
    const u3 = rng.int(-4, 5);
    const det = d1 * d2 * d3;
    return {
      category: 'Toán · Đại số tuyến tính',
      prompt: `Tính định thức ma trận tam giác trên 3×3 có các hàng [${formatViNumber(d1, 0)}, ${formatViNumber(u1, 0)}, ${formatViNumber(u2, 0)}], [0, ${formatViNumber(d2, 0)}, ${formatViNumber(u3, 0)}], [0, 0, ${formatViNumber(d3, 0)}].`,
      answerNum: det,
      answerText: formatViNumber(det, 0),
      acceptedAnswers: [String(det)],
      allowNegativeDistractors: true,
      hint: 'Định thức ma trận tam giác bằng tích các phần tử trên đường chéo chính.',
    };
  }
  if (kind === 2) {
    // Partial derivative ∂f/∂x at (x0, y0) for f(x,y) = a x²y + b xy + c x + d y²
    const a = rng.int(1, 4);
    const b = rng.int(-5, 6) || 2;
    const c = rng.int(-6, 8) || 3;
    const d = rng.int(1, 5);
    const x0 = rng.int(-3, 4) || 2;
    const y0 = rng.int(-3, 4) || 1;
    const ans = 2 * a * x0 * y0 + b * y0 + c;
    const expr = `${formatSignedTerm(a, 'x²y', true)}${formatSignedTerm(b, 'xy')}${formatSignedTerm(c, 'x')}${formatSignedTerm(d, 'y²')}`;
    return {
      category: 'Toán · Giải tích nhiều biến',
      prompt: `Cho f(x, y) = ${expr}. Tính đạo hàm riêng ∂f/∂x tại điểm (${formatViNumber(x0, 0)}; ${formatViNumber(y0, 0)}).`,
      answerNum: ans,
      answerText: formatViNumber(ans, 0),
      acceptedAnswers: [String(ans)],
      allowNegativeDistractors: true,
      hint: 'Coi y là hằng số khi lấy đạo hàm theo x, sau đó thay tọa độ điểm.',
    };
  }
  if (kind === 3) {
    // L'Hôpital limit sin(ax) / (bx) or (e^(ax) - 1) / (bx)
    const b = rng.int(1, 6);
    const k = rng.int(2, 12);
    const a = b * k;
    const sinMode = rng.int(0, 1) === 0;
    return {
      category: 'Toán · Giải tích cao cấp',
      prompt: sinMode
        ? `Áp dụng giới hạn cơ bản hoặc L'Hôpital, tính lim (x → 0) của sin(${a}x) / (${b === 1 ? 'x' : `${b}x`}).`
        : `Áp dụng quy tắc L'Hôpital, tính lim (x → 0) của (e^(${a}x) − 1) / (${b === 1 ? 'x' : `${b}x`}).`,
      answerNum: k,
      answerText: String(k),
      acceptedAnswers: [String(k)],
      hint: 'Lấy đạo hàm tử số và mẫu số theo x rồi thay x = 0.',
    };
  }
  if (kind === 4) {
    // Binomial distribution E[X] or Var(X)
    const p = rng.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8]);
    const n = rng.pick([10, 20, 25, 40, 50, 60, 80, 100]);
    const askVar = rng.int(0, 1) === 0;
    const ans = askVar
      ? Math.round(n * p * (1 - p) * 100) / 100
      : Math.round(n * p * 100) / 100;
    return {
      category: 'Toán · Xác suất thống kê',
      prompt: askVar
        ? `Cho biến ngẫu nhiên X tuân theo phân phối nhị thức B(${n}; ${formatViNumber(p, 2)}). Tính phương sai Var(X).`
        : `Cho biến ngẫu nhiên X tuân theo phân phối nhị thức B(${n}; ${formatViNumber(p, 2)}). Tính kỳ vọng toán học E[X].`,
      answerNum: ans,
      answerText: formatViNumber(ans, 2),
      acceptedAnswers: [formatAsciiNumber(ans, 2)],
      decimals: Number.isInteger(ans) ? 0 : 2,
      hint: askVar ? 'Var(X) = n · p · (1 − p).' : 'E[X] = n · p.',
    };
  }
  // Geometric series sum ∑_{n=0}^∞ c * (1/q)^n = c * q / (q - 1)
  const q = rng.pick([2, 3, 4, 5, 6]);
  const mult = rng.int(1, 9);
  const c = mult * (q - 1);
  const ans = mult * q;
  return {
    category: 'Toán · Chuỗi số',
    prompt: `Tính tổng của chuỗi hình học hội tụ ∑ (n = 0 → ∞) ${c}·(1/${q})ⁿ.`,
    answerNum: ans,
    answerText: String(ans),
    acceptedAnswers: [String(ans)],
    hint: 'Tổng chuỗi hình học S = a / (1 − r) với |r| < 1.',
  };
}

const LEVEL_GENERATORS: Record<EducationLevelId, (rng: Rng) => MathSpec> = {
  'lop-1': genLop1,
  'lop-2': genLop2,
  'lop-3': genLop3,
  'lop-4': genLop4,
  'lop-5': genLop5,
  'lop-6': genLop6,
  'lop-7': genLop7,
  'lop-8': genLop8,
  'lop-9': genLop9,
  'lop-10': genLop10,
  'lop-11': genLop11,
  'lop-12': genLop12,
  'dai-hoc': genDaiHoc,
};

/**
 * Generates a fresh, mathematically verified question for the requested grade & format
 * guaranteed to have a prompt never seen before in `seenPromptKeys`.
 */
export function generateUniqueMathQuestion(
  levelId: EducationLevelId,
  format: QuestionFormat,
  seenPromptKeys: Set<string>,
  seedHint = Math.random()
): QuizQuestion {
  const generator = LEVEL_GENERATORS[levelId] ?? genLop1;
  const rng = createEntropyRng(seedHint);

  for (let attempt = 0; attempt < 64; attempt++) {
    const spec = generator(rng);
    const key = normalizePromptKey(spec.prompt);
    if (!seenPromptKeys.has(key)) {
      return specToQuestion(levelId, format, spec, rng);
    }
  }

  // Unbounded collision-free fallback: monotonically increasing operands guarantee 100% uniqueness forever
  let salt = seenPromptKeys.size + generatedSeqCounter + 101;
  while (true) {
    const a = salt;
    const b = rng.int(7, 49);
    const ans = a + b;
    const prompt = `Tính giá trị phép cộng Toán học: ${a} + ${b} = ?`;
    if (!seenPromptKeys.has(normalizePromptKey(prompt))) {
      return specToQuestion(
        levelId,
        format,
        {
          category: 'Toán · Số học',
          prompt,
          answerNum: ans,
          answerText: String(ans),
          acceptedAnswers: [String(ans)],
          hint: 'Cộng lần lượt các hàng từ phải sang trái.',
        },
        rng
      );
    }
    salt += 1;
  }
}
