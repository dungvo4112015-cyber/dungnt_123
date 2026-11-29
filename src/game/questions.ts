import { generateUniqueMathQuestion, normalizePromptKey } from './mathGenerator';
import { EducationLevelConfig, EducationLevelId, QuestionFormat, QuizQuestion } from './types';

export const EDUCATION_LEVELS: EducationLevelConfig[] = [
  { id: 'lop-1', label: 'Lớp 1', shortLabel: 'L1', group: 'Tiểu học', order: 1 },
  { id: 'lop-2', label: 'Lớp 2', shortLabel: 'L2', group: 'Tiểu học', order: 2 },
  { id: 'lop-3', label: 'Lớp 3', shortLabel: 'L3', group: 'Tiểu học', order: 3 },
  { id: 'lop-4', label: 'Lớp 4', shortLabel: 'L4', group: 'Tiểu học', order: 4 },
  { id: 'lop-5', label: 'Lớp 5', shortLabel: 'L5', group: 'Tiểu học', order: 5 },
  { id: 'lop-6', label: 'Lớp 6', shortLabel: 'L6', group: 'THCS', order: 6 },
  { id: 'lop-7', label: 'Lớp 7', shortLabel: 'L7', group: 'THCS', order: 7 },
  { id: 'lop-8', label: 'Lớp 8', shortLabel: 'L8', group: 'THCS', order: 8 },
  { id: 'lop-9', label: 'Lớp 9', shortLabel: 'L9', group: 'THCS', order: 9 },
  { id: 'lop-10', label: 'Lớp 10', shortLabel: 'L10', group: 'THPT', order: 10 },
  { id: 'lop-11', label: 'Lớp 11', shortLabel: 'L11', group: 'THPT', order: 11 },
  { id: 'lop-12', label: 'Lớp 12', shortLabel: 'L12', group: 'THPT', order: 12 },
  { id: 'dai-hoc', label: 'Đại học', shortLabel: 'ĐH', group: 'Đại học', order: 13 },
];

const LEVEL_MAP = new Map<EducationLevelId, EducationLevelConfig>(
  EDUCATION_LEVELS.map((lvl) => [lvl.id, lvl])
);

export function getEducationLevelConfig(levelId: EducationLevelId): EducationLevelConfig {
  return LEVEL_MAP.get(levelId) ?? EDUCATION_LEVELS[0];
}

export function isValidEducationLevelId(value: string): value is EducationLevelId {
  return LEVEL_MAP.has(value as EducationLevelId);
}

