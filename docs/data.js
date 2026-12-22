// 111、112、113、114、115 學年度入學 資料處理科 畢業學分表資料
// 來源：graduate.pdf 第 2 頁（並交叉核對第 1 頁各類學分加總）

const SEMESTERS = [
  { id: "y1s1", label: "高一上", grade: 1 },
  { id: "y1s2", label: "高一下", grade: 1 },
  { id: "y2s1", label: "高二上", grade: 2 },
  { id: "y2s2", label: "高二下", grade: 2 },
  { id: "y3s1", label: "高三上", grade: 3 },
  { id: "y3s2", label: "高三下", grade: 3 },
];

// 表格列群組（完全比照 PDF 第 2 頁）
const ROW_GROUPS = [
  {
    id: "m_gen",
    groupId: "ministry_req",
    groupLabel: "部定必修",
    subLabel: "一般\n科目",
    subName: "一般科目",
    isGroupStart: true,
    groupRowSpan: 3,
    isMinistryRequired: true,
    isRequired: true,
    isSpecialized: false,
    isPracticum: false,
    inCond3: false,
    subjects: {
      y1s1: [
        ["國語文", 3],
        ["英語文", 2],
        ["本土語文/手語", 1],
        ["數學", 3],
        ["歷史", 1],
        ["公民與社會", 1],
        ["音樂", 1],
        ["健康與護理", 1],
        ["體育", 2],
        ["全民國防教育", 1],
      ],
      y1s2: [
        ["國語文", 3],
        ["英語文", 2],
        ["本土語文/手語", 1],
        ["數學", 3],
        ["歷史", 1],
        ["公民與社會", 1],
        ["音樂", 1],
        ["健康與護理", 1],
        ["體育", 2],
        ["全民國防教育", 1],
      ],
      y2s1: [
        ["國語文", 3],
        ["英語文", 2],
        ["美術", 1],
        ["體育", 2],
      ],
      y2s2: [
        ["國語文", 3],
        ["英語文", 2],
        ["美術", 1],
        ["體育", 2],
      ],
      y3s1: [
        ["國語文", 2],
        ["英語文", 2],
        ["物理", 1],
        ["化學", 1],
        ["地理", 1],
        ["法律與生活", 1],
        ["資訊科技", 1],
        ["體育", 2],
      ],
      y3s2: [
        ["國語文", 2],
        ["英語文", 2],
        ["物理", 1],
        ["化學", 1],
        ["地理", 1],
        ["法律與生活", 1],
        ["資訊科技", 1],
        ["體育", 2],
      ],
    },
  },
  {
    id: "m_spec",
    groupId: "ministry_req",
    groupLabel: "部定必修",
    subLabel: "專業\n科目",
    subName: "專業科目",
    isGroupStart: false,
    isMinistryRequired: true,
    isRequired: true,
    isSpecialized: true,
    isPracticum: false,
    inCond3: true,
    cond3RowSpan: 2,
    subjects: {
      y1s1: [
        ["商業概論", 2],
        ["數位科技概論", 2],
        ["會計學", 3],
      ],
      y1s2: [
        ["商業概論", 2],
        ["數位科技概論", 2],
        ["會計學", 3],
      ],
      y2s1: [
        ["經濟學", 4],
        ["會計學", 2],
      ],
      y2s2: [
        ["經濟學", 4],
        ["會計學", 2],
      ],
      y3s1: [],
      y3s2: [],
    },
  },
  {
    id: "m_prac",
    groupId: "ministry_req",
    groupLabel: "部定必修",
    subLabel: "實習\n科目",
    subName: "實習科目",
    isGroupStart: false,
    isMinistryRequired: true,
    isRequired: true,
    isSpecialized: false,
    isPracticum: true,
    inCond3: true,
    subjects: {
      y1s1: [["程式語言與設計", 2]],
      y1s2: [["程式語言與設計", 2]],
      y2s1: [
        ["數位科技應用", 2],
        ["多媒體製作與應用", 3],
      ],
      y2s2: [
        ["數位科技應用", 2],
        ["多媒體製作與應用", 3],
      ],
      y3s1: [["資料庫應用", 2]],
      y3s2: [
        ["資料庫應用", 2],
        ["商業溝通", 2],
      ],
    },
  },
  {
    id: "s_req_gen",
    groupId: "school_req",
    groupLabel: "校訂必修",
    subLabel: "一般\n科目",
    subName: "一般科目",
    isGroupStart: true,
    groupRowSpan: 2,
    isMinistryRequired: false,
    isRequired: true,
    isSpecialized: false,
    isPracticum: false,
    inCond3: false,
    subjects: {
      y1s1: [
        ["國文閱讀指導", 1],
        ["英文閱讀指導", 2],
        ["數學實作", 1],
      ],
      y1s2: [
        ["國文閱讀指導", 1],
        ["英文閱讀指導", 2],
        ["數學實作", 1],
      ],
      y2s1: [
        ["國文作文指導", 1],
        ["英文會話", 2],
        ["數學", 3],
        ["數學實作", 1],
      ],
      y2s2: [
        ["國文作文指導", 1],
        ["英文會話", 2],
        ["數學", 3],
        ["數學實作", 1],
      ],
      y3s1: [],
      y3s2: [],
    },
  },
  {
    id: "s_req_prac",
    groupId: "school_req",
    groupLabel: "校訂必修",
    subLabel: "實習\n科目",
    subName: "實習科目",
    isGroupStart: false,
    isMinistryRequired: false,
    isRequired: true,
    isSpecialized: false,
    isPracticum: true,
    inCond3: true,
    cond3RowSpan: 1,
    subjects: {
      y1s1: [
        ["記帳實作", 2],
        ["文書處理", 1],
      ],
      y1s2: [
        ["記帳實作", 2],
        ["文書處理", 1],
      ],
      y2s1: [["創意實作入門", 2]],
      y2s2: [["專題實作", 2]],
      y3s1: [["會計實務分析", 4]],
      y3s2: [["會計實務分析", 4]],
    },
  },
  {
    id: "s_el_gen",
    groupId: "school_el",
    groupLabel: "校訂選修",
    subLabel: "一般\n科目",
    subName: "一般科目",
    isGroupStart: true,
    groupRowSpan: 2,
    isMinistryRequired: false,
    isRequired: false,
    isSpecialized: false,
    isPracticum: false,
    inCond3: false,
    subjects: {
      y1s1: [],
      y1s2: [],
      y2s1: [],
      y2s2: [],
      y3s1: [
        ["應用文", 2],
        ["英文文法", 2],
        ["數學進階", 4],
      ],
      y3s2: [
        ["應用文", 2],
        ["英文文法", 2],
        ["數學進階", 4],
      ],
    },
  },
  {
    id: "s_el_prac",
    groupId: "school_el",
    groupLabel: "校訂選修",
    subLabel: "實習\n科目",
    subName: "實習科目",
    isGroupStart: false,
    isMinistryRequired: false,
    isRequired: false,
    isSpecialized: false,
    isPracticum: true,
    inCond3: true,
    cond3RowSpan: 1,
    subjects: {
      y1s1: [],
      y1s2: [],
      y2s1: [
        ["會計實作", 2],
        ["多元選修", 2],
      ],
      y2s2: [
        ["會計實作", 2],
        ["多元選修", 2],
      ],
      y3s1: [
        ["經濟實務分析", 3],
        ["商業經營實務", 2],
        ["多元選修", 2],
      ],
      y3s2: [
        ["經濟實務分析", 3],
        ["多元選修", 2],
      ],
    },
  },
];

