// 111–115 學年度入學 資料處理科 畢業學分表 — 互動邏輯

(function () {
  "use strict";

  const { SEMESTERS, ROW_GROUPS, THRESHOLDS, ALL_SUBJECTS, SUBJECT_BY_ID } = window.GRADUATE_DATA;
  const STORAGE_KEY = "graduate_dp_passed_v1";

  // 狀態
  let passedIds = loadPassedState();
  let activeHighlight = null; // null | { condId, subjectIds: Set<string>, label: string }
  let activeModalCond = null; // "c1" | "c2" | "c3" | null
  let modalSortMode = "credits"; // "credits" | "semester"
  let modalC3Filter = "all"; // "all" | "prac" | "spec"

  // 滑鼠同欄拖曳連選狀態
  let dragState = null; // { semId: string, targetPassed: boolean }

  // DOM 參考
  const tbody = document.getElementById("credit-table-body");
  const creditTable = document.getElementById("credit-table");
  const overallStatusEl = document.getElementById("overall-status");
  const overallStatusText = document.getElementById("overall-status-text");
  const highlightBanner = document.getElementById("highlight-banner");
  const highlightBannerText = document.getElementById("highlight-banner-text");
  const clearHighlightBtn = document.getElementById("clear-highlight-btn");
  const mobileCondBar = document.getElementById("mobile-cond-bar");
  const summaryTableBody = document.getElementById("summary-table-body");

  const condModal = document.getElementById("cond-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalClose = document.getElementById("modal-close");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalHighlightBtn = document.getElementById("modal-highlight-btn");

  // ---------- Storage ----------
  function loadPassedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return new Set();
      const valid = new Set();
      for (const id of parsed) {
        if (SUBJECT_BY_ID.has(id)) valid.add(id);
      }
      return valid;
    } catch {
      return new Set();
    }
  }

  function savePassedState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...passedIds]));
    } catch {
      // Ignore storage errors (e.g. private mode quota)
    }
  }

  // ---------- Calculations ----------
  function computeStats() {
    let totalAll = 0;
    let passedAll = 0;
    let ministryTotal = 0;
    let ministryPassed = 0;
    let specTotal = 0;
    let specPassed = 0;
    let pracTotal = 0;
    let pracPassed = 0;
    let reqTotal = 0;
    let reqPassed = 0;
    let elTotal = 0;
    let elPassed = 0;

    const bySem = {};
    for (const s of SEMESTERS) {
      bySem[s.id] = { total: 0, passed: 0, count: 0, passedCount: 0 };
    }

    for (const subj of ALL_SUBJECTS) {
      const isPass = passedIds.has(subj.id);
      totalAll += subj.credits;
      bySem[subj.semId].total += subj.credits;
      bySem[subj.semId].count += 1;
      if (isPass) {
        passedAll += subj.credits;
        bySem[subj.semId].passed += subj.credits;
        bySem[subj.semId].passedCount += 1;
      }

      if (subj.isMinistryRequired) {
        ministryTotal += subj.credits;
        if (isPass) ministryPassed += subj.credits;
      }
      if (subj.isSpecialized) {
        specTotal += subj.credits;
        if (isPass) specPassed += subj.credits;
      }
      if (subj.isPracticum) {
        pracTotal += subj.credits;
        if (isPass) pracPassed += subj.credits;
      }
      if (subj.isRequired) {
        reqTotal += subj.credits;
        if (isPass) reqPassed += subj.credits;
      } else {
        elTotal += subj.credits;
        if (isPass) elPassed += subj.credits;
      }
    }

    const specPracTotal = specTotal + pracTotal;
    const specPracPassed = specPassed + pracPassed;

    const ministryPctExact = ministryTotal > 0 ? (ministryPassed / ministryTotal) * 100 : 0;
    const ministryPctFloor = Math.floor(ministryPctExact + 1e-9);

    const c1Pass = passedAll >= THRESHOLDS.totalMin;
    const c1Gap = Math.max(0, THRESHOLDS.totalMin - passedAll);

    const c2Pass = ministryPassed >= THRESHOLDS.ministryMin;
    const c2Gap = Math.max(0, THRESHOLDS.ministryMin - ministryPassed);

    const c3aPass = specPracPassed >= THRESHOLDS.specPracTotalMin;
    const c3aGap = Math.max(0, THRESHOLDS.specPracTotalMin - specPracPassed);

    const c3bPass = pracPassed >= THRESHOLDS.pracMin;
    const c3bGap = Math.max(0, THRESHOLDS.pracMin - pracPassed);

    const c3Pass = c3aPass && c3bPass;
    const allPass = c1Pass && c2Pass && c3Pass;

    return {
      totalAll,
      passedAll,
      ministryTotal,
      ministryPassed,
      ministryPctExact,
      ministryPctFloor,
      specTotal,
      specPassed,
      pracTotal,
      pracPassed,
      specPracTotal,
      specPracPassed,
      reqTotal,
      reqPassed,
      elTotal,
      elPassed,
      bySem,
      c1: { pass: c1Pass, gap: c1Gap, current: passedAll, target: THRESHOLDS.totalMin },
      c2: {
        pass: c2Pass,
        gap: c2Gap,
        current: ministryPassed,
        target: THRESHOLDS.ministryMin,
        total: ministryTotal,
        pctFloor: ministryPctFloor,
        pctExact: ministryPctExact,
      },
      c3: {
        pass: c3Pass,
        a: { pass: c3aPass, gap: c3aGap, current: specPracPassed, target: THRESHOLDS.specPracTotalMin },
        b: { pass: c3bPass, gap: c3bGap, current: pracPassed, target: THRESHOLDS.pracMin },
      },
      allPass,
    };
  }

  function getAllUnpassedForCondition(condId) {
    return ALL_SUBJECTS.filter((subj) => {
      if (passedIds.has(subj.id)) return false;
      if (condId === "c1") return true;
      if (condId === "c2") return subj.isMinistryRequired;
      if (condId === "c3") return subj.isSpecOrPrac;
      return false;
    });
  }

  function formatPct(passed, total) {
    if (!total) return "";
    return `${Math.floor((passed / total) * 100 + 1e-9)} %`;
  }

  // ---------- Table Rendering ----------
  function buildTableSkeleton() {
    // Header semester cells
    for (const sem of SEMESTERS) {
      const th = document.querySelector(`.th-sem[data-sem="${sem.id}"]`);
      if (!th) continue;
      th.innerHTML = `
        <button type="button" class="sem-header-btn" data-sem="${sem.id}" title="點擊整欄快速勾選 / 取消 ${sem.label}">
          <span class="sem-title-row">
            <span class="chk-box" data-sem-chk="${sem.id}" aria-hidden="true"></span>
            <span>${sem.label}</span>
          </span>
          <span class="sem-stats" data-sem-stats="${sem.id}">0 / 32</span>
        </button>
      `;
    }

    // Body rows
    let html = "";
    ROW_GROUPS.forEach((row, rowIndex) => {
      const trClass = row.isGroupStart ? "row-group-start" : "";
      html += `<tr class="${trClass}" data-row="${row.id}">`;

      // Left major category vertical cell
      if (row.groupRowSpan) {
        html += `
          <td class="td-group" rowspan="${row.groupRowSpan}">
            <button type="button" class="cat-toggle-btn" data-group="${row.groupId}" title="點擊快速切換所有「${row.groupLabel}」科目">
              <span class="vertical-text">${row.groupLabel}</span>
            </button>
          </td>
        `;
      }

      // Left sub-category cell
      const subLines = row.subLabel.split("\n").join("<br>");
      html += `
        <td class="td-sub">
          <button type="button" class="cat-toggle-btn" data-row-toggle="${row.id}" title="點擊快速切換「${row.groupLabel} - ${row.subName}」">
            <span class="sub-label">${subLines}</span>
          </button>
        </td>
      `;

      // 6 Semester subject cells
      for (const sem of SEMESTERS) {
        const list = row.subjects[sem.id] || [];
        if (list.length === 0) {
          html += `<td class="td-subjects is-empty"></td>`;
        } else {
          html += `<td class="td-subjects"><div class="subject-list">`;
          list.forEach(([name, credits], idx) => {
            const id = `${row.id}__${sem.id}__${idx}`;
            html += `
              <div
                class="subject-item"
                role="checkbox"
                aria-checked="false"
                aria-label="${sem.label} ${name} ${credits}學分"
                tabindex="0"
                data-subject-id="${id}"
                data-sem-id="${sem.id}"
              >
                <span class="chk-box" aria-hidden="true"></span>
                <span class="subject-text">
                  <span class="subject-name">${name}</span>
                  <span class="subject-credits">${credits}</span>
                </span>
              </div>
            `;
          });
          html += `</div></td>`;
        }
      }

      // Right-side Condition 1 (spans all 7 rows)
      if (rowIndex === 0) {
        html += `
          <td class="td-cond td-cond-c1" rowspan="7" data-cond="c1" id="cell-c1">
            <button type="button" class="cond-btn" data-cond="c1" title="點擊查看條件 1 差額與未通過科目">
              <span class="cond-title">條件 1.</span>
              <span class="cond-vertical">畢業及格學分數至少<span class="num-inline">160</span>學分</span>
              <span class="cond-mini-progress" id="mini-c1"></span>
              <span class="cond-badge" id="badge-c1"></span>
              <span class="cond-tap-hint no-print">點擊查看</span>
            </button>
          </td>
        `;
      }

      // Right-side Condition 2 (spans 部定必修 3 rows)
      if (rowIndex === 0) {
        html += `
          <td class="td-cond td-cond-c2" rowspan="3" data-cond="c2" id="cell-c2">
            <button type="button" class="cond-btn" data-cond="c2" title="點擊查看條件 2 差額與未通過科目">
              <span class="cond-title">條件 2.</span>
              <span class="cond-vertical">部定必修<span class="num-inline">116</span>學分至少<span class="num-inline">85%</span>及格</span>
              <span class="cond-mini-progress" id="mini-c2"></span>
              <span class="cond-badge" id="badge-c2"></span>
              <span class="cond-tap-hint no-print">點擊查看</span>
            </button>
          </td>
        `;
      } else if (rowIndex === 3) {
        html += `<td class="td-cond-empty" rowspan="4" aria-hidden="true"></td>`;
      }

      // Right-side Condition 3 (spans 部定專業+實習, 校訂必修實習, 校訂選修實習)
      if (row.id === "m_gen") {
        html += `<td class="td-cond-empty" aria-hidden="true"></td>`;
      } else if (row.id === "m_spec") {
        html += `
          <td class="td-cond td-cond-c3" rowspan="2" data-cond="c3" id="cell-c3-a">
            <button type="button" class="cond-btn" data-cond="c3" title="點擊查看條件 3 差額與未通過科目">
              <span class="cond-title">條件 3.</span>
              <span class="cond-mini-progress" data-mini-c3="true"></span>
              <span class="cond-badge" data-badge-c3="true"></span>
              <span class="cond-tap-hint no-print">點擊查看</span>
            </button>
          </td>
        `;
      } else if (row.id === "s_req_gen") {
        html += `<td class="td-cond-empty" aria-hidden="true"></td>`;
      } else if (row.id === "s_req_prac") {
        html += `
          <td class="td-cond td-cond-c3" data-cond="c3" id="cell-c3-b">
            <button type="button" class="cond-btn" data-cond="c3" title="點擊查看條件 3 差額與未通過科目">
              <span class="cond-title">條件 3.</span>
              <span class="cond-mini-progress" data-mini-c3="true"></span>
              <span class="cond-badge" data-badge-c3="true"></span>
              <span class="cond-tap-hint no-print">點擊查看</span>
            </button>
          </td>
        `;
      } else if (row.id === "s_el_gen") {
        html += `<td class="td-cond-empty" aria-hidden="true"></td>`;
      } else if (row.id === "s_el_prac") {
        html += `
          <td class="td-cond td-cond-c3" data-cond="c3" id="cell-c3-c">
            <button type="button" class="cond-btn" data-cond="c3" title="點擊查看條件 3 差額與未通過科目">
              <span class="cond-title">條件 3.</span>
              <span class="cond-mini-progress" data-mini-c3="true"></span>
              <span class="cond-badge" data-badge-c3="true"></span>
              <span class="cond-tap-hint no-print">點擊查看</span>
            </button>
          </td>
        `;
      }

      html += `</tr>`;
    });

    // Bottom 2 non-credit rows matching Page 2
    html += `
      <tr class="tr-activity is-first">
        <td colspan="8"><strong>彈性學習時間（每學期每週 1 節）：</strong>學生自主學習、選手培訓、充實/增廣、補強性教學、學校特色活動等 1 節</td>
        <td colspan="3" rowspan="2" class="tr-activity-end" aria-hidden="true"></td>
      </tr>
      <tr class="tr-activity">
        <td colspan="8"><strong>團體活動時間（每學期每週 2 節）：</strong>班級活動 1 節；社團活動、學生自治活動、學生服務學習活動、週會或講座等 1 節</td>
      </tr>
    `;

    tbody.innerHTML = html;
  }

  // ---------- UI Sync ----------
  function render() {
    const stats = computeStats();

    // Update each subject checkbox
    const subjEls = tbody.querySelectorAll(".subject-item");
    subjEls.forEach((el) => {
      const id = el.dataset.subjectId;
      const isPass = passedIds.has(id);
      el.classList.toggle("is-passed", isPass);
      el.setAttribute("aria-checked", isPass ? "true" : "false");
      const box = el.querySelector(".chk-box");
      box.classList.toggle("is-checked", isPass);

      const isHl = Boolean(activeHighlight && activeHighlight.subjectIds.has(id));
      el.classList.toggle("is-highlighted", isHl);
    });

    creditTable.classList.toggle("is-highlighting", Boolean(activeHighlight));

    // Update semester column headers
    for (const sem of SEMESTERS) {
      const s = stats.bySem[sem.id];
      const btn = document.querySelector(`.sem-header-btn[data-sem="${sem.id}"]`);
      const chk = document.querySelector(`[data-sem-chk="${sem.id}"]`);
      const txt = document.querySelector(`[data-sem-stats="${sem.id}"]`);
      if (!btn || !chk || !txt) continue;

      const allChecked = s.count > 0 && s.passedCount === s.count;
      const someChecked = s.passedCount > 0 && !allChecked;

      btn.classList.toggle("is-all", allChecked);
      btn.classList.toggle("is-partial", someChecked);
      chk.classList.toggle("is-checked", allChecked);
      chk.classList.toggle("is-indeterminate", someChecked);
      txt.textContent = `${s.passed} / ${s.total}`;
    }

    // Update grade quick-toggle buttons
    for (const grade of [1, 2, 3]) {
      const btn = document.querySelector(`.btn-chip[data-grade="${grade}"]`);
      if (!btn) continue;
      const gradeSubjs = ALL_SUBJECTS.filter((x) => x.grade === grade);
      const passedCount = gradeSubjs.filter((x) => passedIds.has(x.id)).length;
      const allDone = passedCount === gradeSubjs.length;
      const partial = passedCount > 0 && !allDone;
      btn.classList.toggle("is-active", allDone);
      btn.classList.toggle("is-partial", partial);
    }

    // Overall toolbar status
    overallStatusEl.classList.toggle("is-pass", stats.allPass);
    if (stats.allPass) {
      overallStatusText.textContent = `恭喜！全部畢業條件已達成（實得 ${stats.passedAll} / ${stats.totalAll} 學分）`;
    } else {
      const unmet = [];
      if (!stats.c1.pass) unmet.push("條件 1");
      if (!stats.c2.pass) unmet.push("條件 2");
      if (!stats.c3.pass) unmet.push("條件 3");
      overallStatusText.textContent = `尚差 ${unmet.join("、")}（實得 ${stats.passedAll} / ${stats.totalAll} 學分）`;
    }

    // Update Condition 1 cells & legend
    const c1Cell = document.getElementById("cell-c1");
    const miniC1 = document.getElementById("mini-c1");
    const badgeC1 = document.getElementById("badge-c1");
    c1Cell.classList.toggle("is-pass", stats.c1.pass);
    c1Cell.classList.toggle("is-fail", !stats.c1.pass);
    miniC1.textContent = `${stats.c1.current}/${stats.c1.target}`;
    badgeC1.textContent = stats.c1.pass ? "已達標" : `差 ${stats.c1.gap}`;

    // Update Condition 2 cells & legend
    const c2Cell = document.getElementById("cell-c2");
    const miniC2 = document.getElementById("mini-c2");
    const badgeC2 = document.getElementById("badge-c2");
    c2Cell.classList.toggle("is-pass", stats.c2.pass);
    c2Cell.classList.toggle("is-fail", !stats.c2.pass);
    miniC2.textContent = `${stats.c2.pctFloor}%`;
    badgeC2.textContent = stats.c2.pass ? "已達標" : `差 ${stats.c2.gap}`;

    // Update Condition 3 cells (all 3 merged blocks share status)
    document.querySelectorAll(".td-cond-c3").forEach((cell) => {
      cell.classList.toggle("is-pass", stats.c3.pass);
      cell.classList.toggle("is-fail", !stats.c3.pass);
    });
    document.querySelectorAll("[data-mini-c3]").forEach((el) => {
      el.innerHTML = `專+實<br>${stats.c3.a.current}/${stats.c3.a.target}<br>實習<br>${stats.c3.b.current}/${stats.c3.b.target}`;
    });
    document.querySelectorAll("[data-badge-c3]").forEach((el) => {
      if (stats.c3.pass) {
        el.textContent = "已達標";
      } else if (!stats.c3.a.pass && !stats.c3.b.pass) {
        el.textContent = `未達標`;
      } else if (!stats.c3.a.pass) {
        el.textContent = `差專實${stats.c3.a.gap}`;
      } else {
        el.textContent = `差實習${stats.c3.b.gap}`;
      }
    });

    // Bottom legend rows
    updateLegendRow("c1", stats.c1.pass, `${stats.c1.current} / ${stats.c1.target} 學分`, stats.c1.pass ? "已達標" : `尚差 ${stats.c1.gap} 學分`);
    updateLegendRow(
      "c2",
      stats.c2.pass,
      `${stats.c2.current} / ${stats.c2.total} 學分（${stats.c2.pctFloor}%）`,
      stats.c2.pass ? "已達標" : `尚差 ${stats.c2.gap} 學分`
    );
    const c3StatusText = stats.c3.pass
      ? "已達標"
      : [
          !stats.c3.a.pass ? `專+實差 ${stats.c3.a.gap}` : "",
          !stats.c3.b.pass ? `實習差 ${stats.c3.b.gap}` : "",
        ]
          .filter(Boolean)
          .join("、");
    updateLegendRow(
      "c3",
      stats.c3.pass,
      `專+實 ${stats.c3.a.current}/${stats.c3.a.target}｜實習 ${stats.c3.b.current}/${stats.c3.b.target}`,
      c3StatusText
    );

    // Mobile condition pills
    mobileCondBar.innerHTML = `
      <button type="button" class="mobile-cond-pill ${stats.c1.pass ? "is-pass" : "is-fail"}" data-cond="c1">
        <strong>條件 1（總學分 ≥160）</strong>
        <span>${stats.c1.current} / 160｜${stats.c1.pass ? "已達標" : `尚差 ${stats.c1.gap} 學分`}</span>
      </button>
      <button type="button" class="mobile-cond-pill ${stats.c2.pass ? "is-pass" : "is-fail"}" data-cond="c2">
        <strong>條件 2（部定必修 ≥85%）</strong>
        <span>${stats.c2.current} / 116（${stats.c2.pctFloor}%）｜${stats.c2.pass ? "已達標" : `尚差 ${stats.c2.gap}`}</span>
      </button>
      <button type="button" class="mobile-cond-pill ${stats.c3.pass ? "is-pass" : "is-fail"}" data-cond="c3">
        <strong>條件 3（專+實≥60、實習≥45）</strong>
        <span>${stats.c3.a.current}/60、${stats.c3.b.current}/45｜${c3StatusText}</span>
      </button>
    `;

    // Page 1 style summary table
    const summaryRows = [
      { label: "部定科目", total: stats.ministryTotal, passed: stats.ministryPassed, pct: formatPct(stats.ministryPassed, stats.ministryTotal), check: stats.c2.pass },
      { label: "專業科目", total: stats.specTotal, passed: stats.specPassed, pct: formatPct(stats.specPassed, stats.specTotal), check: null },
      { label: "實習科目", total: stats.pracTotal, passed: stats.pracPassed, pct: formatPct(stats.pracPassed, stats.pracTotal), check: stats.c3.b.pass },
      { label: "專業+實習", total: stats.specPracTotal, passed: stats.specPracPassed, pct: formatPct(stats.specPracPassed, stats.specPracTotal), check: stats.c3.a.pass },
      { label: "必　　修", total: stats.reqTotal, passed: stats.reqPassed, pct: formatPct(stats.reqPassed, stats.reqTotal), check: null },
      { label: "選　　修", total: stats.elTotal, passed: stats.elPassed, pct: formatPct(stats.elPassed, stats.elTotal), check: null },
      { label: "合　　計", total: stats.totalAll, passed: stats.passedAll, pct: formatPct(stats.passedAll, stats.totalAll), check: stats.c1.pass, isTotal: true },
    ];

    summaryTableBody.innerHTML = summaryRows
      .map((r) => {
        const cls = [
          r.isTotal ? "is-total" : "",
          r.check === true ? "is-met" : r.check === false ? "is-unmet" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return `
          <tr class="${cls}">
            <th>${r.label}</th>
            <td>${r.total}</td>
            <td class="summary-highlight">${r.passed}</td>
            <td class="${r.label === "部定科目" ? "summary-highlight" : ""}">${r.pct}</td>
          </tr>
        `;
      })
      .join("");

    // Refresh modal if open
    if (activeModalCond && !condModal.hidden) {
      renderModalContent(activeModalCond, stats);
    }

    // Refresh highlight banner if active
    if (activeHighlight) {
      const remaining = getAllUnpassedForCondition(activeHighlight.condId);
      activeHighlight.subjectIds = new Set(remaining.map((s) => s.id));
      if (remaining.length === 0) {
        clearHighlight();
      } else {
        highlightBanner.hidden = false;
        const condName = activeHighlight.condId === "c1" ? "條件 1" : activeHighlight.condId === "c2" ? "條件 2" : "條件 3";
        highlightBannerText.textContent = `正在高亮可提升「${condName}」的未通過科目（共 ${remaining.length} 科）`;
      }
    }
  }

  function updateLegendRow(condId, isPass, metric, pillText) {
    const row = document.getElementById(`legend-${condId}`);
    const status = document.getElementById(`legend-status-${condId}`);
    if (!row || !status) return;
    row.classList.toggle("is-pass", isPass);
    row.classList.toggle("is-fail", !isPass);
    status.innerHTML = `
      <span>${metric}</span>
      <span class="legend-pill ${isPass ? "is-pass" : "is-fail"}">${pillText}</span>
    `;
  }

  // ---------- Highlighting ----------
  function setHighlightForCondition(condId) {
    const list = getAllUnpassedForCondition(condId);
    if (list.length === 0) {
      clearHighlight();
      return;
    }
    activeHighlight = {
      condId,
      subjectIds: new Set(list.map((s) => s.id)),
    };
    highlightBanner.hidden = false;
    render();
  }

  function clearHighlight() {
    activeHighlight = null;
    highlightBanner.hidden = true;
    creditTable.classList.remove("is-highlighting");
    tbody.querySelectorAll(".subject-item.is-highlighted").forEach((el) => el.classList.remove("is-highlighted"));
  }

  // ---------- Modal ----------
  function openConditionModal(condId) {
    activeModalCond = condId;
    modalC3Filter = "all";
    const stats = computeStats();
    renderModalContent(condId, stats);
    condModal.hidden = false;
    document.body.style.overflow = "hidden";
    modalClose.focus();
  }

  function closeModal() {
    condModal.hidden = true;
    activeModalCond = null;
    document.body.style.overflow = "";
  }

  function renderProgressCard({ title, current, target, unit, pass, extra }) {
    const pct = target > 0 ? Math.min(100, (current / target) * 100) : 100;
    const gap = Math.max(0, target - current);
    return `
      <div class="progress-card ${pass ? "is-pass" : "is-fail"}">
        <div class="progress-head">
          <span class="progress-title">${title}</span>
          <span class="progress-value">${current} / ${target} ${unit}（${pass ? "已達標" : `尚差 ${gap} ${unit}`}）</span>
        </div>
        <div class="progress-bar-track" role="progressbar" aria-valuenow="${current}" aria-valuemin="0" aria-valuemax="${target}">
          <div class="progress-bar-fill" style="width: ${pct.toFixed(1)}%"></div>
        </div>
        ${extra ? `<div class="progress-sub">${extra}</div>` : ""}
      </div>
    `;
  }

  function renderModalContent(condId, stats) {
    let cardsHtml = "";
    let sectionTitle = "";
    let filterControls = "";
    let noteText = "";

    if (condId === "c1") {
      modalEyebrow.textContent = "畢業學分條件 1";
      modalTitle.textContent = "畢業及格學分數至少 160 學分";
      cardsHtml = renderProgressCard({
        title: "總及格學分",
        current: stats.c1.current,
        target: stats.c1.target,
        unit: "學分",
        pass: stats.c1.pass,
        extra: `本表應修總計 ${stats.totalAll} 學分，目前通過率 ${formatPct(stats.passedAll, stats.totalAll)}。`,
      });
      sectionTitle = stats.c1.pass
        ? "已達成條件 1！以下為其餘尚未勾選通過的科目（可作為保險學分）："
        : "以下尚未通過的科目，每通過一科都能直接讓條件 1 更接近達標：";
      noteText = "提示：優先補過同時帶有「條件 2」或「條件 3」標籤的科目，可以一次推進多項畢業門檻。";
    } else if (condId === "c2") {
      modalEyebrow.textContent = "畢業學分條件 2";
      modalTitle.textContent = "部定必修 116 學分均須修習，至少 85% 及格";
      cardsHtml = renderProgressCard({
        title: "部定必修及格學分",
        current: stats.c2.current,
        target: stats.c2.target,
        unit: "學分",
        pass: stats.c2.pass,
        extra: `目前通過率 ${stats.c2.pctExact.toFixed(1)}%（門檻 85% = 98.6 學分，實際需至少取得 99 學分；本表部定必修共 ${stats.c2.total} 學分）。`,
      });
      sectionTitle = stats.c2.pass
        ? "已達成條件 2！以下為其他尚未通過的部定必修科目："
        : "以下為尚未通過的「部定必修」科目（勾選後立即提升 85% 比例）：";
      noteText = "提示：部定必修中的「專業科目」與「實習科目」會同時推進條件 1、2、3！";
    } else {
      modalEyebrow.textContent = "畢業學分條件 3";
      modalTitle.textContent = "專業+實習至少 60 學分，且含實習/實務至少 45 學分";
      cardsHtml =
        renderProgressCard({
          title: "子條件 3a：專業科目 + 實習/實務科目",
          current: stats.c3.a.current,
          target: stats.c3.a.target,
          unit: "學分",
          pass: stats.c3.a.pass,
          extra: `本表專業（${stats.specTotal}）+ 實習/實務（${stats.pracTotal}）共 ${stats.specPracTotal} 學分（符合修習 ≥ 80 學分規定）。`,
        }) +
        renderProgressCard({
          title: "子條件 3b：實習 / 實務科目",
          current: stats.c3.b.current,
          target: stats.c3.b.target,
          unit: "學分",
          pass: stats.c3.b.pass,
          extra: `實習/實務科目同時計入「3a 專業+實習」與「3b 實習/實務」，雙重加速達標。`,
        });

      sectionTitle = stats.c3.pass
        ? "已達成條件 3 兩項門檻！以下為其他尚未通過的專業/實習科目："
        : !stats.c3.b.pass && stats.c3.a.pass
        ? "「專業+實習」已達標，但「實習/實務」尚缺學分！請優先補過下列實習/實務科目："
        : "以下尚未通過的專業與實習/實務科目，可讓條件 3 更接近達標：";

      filterControls = `
        <div class="control-group">
          <button type="button" class="btn-chip ${modalC3Filter === "all" ? "btn-chip-primary" : ""}" data-c3-filter="all">全部</button>
          <button type="button" class="btn-chip ${modalC3Filter === "prac" ? "btn-chip-primary" : ""}" data-c3-filter="prac">實習/實務（雙重加分）</button>
          <button type="button" class="btn-chip ${modalC3Filter === "spec" ? "btn-chip-primary" : ""}" data-c3-filter="spec">僅專業科目</button>
        </div>
      `;
      noteText = "提示：橘色左框標示的科目為「實習/實務」，每 1 學分可同時推進「專+實 (60)」與「實習/實務 (45)」兩項子門檻。";
    }

    // Build subject list
    const list = condId === "c3" && modalC3Filter !== "all"
      ? ALL_SUBJECTS.filter((s) => !passedIds.has(s.id) && (modalC3Filter === "prac" ? s.isPracticum : s.isSpecialized))
      : getAllUnpassedForCondition(condId);

    // Sort: prioritize dual-help subjects in c3 when prac is unmet, then credits desc or semester asc
    list.sort((a, b) => {
      if (condId === "c3" && !stats.c3.b.pass && modalC3Filter === "all") {
        if (a.isPracticum !== b.isPracticum) return a.isPracticum ? -1 : 1;
      }
      if (modalSortMode === "credits") {
        if (b.credits !== a.credits) return b.credits - a.credits;
        return a.semOrder - b.semOrder;
      } else {
        if (a.semOrder !== b.semOrder) return a.semOrder - b.semOrder;
        return b.credits - a.credits;
      }
    });

    const controlsHtml = `
      <div class="modal-controls">
        ${filterControls || `<span></span>`}
        <div class="control-group">
          <span style="font-size:0.78rem;color:#64748b;font-weight:700;">排序：</span>
          <button type="button" class="btn-chip ${modalSortMode === "credits" ? "btn-chip-primary" : ""}" data-sort="credits">學分高→低</button>
          <button type="button" class="btn-chip ${modalSortMode === "semester" ? "btn-chip-primary" : ""}" data-sort="semester">依學期</button>
        </div>
      </div>
    `;

    let listHtml = "";
    if (list.length === 0) {
      listHtml = `<div class="modal-empty">太棒了！此分類下所有科目皆已通過 🎉</div>`;
    } else {
      listHtml = `<div class="modal-subject-list">`;
      for (const subj of list) {
        const isDualBoost =
          (condId === "c3" && subj.isPracticum && !stats.c3.b.pass) ||
          (condId === "c1" && subj.isMinistryRequired && subj.isPracticum) ||
          (condId === "c2" && subj.isPracticum);

        const tags = [];
        tags.push(`<span class="tag">${subj.groupLabel}・${subj.subName}</span>`);
        if (subj.isMinistryRequired && condId !== "c2") {
          tags.push(`<span class="tag tag-c2">也計入條件 2（部定必修）</span>`);
        }
        if (subj.isPracticum) {
          tags.push(`<span class="tag tag-dual">實習/實務（雙重計入專+實與實習）</span>`);
        } else if (subj.isSpecialized) {
          tags.push(`<span class="tag tag-c3">計入條件 3（專業）</span>`);
        }

        // Extra impact hint
        const gainParts = [];
        if (condId === "c1") {
          const pct = Math.min(100, (subj.credits / Math.max(1, stats.c1.gap || 1)) * 100);
          if (!stats.c1.pass) gainParts.push(`補 ${subj.credits} 學分（填補差額 ${pct.toFixed(0)}%）`);
        } else if (condId === "c2") {
          if (!stats.c2.pass) gainParts.push(`+${((subj.credits / stats.c2.total) * 100).toFixed(1)}%`);
        } else if (condId === "c3") {
          if (!stats.c3.a.pass || !stats.c3.b.pass) {
            gainParts.push(subj.isPracticum ? `兩項各 +${subj.credits}` : `專+實 +${subj.credits}`);
          }
        }

        listHtml += `
          <div class="modal-subject-row ${isDualBoost ? "is-boost" : ""}">
            <div class="modal-subject-info">
              <div class="modal-subject-main">
                <span class="modal-subject-sem">${subj.semLabel}</span>
                <span class="modal-subject-name">${subj.name}</span>
                <span class="modal-subject-credits">${subj.credits} 學分</span>
                ${gainParts.length ? `<span style="font-size:0.74rem;font-weight:700;color:#b45309;">${gainParts.join("｜")}</span>` : ""}
              </div>
              <div class="modal-tags">${tags.join("")}</div>
            </div>
            <button type="button" class="btn-chip btn-chip-primary" data-modal-pass="${subj.id}">勾選通過</button>
          </div>
        `;
      }
      listHtml += `</div>`;
    }

    const totalUnpassedAll = getAllUnpassedForCondition(condId).length;
    modalHighlightBtn.hidden = totalUnpassedAll === 0;
    modalHighlightBtn.dataset.cond = condId;

    modalBody.innerHTML = `
      ${cardsHtml}
      ${controlsHtml}
      <h3 class="modal-section-title">${sectionTitle}（共 ${list.length} 科）</h3>
      ${listHtml}
      <p class="modal-note">${noteText}</p>
    `;
  }

  // ---------- Toggle Helpers ----------
  function toggleSubject(id, forceValue) {
    if (!SUBJECT_BY_ID.has(id)) return;
    const next = typeof forceValue === "boolean" ? forceValue : !passedIds.has(id);
    if (next) {
      passedIds.add(id);
    } else {
      passedIds.delete(id);
    }
    savePassedState();
    render();
  }

  function toggleSubjectsGroup(list) {
    if (!list.length) return;
    const allPassed = list.every((s) => passedIds.has(s.id));
    if (allPassed) {
      list.forEach((s) => passedIds.delete(s.id));
    } else {
      list.forEach((s) => passedIds.add(s.id));
    }
    savePassedState();
    render();
  }

  // ---------- Events ----------
  function bindEvents() {
    // Subject click & keyboard + mouse column drag-paint
    tbody.addEventListener("pointerdown", (e) => {
      const item = e.target.closest(".subject-item");
      if (!item) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      const id = item.dataset.subjectId;
      const semId = item.dataset.semId;
      const nextVal = !passedIds.has(id);

      if (e.pointerType === "mouse") {
        e.preventDefault();
        item.dataset.handledPointer = "1";
        setTimeout(() => delete item.dataset.handledPointer, 200);
        dragState = { semId, targetPassed: nextVal };
        toggleSubject(id, nextVal);
      }
    });

    // Touch / click fallback for non-mouse pointers
    tbody.addEventListener("click", (e) => {
      const condBtn = e.target.closest("[data-cond]");
      if (condBtn) {
        openConditionModal(condBtn.dataset.cond);
        return;
      }

      const groupBtn = e.target.closest("[data-group]");
      if (groupBtn) {
        const gId = groupBtn.dataset.group;
        toggleSubjectsGroup(ALL_SUBJECTS.filter((s) => s.groupId === gId));
        return;
      }

      const rowBtn = e.target.closest("[data-row-toggle]");
      if (rowBtn) {
        const rId = rowBtn.dataset.rowToggle;
        toggleSubjectsGroup(ALL_SUBJECTS.filter((s) => s.rowId === rId));
        return;
      }

      const item = e.target.closest(".subject-item");
      if (item && !item.dataset.handledPointer) {
        toggleSubject(item.dataset.subjectId);
      }
      if (item) {
        delete item.dataset.handledPointer;
      }
    });

    tbody.addEventListener("pointerover", (e) => {
      // Hover synchronization across all 3 條件 3 blocks
      const condCell = e.target.closest(".td-cond");
      if (condCell && condCell.dataset.cond) {
        const cid = condCell.dataset.cond;
        document.querySelectorAll(`.td-cond[data-cond="${cid}"]`).forEach((c) => c.classList.add("is-hovered"));
      }

      // Column drag-paint
      if (!dragState) return;
      const item = e.target.closest(".subject-item");
      if (!item) return;
      if (item.dataset.semId !== dragState.semId) return;
      if (passedIds.has(item.dataset.subjectId) !== dragState.targetPassed) {
        toggleSubject(item.dataset.subjectId, dragState.targetPassed);
      }
    });

    tbody.addEventListener("pointerout", (e) => {
      const condCell = e.target.closest(".td-cond");
      if (condCell && condCell.dataset.cond) {
        const cid = condCell.dataset.cond;
        document.querySelectorAll(`.td-cond[data-cond="${cid}"]`).forEach((c) => c.classList.remove("is-hovered"));
      }
    });

    // Clear drag state when mouse button releases anywhere
    window.addEventListener("pointerup", () => {
      dragState = null;
    });

    tbody.addEventListener("keydown", (e) => {
      const item = e.target.closest(".subject-item");
      if (!item) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        toggleSubject(item.dataset.subjectId);
      }
    });

    // Semester header column fast-click
    document.querySelector("thead").addEventListener("click", (e) => {
      const btn = e.target.closest(".sem-header-btn");
      if (!btn) return;
      const semId = btn.dataset.sem;
      toggleSubjectsGroup(ALL_SUBJECTS.filter((s) => s.semId === semId));
    });

    // Bottom legend rows & mobile pills
    document.querySelector(".conditions-legend").addEventListener("click", (e) => {
      const row = e.target.closest("[data-cond]");
      if (row) openConditionModal(row.dataset.cond);
    });

    mobileCondBar.addEventListener("click", (e) => {
      const pill = e.target.closest("[data-cond]");
      if (pill) openConditionModal(pill.dataset.cond);
    });

    // Toolbar actions
    document.querySelector(".toolbar").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === "toggle-grade") {
        const g = Number(btn.dataset.grade);
        toggleSubjectsGroup(ALL_SUBJECTS.filter((s) => s.grade === g));
      } else if (action === "select-all") {
        ALL_SUBJECTS.forEach((s) => passedIds.add(s.id));
        savePassedState();
        render();
      } else if (action === "clear-all") {
        if (passedIds.size === 0) return;
        passedIds.clear();
        clearHighlight();
        savePassedState();
        render();
      } else if (action === "print") {
        window.print();
      }
    });

    // Clear highlight banner
    clearHighlightBtn.addEventListener("click", clearHighlight);

    // Modal events
    modalClose.addEventListener("click", closeModal);
    modalCloseBtn.addEventListener("click", closeModal);
    condModal.addEventListener("click", (e) => {
      if (e.target === condModal) closeModal();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !condModal.hidden) closeModal();
    });

    modalHighlightBtn.addEventListener("click", () => {
      const condId = modalHighlightBtn.dataset.cond;
      closeModal();
      setHighlightForCondition(condId);
    });

    modalBody.addEventListener("click", (e) => {
      const passBtn = e.target.closest("[data-modal-pass]");
      if (passBtn) {
        toggleSubject(passBtn.dataset.modalPass, true);
        return;
      }
      const sortBtn = e.target.closest("[data-sort]");
      if (sortBtn) {
        modalSortMode = sortBtn.dataset.sort;
        renderModalContent(activeModalCond, computeStats());
        return;
      }
      const filterBtn = e.target.closest("[data-c3-filter]");
      if (filterBtn) {
        modalC3Filter = filterBtn.dataset.c3Filter;
        renderModalContent(activeModalCond, computeStats());
      }
    });
  }

  // ---------- Init ----------
  buildTableSkeleton();
  bindEvents();
  render();
})();