interface RawMcq {
  id: string;
  levelId: EducationLevelId;
  category: string;
  prompt: string;
  choices: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

const RAW_MCQ_QUESTIONS: RawMcq[] = [
  // ===================== LỚP 1 =====================
  { id: 'l1-1', levelId: 'lop-1', category: 'Toán · Số học', prompt: 'Kết quả của phép tính 7 + 2 là bao nhiêu?', choices: ['8', '9', '10', '6'], correctIndex: 1 },
  { id: 'l1-2', levelId: 'lop-1', category: 'Toán · Số học', prompt: 'Kết quả của phép tính 10 − 4 là bao nhiêu?', choices: ['5', '7', '6', '4'], correctIndex: 2 },
  { id: 'l1-3', levelId: 'lop-1', category: 'Toán · Số học', prompt: 'Số liền sau của số 19 là số nào?', choices: ['18', '20', '21', '17'], correctIndex: 1 },
  { id: 'l1-4', levelId: 'lop-1', category: 'Toán · Hình học', prompt: 'Hình tam giác có bao nhiêu cạnh?', choices: ['2 cạnh', '3 cạnh', '4 cạnh', '5 cạnh'], correctIndex: 1 },
  { id: 'l1-5', levelId: 'lop-1', category: 'Toán · Số học', prompt: 'Trong các số 12, 8, 25, 19, số lớn nhất là số nào?', choices: ['12', '19', '25', '8'], correctIndex: 2 },
  { id: 'l1-6', levelId: 'lop-1', category: 'Toán · Số học', prompt: 'Phép tính 20 + 30 có kết quả bằng bao nhiêu?', choices: ['40', '50', '60', '35'], correctIndex: 1 },
  { id: 'l1-7', levelId: 'lop-1', category: 'Toán · Có lời văn', prompt: 'Lan có 15 quả táo, Lan ăn hết 5 quả. Lan còn lại bao nhiêu quả táo?', choices: ['9 quả', '11 quả', '10 quả', '12 quả'], correctIndex: 2 },
  { id: 'l1-8', levelId: 'lop-1', category: 'Toán · Đo lường', prompt: 'Khi kim ngắn chỉ số 8 và kim dài chỉ số 12, đồng hồ chỉ mấy giờ?', choices: ['12 giờ', '8 giờ', '4 giờ', '9 giờ'], correctIndex: 1 },
  { id: 'l1-9', levelId: 'lop-1', category: 'Toán · Số học', prompt: 'Số 47 gồm mấy chục và mấy đơn vị?', choices: ['7 chục và 4 đơn vị', '4 chục và 7 đơn vị', '4 chục và 0 đơn vị', '40 chục và 7 đơn vị'], correctIndex: 1 },
  { id: 'l1-10', levelId: 'lop-1', category: 'Toán · Số học', prompt: 'Kết quả của phép tính 68 − 23 là bao nhiêu?', choices: ['45', '43', '55', '35'], correctIndex: 0 },

  // ===================== LỚP 2 =====================
  { id: 'l2-1', levelId: 'lop-2', category: 'Toán · Số học', prompt: 'Kết quả của phép tính 28 + 35 là bao nhiêu?', choices: ['53', '63', '65', '58'], correctIndex: 1 },
  { id: 'l2-2', levelId: 'lop-2', category: 'Toán · Nhân chia', prompt: 'Tích của 5 × 7 bằng bao nhiêu?', choices: ['30', '35', '40', '25'], correctIndex: 1 },
  { id: 'l2-3', levelId: 'lop-2', category: 'Toán · Nhân chia', prompt: 'Thương của 24 : 4 bằng bao nhiêu?', choices: ['5', '6', '7', '8'], correctIndex: 1 },
  { id: 'l2-4', levelId: 'lop-2', category: 'Toán · Đo lường', prompt: '1 mét (m) bằng bao nhiêu đề-xi-mét (dm)?', choices: ['10 dm', '100 dm', '5 dm', '1000 dm'], correctIndex: 0 },
  { id: 'l2-5', levelId: 'lop-2', category: 'Toán · Số học', prompt: 'Kết quả của phép tính 92 − 47 là bao nhiêu?', choices: ['55', '45', '43', '35'], correctIndex: 1 },
  { id: 'l2-6', levelId: 'lop-2', category: 'Toán · Hình học', prompt: 'Chu vi hình tam giác có độ dài 3 cạnh là 6 cm, 8 cm và 10 cm bằng bao nhiêu?', choices: ['22 cm', '24 cm', '26 cm', '20 cm'], correctIndex: 1 },
  { id: 'l2-7', levelId: 'lop-2', category: 'Toán · Đo lường', prompt: '1 ngày có tất cả bao nhiêu giờ?', choices: ['12 giờ', '20 giờ', '24 giờ', '48 giờ'], correctIndex: 2 },
  { id: 'l2-8', levelId: 'lop-2', category: 'Toán · Tìm x', prompt: 'Tìm x biết: x + 19 = 50', choices: ['x = 31', 'x = 29', 'x = 41', 'x = 69'], correctIndex: 0 },
  { id: 'l2-9', levelId: 'lop-2', category: 'Toán · Có lời văn', prompt: 'Mỗi hộp có 5 chiếc bút chì. Hỏi 8 hộp như vậy có bao nhiêu chiếc bút chì?', choices: ['35 chiếc', '40 chiếc', '45 chiếc', '30 chiếc'], correctIndex: 1 },
  { id: 'l2-10', levelId: 'lop-2', category: 'Toán · Số học', prompt: 'Số lớn nhất có hai chữ số khác nhau là số nào?', choices: ['99', '98', '89', '90'], correctIndex: 1 },

  // ===================== LỚP 3 =====================
  { id: 'l3-1', levelId: 'lop-3', category: 'Toán · Nhân chia', prompt: 'Kết quả của phép tính 8 × 9 là bao nhiêu?', choices: ['64', '72', '81', '63'], correctIndex: 1 },
  { id: 'l3-2', levelId: 'lop-3', category: 'Toán · Biểu thức', prompt: 'Giá trị của biểu thức 15 + 6 × 4 là bao nhiêu?', choices: ['84', '39', '41', '25'], correctIndex: 1 },
  { id: 'l3-3', levelId: 'lop-3', category: 'Toán · Hình học', prompt: 'Diện tích hình chữ nhật có chiều dài 12 cm và chiều rộng 5 cm là bao nhiêu?', choices: ['34 cm²', '60 cm²', '50 cm²', '17 cm²'], correctIndex: 1 },
  { id: 'l3-4', levelId: 'lop-3', category: 'Toán · Hình học', prompt: 'Chu vi hình vuông có cạnh dài 9 cm là bao nhiêu?', choices: ['81 cm', '36 cm', '18 cm', '27 cm'], correctIndex: 1 },
  { id: 'l3-5', levelId: 'lop-3', category: 'Toán · Đo lường', prompt: '3 km 40 m đổi ra mét bằng bao nhiêu?', choices: ['340 m', '3040 m', '3400 m', '3004 m'], correctIndex: 1 },
  { id: 'l3-6', levelId: 'lop-3', category: 'Toán · Số La Mã', prompt: 'Số La Mã XIV biểu diễn số tự nhiên nào?', choices: ['16', '14', '15', '19'], correctIndex: 1 },
  { id: 'l3-7', levelId: 'lop-3', category: 'Toán · Tìm x', prompt: 'Tìm x biết: x : 7 = 12', choices: ['x = 74', 'x = 84', 'x = 94', 'x = 19'], correctIndex: 1 },
  { id: 'l3-8', levelId: 'lop-3', category: 'Toán · Nhân chia', prompt: 'Trong phép chia 47 : 6, số dư là bao nhiêu?', choices: ['3', '4', '5', '1'], correctIndex: 2 },
  { id: 'l3-9', levelId: 'lop-3', category: 'Toán · Đo lường', prompt: '2 giờ 15 phút bằng bao nhiêu phút?', choices: ['125 phút', '135 phút', '115 phút', '215 phút'], correctIndex: 1 },
  { id: 'l3-10', levelId: 'lop-3', category: 'Toán · Hình học', prompt: 'Một hình vuông có diện tích 49 cm². Độ dài cạnh của hình vuông đó là bao nhiêu?', choices: ['6 cm', '7 cm', '8 cm', '12 cm'], correctIndex: 1 },

  // ===================== LỚP 4 =====================
  { id: 'l4-1', levelId: 'lop-4', category: 'Toán · Trung bình cộng', prompt: 'Trung bình cộng của ba số 14, 22 và 30 là bao nhiêu?', choices: ['20', '22', '24', '21'], correctIndex: 1 },
  { id: 'l4-2', levelId: 'lop-4', category: 'Toán · Chia hết', prompt: 'Số nào dưới đây chia hết cho cả 2, 3 và 5?', choices: ['125', '130', '150', '135'], correctIndex: 2 },
  { id: 'l4-3', levelId: 'lop-4', category: 'Toán · Phân số', prompt: 'Rút gọn phân số 18/24 đến tối giản ta được phân số nào?', choices: ['2/3', '3/4', '4/5', '6/8'], correctIndex: 1 },
  { id: 'l4-4', levelId: 'lop-4', category: 'Toán · Phân số', prompt: 'Kết quả của phép tính 2/5 + 3/10 là bao nhiêu?', choices: ['5/15', '7/10', '1/2', '9/10'], correctIndex: 1 },
  { id: 'l4-5', levelId: 'lop-4', category: 'Toán · Hình học', prompt: 'Diện tích hình bình hành có độ dài đáy 14 cm và chiều cao 6 cm là bao nhiêu?', choices: ['42 cm²', '84 cm²', '40 cm²', '74 cm²'], correctIndex: 1 },
  { id: 'l4-6', levelId: 'lop-4', category: 'Toán · Hình học', prompt: 'Diện tích hình thoi có độ dài hai đường chéo là 12 cm và 8 cm bằng bao nhiêu?', choices: ['96 cm²', '48 cm²', '40 cm²', '20 cm²'], correctIndex: 1 },
  { id: 'l4-7', levelId: 'lop-4', category: 'Toán · Tổng - Hiệu', prompt: 'Tổng của hai số là 46, hiệu của chúng là 10. Số lớn là bao nhiêu?', choices: ['28', '26', '18', '36'], correctIndex: 0 },
  { id: 'l4-8', levelId: 'lop-4', category: 'Toán · Đo lường', prompt: '3 tấn 50 kg bằng bao nhiêu ki-lô-gam?', choices: ['350 kg', '3050 kg', '3500 kg', '3005 kg'], correctIndex: 1 },
  { id: 'l4-9', levelId: 'lop-4', category: 'Toán · Phân số', prompt: 'Kết quả của phép nhân phân số 3/4 × 8/9 là bao nhiêu?', choices: ['1/3', '2/3', '3/2', '5/6'], correctIndex: 1 },
  { id: 'l4-10', levelId: 'lop-4', category: 'Toán · Số học', prompt: 'Thế kỉ XXI (21) bắt đầu từ năm nào?', choices: ['Năm 2000', 'Năm 2001', 'Năm 1999', 'Năm 2100'], correctIndex: 1 },

  // ===================== LỚP 5 =====================
  { id: 'l5-1', levelId: 'lop-5', category: 'Toán · Tỉ số phần trăm', prompt: '25% của 160 bằng bao nhiêu?', choices: ['32', '40', '45', '35'], correctIndex: 1 },
  { id: 'l5-2', levelId: 'lop-5', category: 'Toán · Số thập phân', prompt: 'Kết quả của phép tính 3,5 × 4,2 là bao nhiêu?', choices: ['14,7', '14,2', '13,7', '15,4'], correctIndex: 0 },
  { id: 'l5-3', levelId: 'lop-5', category: 'Toán · Hình học', prompt: 'Diện tích hình tam giác có đáy 12 cm và chiều cao 7 cm là bao nhiêu?', choices: ['84 cm²', '42 cm²', '38 cm²', '49 cm²'], correctIndex: 1 },
  { id: 'l5-4', levelId: 'lop-5', category: 'Toán · Hình học', prompt: 'Diện tích hình thang có hai đáy lần lượt 10 cm, 14 cm và chiều cao 5 cm là bao nhiêu?', choices: ['120 cm²', '60 cm²', '70 cm²', '50 cm²'], correctIndex: 1 },
  { id: 'l5-5', levelId: 'lop-5', category: 'Toán · Hình tròn', prompt: 'Chu vi hình tròn có đường kính d = 10 cm (lấy π ≈ 3,14) là bao nhiêu?', choices: ['15,7 cm', '31,4 cm', '62,8 cm', '78,5 cm'], correctIndex: 1 },
  { id: 'l5-6', levelId: 'lop-5', category: 'Toán · Thể tích', prompt: 'Thể tích hình lập phương có cạnh dài 4 cm là bao nhiêu?', choices: ['16 cm³', '48 cm³', '64 cm³', '96 cm³'], correctIndex: 2 },
  { id: 'l5-7', levelId: 'lop-5', category: 'Toán · Chuyển động đều', prompt: 'Một ô tô đi quãng đường 150 km trong 2,5 giờ. Vận tốc của ô tô là bao nhiêu?', choices: ['50 km/giờ', '60 km/giờ', '65 km/giờ', '55 km/giờ'], correctIndex: 1 },
  { id: 'l5-8', levelId: 'lop-5', category: 'Toán · Số thập phân', prompt: 'Viết phân số 3/8 dưới dạng số thập phân là số nào?', choices: ['0,38', '0,375', '0,325', '0,425'], correctIndex: 1 },
  { id: 'l5-9', levelId: 'lop-5', category: 'Toán · Thể tích', prompt: 'Thể tích hình hộp chữ nhật có kích thước 5 dm × 3 dm × 4 dm là bao nhiêu?', choices: ['45 dm³', '60 dm³', '47 dm³', '94 dm³'], correctIndex: 1 },
  { id: 'l5-10', levelId: 'lop-5', category: 'Toán · Tỉ số phần trăm', prompt: 'Lớp 5A có 40 học sinh, trong đó có 16 học sinh nữ. Tỉ số phần trăm học sinh nữ là bao nhiêu?', choices: ['35%', '40%', '45%', '32%'], correctIndex: 1 },

  // ===================== LỚP 6 =====================
  { id: 'l6-1', levelId: 'lop-6', category: 'Toán · Số học', prompt: 'Số nguyên tố chẵn duy nhất trong tập hợp số tự nhiên là số nào?', choices: ['0', '2', '4', '6'], correctIndex: 1 },
  { id: 'l6-2', levelId: 'lop-6', category: 'Toán · Ước & Bội', prompt: 'Ước chung lớn nhất ƯCLN(24, 36) bằng bao nhiêu?', choices: ['6', '12', '18', '4'], correctIndex: 1 },
  { id: 'l6-3', levelId: 'lop-6', category: 'Toán · Ước & Bội', prompt: 'Bội chung nhỏ nhất BCNN(12, 18) bằng bao nhiêu?', choices: ['24', '36', '72', '54'], correctIndex: 1 },
  { id: 'l6-4', levelId: 'lop-6', category: 'Toán · Số nguyên', prompt: 'Kết quả của phép tính (−15) + 9 − (−6) là bao nhiêu?', choices: ['−12', '0', '−6', '12'], correctIndex: 1 },
  { id: 'l6-5', levelId: 'lop-6', category: 'Toán · Lũy thừa', prompt: 'Giá trị của biểu thức 2³ × 2² bằng bao nhiêu?', choices: ['16', '32', '64', '12'], correctIndex: 1 },
  { id: 'l6-6', levelId: 'lop-6', category: 'Toán · Số nguyên', prompt: 'Kết quả của phép nhân (−7) × (−8) là bao nhiêu?', choices: ['−56', '56', '−15', '15'], correctIndex: 1 },
  { id: 'l6-7', levelId: 'lop-6', category: 'Toán · Hình học', prompt: 'Hai góc kề bù có tổng số đo bằng bao nhiêu độ?', choices: ['90°', '180°', '360°', '120°'], correctIndex: 1 },
  { id: 'l6-8', levelId: 'lop-6', category: 'Toán · Hình học', prompt: 'Điểm M là trung điểm của đoạn thẳng AB dài 14 cm. Độ dài đoạn thẳng AM là bao nhiêu?', choices: ['6 cm', '7 cm', '8 cm', '28 cm'], correctIndex: 1 },
  { id: 'l6-9', levelId: 'lop-6', category: 'Toán · Phân số', prompt: 'Số nghịch đảo của phân số −5/7 là phân số nào?', choices: ['5/7', '−7/5', '7/5', '−5/7'], correctIndex: 1 },
  { id: 'l6-10', levelId: 'lop-6', category: 'Toán · Lũy thừa', prompt: 'Với mọi số tự nhiên a ≠ 0, giá trị của a⁰ bằng bao nhiêu?', choices: ['0', '1', 'a', 'Không xác định'], correctIndex: 1 },

  // ===================== LỚP 7 =====================
  { id: 'l7-1', levelId: 'lop-7', category: 'Toán · Hình học', prompt: 'Tổng số đo ba góc trong một tam giác luôn bằng bao nhiêu độ?', choices: ['90°', '180°', '270°', '360°'], correctIndex: 1 },
  { id: 'l7-2', levelId: 'lop-7', category: 'Toán · Tỉ lệ thức', prompt: 'Tìm x biết tỉ lệ thức: x / 6 = 5 / 3', choices: ['x = 9', 'x = 10', 'x = 12', 'x = 15'], correctIndex: 1 },
  { id: 'l7-3', levelId: 'lop-7', category: 'Toán · Số hữu tỉ', prompt: 'Giá trị của biểu thức (−1/2)² + 3/4 là bao nhiêu?', choices: ['1/2', '1', '5/4', '−1/2'], correctIndex: 1 },
  { id: 'l7-4', levelId: 'lop-7', category: 'Toán · Số thực', prompt: 'Số nào dưới đây là số vô tỉ?', choices: ['√9', '0,75', '√2', '−5/3'], correctIndex: 2 },
  { id: 'l7-5', levelId: 'lop-7', category: 'Toán · Đa thức', prompt: 'Bậc của đa thức P(x) = 3x⁴ − 5x² + 2x − 7 là bao nhiêu?', choices: ['3', '4', '5', '7'], correctIndex: 1 },
  { id: 'l7-6', levelId: 'lop-7', category: 'Toán · Hình học', prompt: 'Một tam giác cân có góc ở đỉnh bằng 80°. Mỗi góc ở đáy có số đo là bao nhiêu?', choices: ['40°', '50°', '60°', '80°'], correctIndex: 1 },
  { id: 'l7-7', levelId: 'lop-7', category: 'Toán · Hình học', prompt: 'Giao điểm của ba đường trung tuyến trong một tam giác được gọi là gì?', choices: ['Trực tâm', 'Trọng tâm', 'Tâm đường tròn ngoại tiếp', 'Tâm đường tròn nội tiếp'], correctIndex: 1 },
  { id: 'l7-8', levelId: 'lop-7', category: 'Toán · Đại số', prompt: 'Nghiệm của đa thức Q(x) = 2x − 8 là giá trị nào của x?', choices: ['x = −4', 'x = 4', 'x = 2', 'x = 6'], correctIndex: 1 },
  { id: 'l7-9', levelId: 'lop-7', category: 'Toán · Tỉ lệ thuận', prompt: 'Biết y tỉ lệ thuận với x theo hệ số k = 3. Khi x = −4 thì y bằng bao nhiêu?', choices: ['12', '−12', '−7', '−4/3'], correctIndex: 1 },
  { id: 'l7-10', levelId: 'lop-7', category: 'Toán · Hình học', prompt: 'Bộ ba độ dài nào sau đây có thể là độ dài ba cạnh của một tam giác?', choices: ['2 cm, 3 cm, 5 cm', '3 cm, 4 cm, 8 cm', '4 cm, 5 cm, 7 cm', '1 cm, 2 cm, 4 cm'], correctIndex: 2 },

  // ===================== LỚP 8 =====================
  { id: 'l8-1', levelId: 'lop-8', category: 'Toán · Hằng đẳng thức', prompt: 'Khai triển hằng đẳng thức (a − b)² bằng biểu thức nào?', choices: ['a² − b²', 'a² − 2ab + b²', 'a² + 2ab + b²', 'a² − ab + b²'], correctIndex: 1 },
  { id: 'l8-2', levelId: 'lop-8', category: 'Toán · Định lý Pythagore', prompt: 'Tam giác vuông có hai cạnh góc vuông là 6 cm và 8 cm. Độ dài cạnh huyền là bao nhiêu?', choices: ['9 cm', '10 cm', '12 cm', '14 cm'], correctIndex: 1 },
  { id: 'l8-3', levelId: 'lop-8', category: 'Toán · Đa thức', prompt: 'Phân tích đa thức x² − 9 thành nhân tử ta được kết quả nào?', choices: ['(x − 3)²', '(x − 3)(x + 3)', '(x − 9)(x + 1)', 'x(x − 9)'], correctIndex: 1 },
  { id: 'l8-4', levelId: 'lop-8', category: 'Toán · Phương trình', prompt: 'Nghiệm của phương trình 3x − 7 = x + 5 là bao nhiêu?', choices: ['x = 4', 'x = 6', 'x = 5', 'x = −1'], correctIndex: 1 },
  { id: 'l8-5', levelId: 'lop-8', category: 'Toán · Hình học', prompt: 'Tổng số đo bốn góc trong một tứ giác lồi luôn bằng bao nhiêu độ?', choices: ['180°', '270°', '360°', '540°'], correctIndex: 2 },
  { id: 'l8-6', levelId: 'lop-8', category: 'Toán · Phân thức', prompt: 'Điều kiện xác định của phân thức (x + 1) / (x − 2) là gì?', choices: ['x ≠ −1', 'x ≠ 2', 'x ≠ −2', 'x ≠ 0'], correctIndex: 1 },
  { id: 'l8-7', levelId: 'lop-8', category: 'Toán · Hình học', prompt: 'Trong các tứ giác sau, hình nào luôn có hai đường chéo vuông góc với nhau?', choices: ['Hình bình hành', 'Hình chữ nhật', 'Hình thoi', 'Hình thang cân'], correctIndex: 2 },
  { id: 'l8-8', levelId: 'lop-8', category: 'Toán · Hàm số bậc nhất', prompt: 'Hệ số góc của đường thẳng y = −3x + 5 là bao nhiêu?', choices: ['5', '−3', '3', '−5'], correctIndex: 1 },
  { id: 'l8-9', levelId: 'lop-8', category: 'Toán · Định lý Thales', prompt: 'Cho ΔABC có MN // BC (M ∈ AB, N ∈ AC). Biết AM = 2, MB = 4 và AN = 3. Độ dài NC là:', choices: ['4', '6', '5', '9'], correctIndex: 1 },
  { id: 'l8-10', levelId: 'lop-8', category: 'Toán · Hằng đẳng thức', prompt: 'Giá trị của biểu thức 101² − 1² bằng bao nhiêu?', choices: ['10000', '10200', '10100', '9900'], correctIndex: 1 },

  // ===================== LỚP 9 =====================
  { id: 'l9-1', levelId: 'lop-9', category: 'Toán · Căn thức', prompt: 'Điều kiện xác định của căn thức √(2x − 6) là gì?', choices: ['x ≥ 2', 'x ≥ 3', 'x > 3', 'x ≤ 3'], correctIndex: 1 },
  { id: 'l9-2', levelId: 'lop-9', category: 'Toán · Phương trình bậc hai', prompt: 'Theo hệ thức Vi-ét, tổng hai nghiệm x₁ + x₂ của phương trình x² − 7x + 10 = 0 là:', choices: ['−7', '7', '10', '−10'], correctIndex: 1 },
  { id: 'l9-3', levelId: 'lop-9', category: 'Toán · Phương trình bậc hai', prompt: 'Biệt thức Δ của phương trình bậc hai 2x² − 5x + 2 = 0 có giá trị bằng bao nhiêu?', choices: ['1', '9', '16', '25'], correctIndex: 1 },
  { id: 'l9-4', levelId: 'lop-9', category: 'Toán · Hệ phương trình', prompt: 'Nghiệm (x; y) của hệ phương trình { x + y = 9 ; x − y = 3 } là cặp số nào?', choices: ['(5; 4)', '(6; 3)', '(7; 2)', '(3; 6)'], correctIndex: 1 },
  { id: 'l9-5', levelId: 'lop-9', category: 'Toán · Lượng giác', prompt: 'Trong tam giác vuông, giá trị của sin(30°) bằng bao nhiêu?', choices: ['√3 / 2', '1 / 2', '√2 / 2', '1'], correctIndex: 1 },
  { id: 'l9-6', levelId: 'lop-9', category: 'Toán · Đường tròn', prompt: 'Góc nội tiếp chắn nửa đường tròn có số đo bằng bao nhiêu độ?', choices: ['60°', '90°', '120°', '180°'], correctIndex: 1 },
  { id: 'l9-7', levelId: 'lop-9', category: 'Toán · Căn thức', prompt: 'Rút gọn biểu thức √18 + √8 − √2 ta được kết quả nào?', choices: ['3√2', '4√2', '5√2', '6√2'], correctIndex: 1 },
  { id: 'l9-8', levelId: 'lop-9', category: 'Toán · Đường tròn', prompt: 'Trong một đường tròn, góc nội tiếp và góc ở tâm cùng chắn một cung thì góc nội tiếp bằng:', choices: ['Bằng góc ở tâm', 'Một nửa góc ở tâm', 'Gấp đôi góc ở tâm', 'Bù với góc ở tâm'], correctIndex: 1 },
  { id: 'l9-9', levelId: 'lop-9', category: 'Toán · Hình khối', prompt: 'Thể tích hình trụ có bán kính đáy R = 3 cm và chiều cao h = 5 cm là bao nhiêu?', choices: ['15π cm³', '45π cm³', '30π cm³', '75π cm³'], correctIndex: 1 },
  { id: 'l9-10', levelId: 'lop-9', category: 'Toán · Tứ giác nội tiếp', prompt: 'Trong một tứ giác nội tiếp đường tròn, tổng hai góc đối diện luôn bằng bao nhiêu độ?', choices: ['90°', '180°', '270°', '360°'], correctIndex: 1 },

  // ===================== LỚP 10 =====================
  { id: 'l10-1', levelId: 'lop-10', category: 'Toán · Tập hợp', prompt: 'Cho tập hợp A = {1, 2, 3, 4} và B = {3, 4, 5, 6}. Tập giao A ∩ B là tập nào?', choices: ['{1, 2}', '{3, 4}', '{5, 6}', '{1, 2, 3, 4, 5, 6}'], correctIndex: 1 },
  { id: 'l10-2', levelId: 'lop-10', category: 'Toán · Hàm số bậc hai', prompt: 'Tọa độ đỉnh I của parabol y = x² − 4x + 5 là điểm nào?', choices: ['I(2; 1)', 'I(−2; 1)', 'I(2; 5)', 'I(4; 5)'], correctIndex: 0 },
  { id: 'l10-3', levelId: 'lop-10', category: 'Toán · Vectơ', prompt: 'Cho hai vectơ a = (2; −1) và b = (3; 6). Tích vô hướng a · b bằng bao nhiêu?', choices: ['12', '0', '−6', '6'], correctIndex: 1 },
  { id: 'l10-4', levelId: 'lop-10', category: 'Toán · Tổ hợp', prompt: 'Giá trị của tổ hợp C(5, 2) (chọn 2 phần tử từ 5 phần tử) bằng bao nhiêu?', choices: ['20', '10', '15', '25'], correctIndex: 1 },
  { id: 'l10-5', levelId: 'lop-10', category: 'Toán · Hệ thức lượng', prompt: 'Tam giác ABC có a = 5, b = 8 và góc C = 60°. Theo định lý côsin, c² bằng bao nhiêu?', choices: ['49', '64', '89', '39'], correctIndex: 0 },
  { id: 'l10-6', levelId: 'lop-10', category: 'Toán · Tổ hợp', prompt: 'Có bao nhiêu cách xếp 4 học sinh thành một hàng ngang?', choices: ['16 cách', '24 cách', '12 cách', '8 cách'], correctIndex: 1 },
  { id: 'l10-7', levelId: 'lop-10', category: 'Toán · Tọa độ Oxy', prompt: 'Độ dài của vectơ u = (3; −4) trong mặt phẳng tọa độ Oxy là bao nhiêu?', choices: ['7', '5', '√7', '25'], correctIndex: 1 },
  { id: 'l10-8', levelId: 'lop-10', category: 'Toán · Đường tròn Oxy', prompt: 'Đường tròn (x − 2)² + (y + 3)² = 16 có tâm I và bán kính R là:', choices: ['I(−2; 3), R = 4', 'I(2; −3), R = 4', 'I(2; −3), R = 16', 'I(−2; −3), R = 4'], correctIndex: 1 },
  { id: 'l10-9', levelId: 'lop-10', category: 'Toán · Bất phương trình', prompt: 'Tập nghiệm của bất phương trình x² − 5x + 6 < 0 là khoảng nào?', choices: ['(−∞; 2) ∪ (3; +∞)', '(2; 3)', '[2; 3]', '(−3; −2)'], correctIndex: 1 },
  { id: 'l10-10', levelId: 'lop-10', category: 'Toán · Xác suất', prompt: 'Gieo một con xúc xắc cân đối 6 mặt một lần. Xác suất để xuất hiện mặt chẵn là:', choices: ['1/3', '1/2', '2/3', '1/6'], correctIndex: 1 },

  // ===================== LỚP 11 =====================
  { id: 'l11-1', levelId: 'lop-11', category: 'Toán · Đạo hàm', prompt: 'Đạo hàm của hàm số f(x) = x³ − 2x² + 5x − 1 là biểu thức nào?', choices: ['3x² − 4x + 5', '3x² − 2x + 5', 'x² − 4x + 5', '3x³ − 4x'], correctIndex: 0 },
  { id: 'l11-2', levelId: 'lop-11', category: 'Toán · Lượng giác', prompt: 'Công thức nhân đôi của sin(2x) là biểu thức nào?', choices: ['cos²x − sin²x', '2 sin(x) cos(x)', 'sin(x) + cos(x)', '1 − 2 sin²x'], correctIndex: 1 },
  { id: 'l11-3', levelId: 'lop-11', category: 'Toán · Cấp số cộng', prompt: 'Cho cấp số cộng có số hạng đầu u₁ = 3 và công sai d = 4. Số hạng u₅ bằng bao nhiêu?', choices: ['15', '19', '23', '17'], correctIndex: 1 },
  { id: 'l11-4', levelId: 'lop-11', category: 'Toán · Cấp số nhân', prompt: 'Cho cấp số nhân có u₁ = 2 và công bội q = 3. Số hạng u₄ bằng bao nhiêu?', choices: ['18', '54', '162', '24'], correctIndex: 1 },
  { id: 'l11-5', levelId: 'lop-11', category: 'Toán · Giới hạn', prompt: 'Giới hạn lim (x → 2) của (x² − 4) / (x − 2) bằng bao nhiêu?', choices: ['0', '2', '4', '+∞'], correctIndex: 2 },
  { id: 'l11-6', levelId: 'lop-11', category: 'Toán · Logarit', prompt: 'Giá trị của biểu thức log₂(32) bằng bao nhiêu?', choices: ['4', '5', '6', '16'], correctIndex: 1 },
  { id: 'l11-7', levelId: 'lop-11', category: 'Toán · Đạo hàm', prompt: 'Đạo hàm của hàm số y = sin(x) là hàm số nào?', choices: ['−cos(x)', 'cos(x)', '−sin(x)', 'tan(x)'], correctIndex: 1 },
  { id: 'l11-8', levelId: 'lop-11', category: 'Toán · Hàm số mũ', prompt: 'Nghiệm của phương trình 3^(2x − 1) = 27 là giá trị nào?', choices: ['x = 1', 'x = 2', 'x = 3', 'x = 4'], correctIndex: 1 },
  { id: 'l11-9', levelId: 'lop-11', category: 'Toán · Giới hạn dãy số', prompt: 'Giới hạn lim (n → +∞) của (3n + 1) / (n − 2) bằng bao nhiêu?', choices: ['1', '3', '0', '−1/2'], correctIndex: 1 },
  { id: 'l11-10', levelId: 'lop-11', category: 'Toán · Hình học không gian', prompt: 'Cho hình lập phương ABCD.A\'B\'C\'D\'. Góc giữa hai đường thẳng AB và C\'D\' bằng bao nhiêu độ?', choices: ['45°', '90°', '0°', '60°'], correctIndex: 2 },

  // ===================== LỚP 12 =====================
  { id: 'l12-1', levelId: 'lop-12', category: 'Toán · Tích phân', prompt: 'Giá trị của tích phân ∫₀² 3x² dx bằng bao nhiêu?', choices: ['4', '8', '12', '6'], correctIndex: 1 },
  { id: 'l12-2', levelId: 'lop-12', category: 'Toán · Nguyên hàm', prompt: 'Họ nguyên hàm của hàm số f(x) = e^(2x) là biểu thức nào?', choices: ['2e^(2x) + C', '(1/2)e^(2x) + C', 'e^(2x) + C', 'e^(x²) + C'], correctIndex: 1 },
  { id: 'l12-3', levelId: 'lop-12', category: 'Toán · Khảo sát hàm số', prompt: 'Tiệm cận ngang của đồ thị hàm số y = (2x + 1) / (x − 3) là đường thẳng nào?', choices: ['y = 3', 'y = 2', 'x = 3', 'y = −1/3'], correctIndex: 1 },
  { id: 'l12-4', levelId: 'lop-12', category: 'Toán · Tọa độ Oxyz', prompt: 'Trong không gian Oxyz, vectơ pháp tuyến của mặt phẳng 2x − y + 3z − 5 = 0 là:', choices: ['(2; 1; 3)', '(2; −1; 3)', '(−2; −1; 3)', '(2; −1; −5)'], correctIndex: 1 },
  { id: 'l12-5', levelId: 'lop-12', category: 'Toán · Cực trị', prompt: 'Hàm số y = x³ − 3x + 2 có bao nhiêu điểm cực trị?', choices: ['0', '1', '2', '3'], correctIndex: 2 },
  { id: 'l12-6', levelId: 'lop-12', category: 'Toán · Tọa độ Oxyz', prompt: 'Trong không gian Oxyz, mặt cầu x² + y² + z² − 2x + 4y − 6z + 5 = 0 có bán kính R bằng:', choices: ['R = 3', 'R = 4', 'R = 5', 'R = √5'], correctIndex: 0 },
  { id: 'l12-7', levelId: 'lop-12', category: 'Toán · Nguyên hàm', prompt: 'Họ nguyên hàm của hàm số f(x) = 1/x (với x ≠ 0) là biểu thức nào?', choices: ['−1/x² + C', 'ln|x| + C', 'e^x + C', 'x·ln|x| + C'], correctIndex: 1 },
  { id: 'l12-8', levelId: 'lop-12', category: 'Toán · Tích phân', prompt: 'Giá trị của tích phân ∫₀^(π/2) cos(x) dx bằng bao nhiêu?', choices: ['0', '1', '−1', 'π/2'], correctIndex: 1 },
  { id: 'l12-9', levelId: 'lop-12', category: 'Toán · Tọa độ Oxyz', prompt: 'Khoảng cách từ gốc tọa độ O(0; 0; 0) đến mặt phẳng (P): x + 2y − 2z + 9 = 0 là:', choices: ['2', '3', '9', '4,5'], correctIndex: 1 },
  { id: 'l12-10', levelId: 'lop-12', category: 'Toán · Xác suất có điều kiện', prompt: 'Biết P(A ∩ B) = 0,24 và P(B) = 0,6. Xác suất có điều kiện P(A|B) bằng bao nhiêu?', choices: ['0,36', '0,4', '0,144', '0,5'], correctIndex: 1 },

  // ===================== ĐẠI HỌC =====================
  { id: 'dh-1', levelId: 'dai-hoc', category: 'Toán · Đại số tuyến tính', prompt: 'Định thức det(A) của ma trận 2×2 có hàng một [3, 2] và hàng hai [1, 4] bằng bao nhiêu?', choices: ['14', '10', '12', '8'], correctIndex: 1 },
  { id: 'dh-2', levelId: 'dai-hoc', category: 'Toán · Giải tích cao cấp', prompt: 'Áp dụng quy tắc L\'Hôpital, giới hạn lim (x → 0) của sin(x) / x bằng bao nhiêu?', choices: ['0', '1', '∞', '1/2'], correctIndex: 1 },
  { id: 'dh-3', levelId: 'dai-hoc', category: 'Toán · Đại số tuyến tính', prompt: 'Tổng các giá trị riêng (eigenvalues) của một ma trận vuông A luôn bằng đại lượng nào của A?', choices: ['Định thức det(A)', 'Vết ma trận tr(A)', 'Hạng ma trận rank(A)', 'Chuẩn Frobenius'], correctIndex: 1 },
  { id: 'dh-4', levelId: 'dai-hoc', category: 'Toán · Giải tích cao cấp', prompt: 'Giá trị của tích phân suy rộng ∫₀^(+∞) e^(−x) dx bằng bao nhiêu?', choices: ['0', '1', 'e', 'Phân kỳ'], correctIndex: 1 },
  { id: 'dh-5', levelId: 'dai-hoc', category: 'Toán · Phương trình vi phân', prompt: 'Nghiệm tổng quát của phương trình vi phân cấp một y\' = 2y là hàm số nào?', choices: ['y = C·e^(2x)', 'y = 2x + C', 'y = C·x²', 'y = C·e^(−2x)'], correctIndex: 0 },
  { id: 'dh-6', levelId: 'dai-hoc', category: 'Toán · Xác suất thống kê', prompt: 'Với biến ngẫu nhiên X độc lập với Y, phương sai Var(X + Y) bằng biểu thức nào?', choices: ['Var(X) · Var(Y)', 'Var(X) + Var(Y)', 'Var(X) − Var(Y)', '√(Var(X) + Var(Y))'], correctIndex: 1 },
  { id: 'dh-7', levelId: 'dai-hoc', category: 'Toán · Chuỗi số', prompt: 'Chuỗi hình học ∑ (n = 0 → ∞) (1/2)ⁿ hội tụ về giá trị nào?', choices: ['1', '2', '1,5', 'Phân kỳ'], correctIndex: 1 },
  { id: 'dh-8', levelId: 'dai-hoc', category: 'Toán · Đại số tuyến tính', prompt: 'Ma trận vuông A khả nghịch (có ma trận nghịch đảo A⁻¹) khi và chỉ khi điều kiện nào đúng?', choices: ['tr(A) ≠ 0', 'det(A) ≠ 0', 'A là ma trận đối xứng', 'Các phần tử đường chéo khác 0'], correctIndex: 1 },
  { id: 'dh-9', levelId: 'dai-hoc', category: 'Toán · Toán rời rạc', prompt: 'Một đồ thị cây (tree) liên thông không chu trình có n đỉnh thì có đúng bao nhiêu cạnh?', choices: ['n cạnh', 'n − 1 cạnh', 'n + 1 cạnh', 'n(n − 1)/2 cạnh'], correctIndex: 1 },
  { id: 'dh-10', levelId: 'dai-hoc', category: 'Toán · Xác suất thống kê', prompt: 'Kỳ vọng toán học E[X] của biến ngẫu nhiên X tuân theo phân phối nhị thức B(n, p) bằng:', choices: ['n · p · (1 − p)', 'n · p', 'p / n', 'n + p'], correctIndex: 1 },
];

// 52 Verified Written (Tự luận) Mathematics Questions — 4 per grade across Lớp 1 → Đại học
const WRITTEN_MATH_QUESTIONS: QuizQuestion[] = [
  // LỚP 1
  { id: 'l1-tl1', levelId: 'lop-1', format: 'written', category: 'Toán · Số học', prompt: 'Tính nhanh kết quả của phép cộng: 12 + 7 = ?', acceptedAnswers: ['19'], displayAnswer: '19', hint: 'Nhập một số tự nhiên.' },
  { id: 'l1-tl2', levelId: 'lop-1', format: 'written', category: 'Toán · Số học', prompt: 'Tính hiệu: 45 − 15 = ?', acceptedAnswers: ['30'], displayAnswer: '30', hint: 'Nhập kết quả bằng số.' },
  { id: 'l1-tl3', levelId: 'lop-1', format: 'written', category: 'Toán · Có lời văn', prompt: 'Minh có 8 viên bi, mẹ cho thêm 6 viên bi. Hỏi Minh có tất cả bao nhiêu viên bi?', acceptedAnswers: ['14'], displayAnswer: '14', hint: 'Thực hiện phép cộng 8 + 6.' },
  { id: 'l1-tl4', levelId: 'lop-1', format: 'written', category: 'Toán · Số học', prompt: 'Số liền trước của số 50 là số nào?', acceptedAnswers: ['49'], displayAnswer: '49', hint: 'Lấy 50 trừ đi 1.' },

  // LỚP 2
  { id: 'l2-tl1', levelId: 'lop-2', format: 'written', category: 'Toán · Số học', prompt: 'Tính tổng: 37 + 46 = ?', acceptedAnswers: ['83'], displayAnswer: '83', hint: 'Cộng hàng đơn vị trước rồi nhớ sang hàng chục.' },
  { id: 'l2-tl2', levelId: 'lop-2', format: 'written', category: 'Toán · Nhân chia', prompt: 'Tính giá trị biểu thức: 4 × 8 + 10 = ?', acceptedAnswers: ['42'], displayAnswer: '42', hint: 'Thực hiện phép nhân trước, cộng sau.' },
  { id: 'l2-tl3', levelId: 'lop-2', format: 'written', category: 'Toán · Tìm x', prompt: 'Tìm số x thỏa mãn: x − 25 = 38', acceptedAnswers: ['63'], displayAnswer: '63', hint: 'Muốn tìm số bị trừ, ta lấy hiệu cộng số trừ.' },
  { id: 'l2-tl4', levelId: 'lop-2', format: 'written', category: 'Toán · Hình học', prompt: 'Tính chu vi hình tứ giác có 4 cạnh lần lượt là 5 cm, 7 cm, 8 cm và 10 cm (nhập số cm).', acceptedAnswers: ['30'], displayAnswer: '30 cm', hint: 'Cộng độ dài cả 4 cạnh lại.' },

  // LỚP 3
  { id: 'l3-tl1', levelId: 'lop-3', format: 'written', category: 'Toán · Biểu thức', prompt: 'Tính giá trị của biểu thức: 120 − 9 × 8 = ?', acceptedAnswers: ['48'], displayAnswer: '48', hint: 'Tính 9 × 8 trước rồi lấy 120 trừ đi.' },
  { id: 'l3-tl2', levelId: 'lop-3', format: 'written', category: 'Toán · Hình học', prompt: 'Một hình chữ nhật có chiều dài 15 cm, chiều rộng 8 cm. Chu vi hình chữ nhật là bao nhiêu cm?', acceptedAnswers: ['46'], displayAnswer: '46 cm', hint: 'Chu vi = (dài + rộng) × 2.' },
  { id: 'l3-tl3', levelId: 'lop-3', format: 'written', category: 'Toán · Tìm x', prompt: 'Tìm x biết: 6 × x = 78', acceptedAnswers: ['13'], displayAnswer: '13', hint: 'Lấy 78 chia cho 6.' },
  { id: 'l3-tl4', levelId: 'lop-3', format: 'written', category: 'Toán · Hình học', prompt: 'Diện tích hình vuông có cạnh dài 8 cm bằng bao nhiêu cm²?', acceptedAnswers: ['64'], displayAnswer: '64 cm²', hint: 'Diện tích hình vuông = cạnh × cạnh.' },

  // LỚP 4
  { id: 'l4-tl1', levelId: 'lop-4', format: 'written', category: 'Toán · Trung bình cộng', prompt: 'Tìm trung bình cộng của bốn số: 12, 18, 24 và 26.', acceptedAnswers: ['20'], displayAnswer: '20', hint: 'Lấy tổng 4 số chia cho 4.' },
  { id: 'l4-tl2', levelId: 'lop-4', format: 'written', category: 'Toán · Tổng - Hiệu', prompt: 'Tổng hai số là 70, hiệu hai số là 16. Tìm số bé.', acceptedAnswers: ['27'], displayAnswer: '27', hint: 'Số bé = (Tổng − Hiệu) : 2.' },
  { id: 'l4-tl3', levelId: 'lop-4', format: 'written', category: 'Toán · Phân số', prompt: 'Tính kết quả tối giản của phép cộng phân số: 1/3 + 1/6 = ?', acceptedAnswers: ['1/2', '0.5'], displayAnswer: '1/2', hint: 'Có thể nhập dạng phân số (vd: 1/2) hoặc số thập phân.' },
  { id: 'l4-tl4', levelId: 'lop-4', format: 'written', category: 'Toán · Hình học', prompt: 'Tính diện tích hình thoi có hai đường chéo dài 16 cm và 10 cm (nhập số cm²).', acceptedAnswers: ['80'], displayAnswer: '80 cm²', hint: 'Diện tích = tích hai đường chéo chia 2.' },

  // LỚP 5
  { id: 'l5-tl1', levelId: 'lop-5', format: 'written', category: 'Toán · Tỉ số phần trăm', prompt: 'Tính 15% của 200.', acceptedAnswers: ['30'], displayAnswer: '30', hint: 'Lấy 200 × 15 : 100.' },
  { id: 'l5-tl2', levelId: 'lop-5', format: 'written', category: 'Toán · Số thập phân', prompt: 'Tính giá trị phép tính: 12,5 × 0,4 = ?', acceptedAnswers: ['5'], displayAnswer: '5', hint: 'Chú ý vị trí dấu phẩy thập phân.' },
  { id: 'l5-tl3', levelId: 'lop-5', format: 'written', category: 'Toán · Chuyển động đều', prompt: 'Một người đi xe đạp với vận tốc 18 km/giờ trong 1,5 giờ. Quãng đường đi được là bao nhiêu km?', acceptedAnswers: ['27'], displayAnswer: '27 km', hint: 'Quãng đường S = v × t.' },
  { id: 'l5-tl4', levelId: 'lop-5', format: 'written', category: 'Toán · Hình học', prompt: 'Tính diện tích hình tam giác có độ dài đáy 15 cm và chiều cao 8 cm (nhập số cm²).', acceptedAnswers: ['60'], displayAnswer: '60 cm²', hint: 'S = (đáy × cao) : 2.' },

  // LỚP 6
  { id: 'l6-tl1', levelId: 'lop-6', format: 'written', category: 'Toán · Số nguyên', prompt: 'Tính giá trị biểu thức: (−24) + 39 − 15 = ?', acceptedAnswers: ['0'], displayAnswer: '0', hint: 'Cộng lần lượt từ trái sang phải.' },
  { id: 'l6-tl2', levelId: 'lop-6', format: 'written', category: 'Toán · Ước & Bội', prompt: 'Tìm ước chung lớn nhất ƯCLN(30, 45).', acceptedAnswers: ['15'], displayAnswer: '15', hint: 'Phân tích 30 và 45 ra thừa số nguyên tố.' },
  { id: 'l6-tl3', levelId: 'lop-6', format: 'written', category: 'Toán · Lũy thừa', prompt: 'Tính giá trị biểu thức: 3³ − 2⁴ = ?', acceptedAnswers: ['11'], displayAnswer: '11', hint: '3³ = 27 và 2⁴ = 16.' },
  { id: 'l6-tl4', levelId: 'lop-6', format: 'written', category: 'Toán · Tìm x', prompt: 'Tìm số nguyên x thỏa mãn: 2x + 7 = −5', acceptedAnswers: ['-6'], displayAnswer: 'x = −6', hint: 'Chuyển +7 sang vế phải thành −7.' },

  // LỚP 7
  { id: 'l7-tl1', levelId: 'lop-7', format: 'written', category: 'Toán · Tỉ lệ thức', prompt: 'Tìm x biết tỉ lệ thức: x / 12 = 3 / 4', acceptedAnswers: ['9'], displayAnswer: 'x = 9', hint: 'Nhân chéo: 4x = 36.' },
  { id: 'l7-tl2', levelId: 'lop-7', format: 'written', category: 'Toán · Hình học', prompt: 'Cho ΔABC có góc A = 55°, góc B = 65°. Tính số đo góc C (nhập số độ).', acceptedAnswers: ['60'], displayAnswer: '60°', hint: 'Tổng 3 góc trong tam giác bằng 180°.' },
  { id: 'l7-tl3', levelId: 'lop-7', format: 'written', category: 'Toán · Số hữu tỉ', prompt: 'Tính giá trị biểu thức: (−3/5) × (10/9) (nhập dạng phân số tối giản).', acceptedAnswers: ['-2/3'], displayAnswer: '−2/3', hint: 'Rút gọn chéo trước khi nhân, chú ý dấu âm.' },
  { id: 'l7-tl4', levelId: 'lop-7', format: 'written', category: 'Toán · Đa thức', prompt: 'Tính giá trị của đa thức P(x) = 2x² − 3x + 4 tại x = 2.', acceptedAnswers: ['6'], displayAnswer: '6', hint: 'Thay x = 2 vào biểu thức.' },

  // LỚP 8
  { id: 'l8-tl1', levelId: 'lop-8', format: 'written', category: 'Toán · Phương trình', prompt: 'Giải phương trình bậc nhất: 5x − 12 = 2x + 9. Tìm x.', acceptedAnswers: ['7'], displayAnswer: 'x = 7', hint: 'Chuyển các hạng tử chứa x về một vế.' },
  { id: 'l8-tl2', levelId: 'lop-8', format: 'written', category: 'Toán · Định lý Pythagore', prompt: 'Tam giác vuông có cạnh huyền 13 cm và một cạnh góc vuông 5 cm. Cạnh góc vuông còn lại dài bao nhiêu cm?', acceptedAnswers: ['12'], displayAnswer: '12 cm', hint: 'Áp dụng b² = c² − a².' },
  { id: 'l8-tl3', levelId: 'lop-8', format: 'written', category: 'Toán · Hằng đẳng thức', prompt: 'Tính nhanh giá trị biểu thức: 53² − 47² = ?', acceptedAnswers: ['600'], displayAnswer: '600', hint: 'Dùng hằng đẳng thức a² − b² = (a − b)(a + b).' },
  { id: 'l8-tl4', levelId: 'lop-8', format: 'written', category: 'Toán · Hàm số bậc nhất', prompt: 'Cho hàm số y = 4x − 3. Tính giá trị y khi x = 2,5.', acceptedAnswers: ['7'], displayAnswer: '7', hint: 'Tính 4 × 2,5 rồi trừ 3.' },

  // LỚP 9
  { id: 'l9-tl1', levelId: 'lop-9', format: 'written', category: 'Toán · Phương trình bậc hai', prompt: 'Theo hệ thức Vi-ét, tích hai nghiệm x₁·x₂ của phương trình 2x² − 9x + 10 = 0 là bao nhiêu?', acceptedAnswers: ['5'], displayAnswer: '5', hint: 'x₁·x₂ = c / a.' },
  { id: 'l9-tl2', levelId: 'lop-9', format: 'written', category: 'Toán · Căn thức', prompt: 'Tính giá trị của biểu thức: √49 + √81 − √16 = ?', acceptedAnswers: ['12'], displayAnswer: '12', hint: 'Tính từng căn bậc hai số học rồi cộng trừ.' },
  { id: 'l9-tl3', levelId: 'lop-9', format: 'written', category: 'Toán · Hệ phương trình', prompt: 'Giải hệ { 2x + y = 11 ; x − y = 4 }. Tìm giá trị của x.', acceptedAnswers: ['5'], displayAnswer: 'x = 5', hint: 'Cộng vế theo vế hai phương trình để khử y.' },
  { id: 'l9-tl4', levelId: 'lop-9', format: 'written', category: 'Toán · Đường tròn', prompt: 'Trong đường tròn (O), góc ở tâm chắn cung AB có số đo 110°. Góc nội tiếp cùng chắn cung AB bằng bao nhiêu độ?', acceptedAnswers: ['55'], displayAnswer: '55°', hint: 'Góc nội tiếp bằng nửa góc ở tâm cùng chắn một cung.' },

  // LỚP 10
  { id: 'l10-tl1', levelId: 'lop-10', format: 'written', category: 'Toán · Tổ hợp', prompt: 'Tính giá trị của tổ hợp C(6, 2).', acceptedAnswers: ['15'], displayAnswer: '15', hint: 'C(6, 2) = (6 × 5) / 2.' },
  { id: 'l10-tl2', levelId: 'lop-10', format: 'written', category: 'Toán · Vectơ', prompt: 'Cho hai vectơ u = (3; 4) và v = (2; −1). Tính tích vô hướng u · v.', acceptedAnswers: ['2'], displayAnswer: '2', hint: 'u · v = x₁x₂ + y₁y₂.' },
  { id: 'l10-tl3', levelId: 'lop-10', format: 'written', category: 'Toán · Hàm số bậc hai', prompt: 'Tìm giá trị nhỏ nhất của hàm số y = x² − 6x + 11 trên ℝ.', acceptedAnswers: ['2'], displayAnswer: '2', hint: 'Viết y = (x − 3)² + 2.' },
  { id: 'l10-tl4', levelId: 'lop-10', format: 'written', category: 'Toán · Tọa độ Oxy', prompt: 'Tính độ dài đoạn thẳng AB biết A(1; 2) và B(4; 6).', acceptedAnswers: ['5'], displayAnswer: '5', hint: 'AB = √((xB − xA)² + (yB − yA)²).' },

  // LỚP 11
  { id: 'l11-tl1', levelId: 'lop-11', format: 'written', category: 'Toán · Logarit', prompt: 'Tính giá trị biểu thức: log₃(81) + log₂(8) = ?', acceptedAnswers: ['7'], displayAnswer: '7', hint: '81 = 3⁴ và 8 = 2³.' },
  { id: 'l11-tl2', levelId: 'lop-11', format: 'written', category: 'Toán · Đạo hàm', prompt: 'Cho f(x) = x³ − 4x + 1. Tính giá trị đạo hàm f\'(2).', acceptedAnswers: ['8'], displayAnswer: '8', hint: 'f\'(x) = 3x² − 4, sau đó thay x = 2.' },
  { id: 'l11-tl3', levelId: 'lop-11', format: 'written', category: 'Toán · Cấp số cộng', prompt: 'Cho cấp số cộng có u₁ = 5 và công sai d = 3. Tính số hạng u₁₀.', acceptedAnswers: ['32'], displayAnswer: '32', hint: 'uₙ = u₁ + (n − 1)d.' },
  { id: 'l11-tl4', levelId: 'lop-11', format: 'written', category: 'Toán · Giới hạn', prompt: 'Tính giới hạn lim (x → 3) của (x² − 9) / (x − 3).', acceptedAnswers: ['6'], displayAnswer: '6', hint: 'Phân tích tử số thành (x − 3)(x + 3) rồi rút gọn.' },

  // LỚP 12
  { id: 'l12-tl1', levelId: 'lop-12', format: 'written', category: 'Toán · Tích phân', prompt: 'Tính giá trị tích phân xác định: ∫₀³ 2x dx = ?', acceptedAnswers: ['9'], displayAnswer: '9', hint: 'Nguyên hàm của 2x là x².' },
  { id: 'l12-tl2', levelId: 'lop-12', format: 'written', category: 'Toán · Cực trị', prompt: 'Tìm hoành độ điểm cực tiểu của hàm số y = x² − 8x + 5.', acceptedAnswers: ['4'], displayAnswer: 'x = 4', hint: 'Giải phương trình y\' = 2x − 8 = 0.' },
  { id: 'l12-tl3', levelId: 'lop-12', format: 'written', category: 'Toán · Tọa độ Oxyz', prompt: 'Trong không gian Oxyz, tính độ dài của vectơ a = (2; −3; 6).', acceptedAnswers: ['7'], displayAnswer: '7', hint: '|a| = √(2² + (−3)² + 6²).' },
  { id: 'l12-tl4', levelId: 'lop-12', format: 'written', category: 'Toán · Tích phân', prompt: 'Tính giá trị tích phân: ∫₁⁴ (1 / (2√x)) dx = ?', acceptedAnswers: ['1'], displayAnswer: '1', hint: 'Nguyên hàm của 1/(2√x) là √x.' },

  // ĐẠI HỌC
  { id: 'dh-tl1', levelId: 'dai-hoc', format: 'written', category: 'Toán · Đại số tuyến tính', prompt: 'Tính định thức det(A) của ma trận 2×2 có hàng một [5, 3] và hàng hai [2, 4].', acceptedAnswers: ['14'], displayAnswer: '14', hint: 'det(A) = a·d − b·c.' },
  { id: 'dh-tl2', levelId: 'dai-hoc', format: 'written', category: 'Toán · Đại số tuyến tính', prompt: 'Tính vết ma trận tr(A) của ma trận 3×3 có các phần tử đường chéo chính là 4, −1 và 7.', acceptedAnswers: ['10'], displayAnswer: '10', hint: 'Vết ma trận bằng tổng các phần tử trên đường chéo chính.' },
  { id: 'dh-tl3', levelId: 'dai-hoc', format: 'written', category: 'Toán · Giải tích cao cấp', prompt: 'Tính giới hạn lim (x → 0) của (e^(3x) − 1) / x.', acceptedAnswers: ['3'], displayAnswer: '3', hint: 'Áp dụng quy tắc L\'Hôpital.' },
  { id: 'dh-tl4', levelId: 'dai-hoc', format: 'written', category: 'Toán · Xác suất thống kê', prompt: 'Cho biến ngẫu nhiên X tuân theo phân phối nhị thức B(20; 0,3). Tính kỳ vọng E[X].', acceptedAnswers: ['6'], displayAnswer: '6', hint: 'E[X] = n · p.' },
];

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  ...RAW_MCQ_QUESTIONS.map((q) => ({ ...q, format: 'multiple-choice' as const })),
  ...WRITTEN_MATH_QUESTIONS,
];

