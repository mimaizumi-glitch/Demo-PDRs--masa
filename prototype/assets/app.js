/* Route Override Permissions — Discovery Prototype
 * Vanilla JS only. No build step, no external dependencies.
 * All data below is DEMO / PLACEHOLDER content for a clickable UI mock.
 * It is NOT connected to any real permission model or API.
 */
(function () {
  "use strict";

  /* ----------------------------------------------------------------
   * DEMO DATA — replace with the real permission model (ROBO-2756).
   * Roles carry a tier label (Could requirement: role hierarchy labels).
   * ---------------------------------------------------------------- */
  var ROLES = [
    { id: "admin", name: "Admin", tier: "L1", note: "組織全体の管理者" },
    { id: "fleet_manager", name: "Fleet Manager", tier: "L2", note: "フリート運用の責任者" },
    { id: "operator", name: "Operator", tier: "L3", note: "現場オペレーター" },
    { id: "viewer", name: "Viewer", tier: "L4", note: "閲覧のみ" }
  ];

  var OPERATIONS = [
    { id: "reassign", name: "ルート再割当", desc: "実行中ルートを別機体へ割り当て直す" },
    { id: "temp_override", name: "一時的な上書き", desc: "現在ルートを一時的に手動上書き" },
    { id: "clear_estop", name: "緊急停止の解除", desc: "E-Stop 後の再開を許可" },
    { id: "zone_override", name: "ゾーン境界の上書き", desc: "立入制限ゾーンの一時的な越境を許可" },
    { id: "schedule_override", name: "スケジュール上書き", desc: "予約スケジュールを手動変更" }
  ];

  // state: allow | approval | deny
  var MATRIX = {
    admin:          { reassign: "allow", temp_override: "allow", clear_estop: "allow",     zone_override: "allow",    schedule_override: "allow" },
    fleet_manager:  { reassign: "allow", temp_override: "allow", clear_estop: "approval",  zone_override: "allow",    schedule_override: "allow" },
    operator:       { reassign: "deny",  temp_override: "allow", clear_estop: "deny",      zone_override: "approval", schedule_override: "deny" },
    viewer:         { reassign: "deny",  temp_override: "deny",  clear_estop: "deny",      zone_override: "deny",     schedule_override: "deny" }
  };

  var CELL_ORDER = ["allow", "approval", "deny"];
  var CELL_LABEL = { allow: "許可", approval: "承認要", deny: "不可" };

  /* ---------------------------------------------------------------- */
  /* View router                                                       */
  /* ---------------------------------------------------------------- */
  var BREADCRUMB = {
    dashboard: "<b>Dashboard</b>",
    rop: "Access &amp; Permissions / <b>Route Override Permissions</b>",
    operator_roles: "Fleet Management / <b>Operator Roles</b>",
    operator_view: "Operator App / <b>My Permissions</b>"
  };

  function showView(id) {
    var views = document.querySelectorAll(".view");
    views.forEach(function (v) { v.classList.toggle("active", v.id === "view-" + id); });

    var navItems = document.querySelectorAll(".nav-item[data-view]");
    navItems.forEach(function (n) { n.classList.toggle("active", n.getAttribute("data-view") === id); });

    var bc = document.getElementById("breadcrumb");
    if (bc) bc.innerHTML = BREADCRUMB[id] || "<b>Admin Panel</b>";

    var content = document.querySelector(".main");
    if (content) content.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function bindNav() {
    document.body.addEventListener("click", function (e) {
      var el = e.target.closest("[data-view]");
      if (!el) return;
      e.preventDefault();
      showView(el.getAttribute("data-view"));
    });
  }

  /* ---------------------------------------------------------------- */
  /* Matrix rendering                                                  */
  /* ---------------------------------------------------------------- */
  function renderMatrix() {
    var thead = document.getElementById("matrix-head");
    var tbody = document.getElementById("matrix-body");
    if (!thead || !tbody) return;

    // header
    var hr = "<tr><th class='role'>ロール</th>";
    OPERATIONS.forEach(function (op) {
      hr += "<th title='" + op.desc + "'>" + op.name + "</th>";
    });
    hr += "</tr>";
    thead.innerHTML = hr;

    // body
    var rows = "";
    ROLES.forEach(function (role) {
      rows += "<tr>";
      rows += "<td class='role'><span class='tier'>" + role.tier + "</span>" + role.name +
              "<span class='role-meta'>" + role.note + "</span></td>";
      OPERATIONS.forEach(function (op) {
        var state = (MATRIX[role.id] && MATRIX[role.id][op.id]) || "deny";
        rows += "<td><button class='cell " + state + "' " +
                "data-role='" + role.id + "' data-op='" + op.id + "' " +
                "aria-label='" + role.name + " / " + op.name + ": " + CELL_LABEL[state] + "'>" +
                CELL_LABEL[state] + "</button></td>";
      });
      rows += "</tr>";
    });
    tbody.innerHTML = rows;
  }

  function bindMatrixToggle() {
    var tbody = document.getElementById("matrix-body");
    if (!tbody) return;
    tbody.addEventListener("click", function (e) {
      var btn = e.target.closest(".cell");
      if (!btn) return;
      var role = btn.getAttribute("data-role");
      var op = btn.getAttribute("data-op");
      var cur = MATRIX[role][op];
      var next = CELL_ORDER[(CELL_ORDER.indexOf(cur) + 1) % CELL_ORDER.length];
      MATRIX[role][op] = next;
      btn.className = "cell " + next;
      btn.textContent = CELL_LABEL[next];
      btn.setAttribute("aria-label",
        btn.getAttribute("aria-label").replace(/: .*$/, ": " + CELL_LABEL[next]));
    });
  }

  /* ---------------------------------------------------------------- */
  /* Onboarding checklist (Should)                                     */
  /* ---------------------------------------------------------------- */
  function bindChecklist() {
    var list = document.getElementById("checklist");
    if (!list) return;
    function refresh() {
      var boxes = list.querySelectorAll("input[type=checkbox]");
      var done = 0;
      boxes.forEach(function (b) {
        b.closest("li").classList.toggle("done", b.checked);
        if (b.checked) done++;
      });
      var pct = boxes.length ? Math.round((done / boxes.length) * 100) : 0;
      var bar = document.getElementById("progress-bar");
      var lbl = document.getElementById("progress-label");
      if (bar) bar.style.width = pct + "%";
      if (lbl) lbl.textContent = done + " / " + boxes.length + " 完了 (" + pct + "%)";
    }
    list.addEventListener("change", refresh);
    refresh();
  }

  /* ---------------------------------------------------------------- */
  document.addEventListener("DOMContentLoaded", function () {
    bindNav();
    renderMatrix();
    bindMatrixToggle();
    bindChecklist();
    showView("dashboard");
  });
})();