// 畢業門檻常數
const THRESHOLDS = {
  totalMin: 160,         // 條件 1：畢業及格學分數至少 160 學分
  ministryTotal: 116,    // 條件 2：部定必修總學分 116
  ministryPct: 85,       // 條件 2：至少 85% 及格
  ministryMin: Math.ceil(116 * 0.85), // 99 學分（98/116=84.48% 未達標，99/116=85.34% 達標）
  specPracTotalMin: 60,  // 條件 3a：專業 + 實習至少 60 學分及格
  pracMin: 45,           // 條件 3b：實習/實務科目至少 45 學分及格
  specPracStudyMin: 80,  // 條件 3 規定：至少修習 80 學分以上（本表合計 84 學分）
};

// 攤平建立完整科目清單與索引，方便計算與互動
const ALL_SUBJECTS = [];
const SUBJECT_BY_ID = new Map();
const SEMESTER_MAP = new Map(SEMESTERS.map((s, idx) => [s.id, { ...s, order: idx }]));

for (const row of ROW_GROUPS) {
  for (const sem of SEMESTERS) {
    const list = row.subjects[sem.id] || [];
    list.forEach(([name, credits], idx) => {
      const id = `${row.id}__${sem.id}__${idx}`;
      const subj = {
        id,
        name,
        credits,
        rowId: row.id,
        groupId: row.groupId,
        groupLabel: row.groupLabel,
        subName: row.subName,
        semId: sem.id,
        semLabel: sem.label,
        semOrder: SEMESTER_MAP.get(sem.id).order,
        grade: sem.grade,
        isMinistryRequired: row.isMinistryRequired,
        isRequired: row.isRequired,
        isSpecialized: row.isSpecialized,
        isPracticum: row.isPracticum,
        isSpecOrPrac: row.isSpecialized || row.isPracticum,
      };
      ALL_SUBJECTS.push(subj);
      SUBJECT_BY_ID.set(id, subj);
    });
  }
}

window.GRADUATE_DATA = {
  SEMESTERS,
  ROW_GROUPS,
  THRESHOLDS,
  ALL_SUBJECTS,
  SUBJECT_BY_ID,
};