export const QUESTION_BANK = QUIZ_QUESTIONS;

export function getQuestionsForLevel(levelId: EducationLevelId, format?: QuestionFormat): QuizQuestion[] {
  const list = QUIZ_QUESTIONS.filter(
    (q) => q.levelId === levelId && (format ? q.format === format : true)
  );
  if (list.length > 0) return list;
  return QUIZ_QUESTIONS.filter((q) => q.levelId === 'lop-1' && (format ? q.format === format : true));
}

const QUESTION_BY_ID = new Map<string, QuizQuestion>(QUIZ_QUESTIONS.map((q) => [q.id, q]));

export function pickNextQuestion(
  levelId: EducationLevelId,
  usedIds: string[],
  rngValue = Math.random(),
  preferredFormat?: QuestionFormat,
  seenPromptKeys?: Set<string>
): QuizQuestion {
  const format: QuestionFormat = preferredFormat ?? (rngValue < 0.7 ? 'multiple-choice' : 'written');

  // Build combined set of already-seen prompt signatures so duplicates are strictly impossible
  const combinedSeen = new Set<string>(seenPromptKeys ? Array.from(seenPromptKeys) : []);
  for (const id of usedIds) {
    const existing = QUESTION_BY_ID.get(id);
    if (existing) {
      combinedSeen.add(normalizePromptKey(existing.prompt));
    }
  }

  const levelPool = getQuestionsForLevel(levelId, format);
  const unusedCurated = levelPool.filter(
    (q) => !usedIds.includes(q.id) && !combinedSeen.has(normalizePromptKey(q.prompt))
  );

  // Mix unseen curated bank questions (~35% while available) with freshly generated procedural Math problems
  const clamped = Math.max(0, Math.min(0.999999, rngValue));
  const useCurated = unusedCurated.length > 0 && Math.random() < 0.35;

  let chosen: QuizQuestion;
  if (useCurated) {
    const idx = Math.floor(clamped * unusedCurated.length);
    chosen = unusedCurated[idx];
  } else {
    chosen = generateUniqueMathQuestion(levelId, format, combinedSeen, clamped);
  }

  if (seenPromptKeys) {
    seenPromptKeys.add(normalizePromptKey(chosen.prompt));
  }
  return chosen;
}
