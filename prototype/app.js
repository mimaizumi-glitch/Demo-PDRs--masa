/**
 * FleetOps — Command Queue Status (Prototype)
 *
 * Self-contained, backend-free prototype that simulates the lifecycle of route
 * override commands so warehouse operators get clear feedback after sending.
 *
 * State lifecycle: Queued -> Processing -> Confirmed | Failed
 *
 * PRD requirements covered:
 *  - Must: status display (Queued / Processing / Confirmed / Failed)
 *  - Must: immediate receipt feedback on send
 *  - Must: conflict / duplicate warning for the same robot within a short window
 *  - Must: log/metrics for latency, queue depth, and failure rate
 *  - Should: queue depth & wait-time indicator
 *  - Shift-change (high load) mode to demo degraded behavior
 *
 * All processing is simulated with timers. No real backend / queue API.
 */

(function () {
  "use strict";

  // ---- Tunable demo parameters -------------------------------------------
  var CONFIG = {
    conflictWindowMs: 30000, // same-robot re-send within this window => warn
    sloTargetSec: 2.0,       // demo SLO target for wait time (not an agreed SLO)
    normal: { queueDelay: [200, 600], processDelay: [500, 1200], failureRate: 0.05 },
    highLoad: { queueDelay: [800, 2000], processDelay: [2500, 6000], failureRate: 0.30 }
  };

  var FAILURE_REASONS = [
    { reason: "Queue timeout under high load", action: "Resend after 10s or escalate to shift lead" },
    { reason: "Robot busy with prior command", action: "Check robot status before resending" },
    { reason: "Conflicting route override in progress", action: "Confirm intended route, then resend" }
  ];

  // ---- State --------------------------------------------------------------
  var commands = [];   // { id, robot, command, state, createdAt, queuedAt, processedAt, completedAt, conflict, failure }
  var seq = 0;
  var pendingSubmission = null; // holds a submission awaiting conflict confirmation

  // ---- DOM refs -----------------------------------------------------------
  var els = {
    form: document.getElementById("commandForm"),
    robot: document.getElementById("robotSelect"),
    command: document.getElementById("commandInput"),
    submitBtn: document.getElementById("submitBtn"),
    receipt: document.getElementById("receipt"),
    conflictWarning: document.getElementById("conflictWarning"),
    conflictText: document.getElementById("conflictText"),
    cancelSendBtn: document.getElementById("cancelSendBtn"),
    forceSendBtn: document.getElementById("forceSendBtn"),
    highLoadToggle: document.getElementById("highLoadToggle"),
    list: document.getElementById("commandList"),
    emptyState: document.getElementById("emptyState"),
    clearBtn: document.getElementById("clearBtn"),
    log: document.getElementById("activityLog"),
    modeNote: document.getElementById("modeNote"),
    mQueueDepth: document.getElementById("mQueueDepth"),
    mAvgWait: document.getElementById("mAvgWait"),
    mFailureRate: document.getElementById("mFailureRate"),
    mTotal: document.getElementById("mTotal")
  };

  // ---- Helpers ------------------------------------------------------------
  function now() { return Date.now(); }

  function rand(range) {
    return Math.floor(range[0] + Math.random() * (range[1] - range[0]));
  }

  function currentProfile() {
    return els.highLoadToggle.checked ? CONFIG.highLoad : CONFIG.normal;
  }

  function fmtTime(ts) {
    var d = new Date(ts);
    return d.toLocaleTimeString([], { hour12: false });
  }

  function log(message, level) {
    var line = document.createElement("div");
    line.className = "log-line" + (level ? " level-" + level : "");
    var t = document.createElement("span");
    t.className = "log-time";
    t.textContent = "[" + fmtTime(now()) + "] ";
    line.appendChild(t);
    line.appendChild(document.createTextNode(message));
    els.log.insertBefore(line, els.log.firstChild);
  }

  // ---- Conflict detection -------------------------------------------------
  // A conflict = an active (Queued/Processing) command for the same robot,
  // OR any command for that robot created within the conflict window.
  function findConflict(robot) {
    var t = now();
    for (var i = 0; i < commands.length; i++) {
      var c = commands[i];
      if (c.robot !== robot) continue;
      var active = c.state === "queued" || c.state === "processing";
      var recent = (t - c.createdAt) < CONFIG.conflictWindowMs;
      if (active || recent) return c;
    }
    return null;
  }

  // ---- Submission flow ----------------------------------------------------
  function handleSubmit(evt) {
    evt.preventDefault();
    var robot = els.robot.value;
    var command = els.command.value.trim();
    if (!command) return;

    var conflict = findConflict(robot);
    if (conflict) {
      pendingSubmission = { robot: robot, command: command };
      var secsAgo = Math.round((now() - conflict.createdAt) / 1000);
      els.conflictText.textContent =
        "Robot " + robot + " already has command \"" + conflict.command +
        "\" (" + conflict.state + ", sent " + secsAgo + "s ago). " +
        "Sending another route override now may duplicate or conflict.";
      els.conflictWarning.hidden = false;
      log("Conflict warning for " + robot + " — awaiting operator confirmation", "warn");
      return;
    }

    createCommand(robot, command, false);
  }

  function createCommand(robot, command, isConflict) {
    seq += 1;
    var cmd = {
      id: "CMD-" + String(seq).padStart(3, "0"),
      robot: robot,
      command: command,
      state: "queued",
      createdAt: now(),
      queuedAt: now(),
      processedAt: null,
      completedAt: null,
      conflict: isConflict,
      failure: null
    };
    commands.unshift(cmd);

    // Immediate receipt feedback (Must)
    showReceipt(cmd);
    log(cmd.id + " received and queued for " + robot +
        (isConflict ? " (conflict override)" : ""), isConflict ? "warn" : null);

    els.command.value = "";
    render();
    scheduleProcessing(cmd);
  }

  function showReceipt(cmd) {
    els.receipt.hidden = false;
    els.receipt.textContent = "✅ " + cmd.id + " received — queued for " + cmd.robot +
      ". Track its status below.";
    clearTimeout(showReceipt._t);
    showReceipt._t = setTimeout(function () { els.receipt.hidden = true; }, 4000);
  }

  // ---- Simulated processing ----------------------------------------------
  function scheduleProcessing(cmd) {
    var profile = currentProfile();
    var queueDelay = rand(profile.queueDelay);

    setTimeout(function () {
      if (cmd.state !== "queued") return;
      cmd.state = "processing";
      cmd.processedAt = now();
      log(cmd.id + " processing…");
      render();

      var processDelay = rand(profile.processDelay);
      setTimeout(function () {
        // Re-read profile at completion so toggling mid-flight affects outcome.
        var failed = Math.random() < currentProfile().failureRate;
        if (failed) {
          cmd.state = "failed";
          cmd.completedAt = now();
          cmd.failure = FAILURE_REASONS[rand([0, FAILURE_REASONS.length])];
          log(cmd.id + " FAILED — " + cmd.failure.reason, "error");
        } else {
          cmd.state = "confirmed";
          cmd.completedAt = now();
          var waitSec = ((cmd.completedAt - cmd.createdAt) / 1000).toFixed(1);
          log(cmd.id + " confirmed in " + waitSec + "s", "ok");
        }
        render();
      }, processDelay);
    }, queueDelay);
  }

  // ---- Failed-command actions --------------------------------------------
  function resend(cmd) {
    log(cmd.id + " resend requested by operator", "warn");
    createCommand(cmd.robot, cmd.command, true);
  }

  // ---- Metrics ------------------------------------------------------------
  function updateMetrics() {
    var depth = 0, completed = 0, failed = 0, waitTotal = 0, waitCount = 0;
    for (var i = 0; i < commands.length; i++) {
      var c = commands[i];
      if (c.state === "queued" || c.state === "processing") depth += 1;
      if (c.state === "confirmed" || c.state === "failed") {
        completed += 1;
        if (c.state === "failed") failed += 1;
        if (c.completedAt) { waitTotal += (c.completedAt - c.createdAt); waitCount += 1; }
      }
    }
    var avgWait = waitCount ? (waitTotal / waitCount / 1000) : 0;
    var failureRate = completed ? Math.round((failed / completed) * 100) : 0;

    els.mQueueDepth.textContent = String(depth);
    els.mAvgWait.textContent = avgWait.toFixed(1) + "s";
    els.mAvgWait.style.color = avgWait > CONFIG.sloTargetSec ? "var(--failed)" : "var(--confirmed)";
    els.mFailureRate.textContent = failureRate + "%";
    els.mFailureRate.style.color = failureRate >= 20 ? "var(--failed)" : "var(--text)";
    els.mTotal.textContent = String(commands.length);
  }

  // ---- Rendering ----------------------------------------------------------
  function badge(state) {
    var labels = { queued: "Queued", processing: "Processing", confirmed: "Confirmed", failed: "Failed" };
    return '<span class="badge badge-' + state + '">' + labels[state] + "</span>";
  }

  function render() {
    els.list.innerHTML = "";
    els.emptyState.hidden = commands.length > 0;

    commands.forEach(function (cmd) {
      var li = document.createElement("li");
      li.className = "command-item state-" + cmd.state;

      var main = document.createElement("div");
      main.className = "cmd-main";

      var title = document.createElement("div");
      title.className = "cmd-title";
      title.innerHTML = cmd.id + " · <span class=\"cmd-robot\">" + cmd.robot + "</span> — " +
        escapeHtml(cmd.command) +
        (cmd.conflict ? '<span class="cmd-conflict-tag">CONFLICT OVERRIDE</span>' : "");
      main.appendChild(title);

      var meta = document.createElement("div");
      meta.className = "cmd-meta";
      meta.textContent = "Sent " + fmtTime(cmd.createdAt) + " · " + elapsedText(cmd);
      main.appendChild(meta);

      if (cmd.state === "failed" && cmd.failure) {
        var action = document.createElement("div");
        action.className = "cmd-action";
        action.innerHTML = "Reason: " + escapeHtml(cmd.failure.reason) +
          '<br><span class="next-action">Next: ' + escapeHtml(cmd.failure.action) + "</span>";
        var resendBtn = document.createElement("button");
        resendBtn.className = "btn btn-ghost";
        resendBtn.textContent = "Resend";
        resendBtn.addEventListener("click", function () { resend(cmd); });
        action.appendChild(document.createElement("br"));
        action.appendChild(resendBtn);
        main.appendChild(action);
      }

      var badgeWrap = document.createElement("div");
      badgeWrap.innerHTML = badge(cmd.state);

      li.appendChild(main);
      li.appendChild(badgeWrap);
      els.list.appendChild(li);
    });

    updateMetrics();
  }

  function elapsedText(cmd) {
    if (cmd.state === "confirmed" || cmd.state === "failed") {
      return "completed in " + ((cmd.completedAt - cmd.createdAt) / 1000).toFixed(1) + "s";
    }
    return "in queue " + ((now() - cmd.createdAt) / 1000).toFixed(1) + "s";
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  // ---- Mode note ----------------------------------------------------------
  function updateModeNote() {
    if (els.highLoadToggle.checked) {
      els.modeNote.textContent = "High-load (shift change): longer queue delays and ~30% failure rate — demonstrates the FleetOps pain point.";
      els.modeNote.classList.add("high");
      log("Switched to shift-change (high load) mode", "warn");
    } else {
      els.modeNote.textContent = "Normal load: fast processing, low failure rate.";
      els.modeNote.classList.remove("high");
      log("Switched to normal load mode");
    }
  }

  // ---- Wiring -------------------------------------------------------------
  els.form.addEventListener("submit", handleSubmit);

  els.cancelSendBtn.addEventListener("click", function () {
    els.conflictWarning.hidden = true;
    pendingSubmission = null;
    log("Operator cancelled conflicting send", "warn");
  });

  els.forceSendBtn.addEventListener("click", function () {
    els.conflictWarning.hidden = true;
    if (pendingSubmission) {
      createCommand(pendingSubmission.robot, pendingSubmission.command, true);
      pendingSubmission = null;
    }
  });

  els.highLoadToggle.addEventListener("change", updateModeNote);

  els.clearBtn.addEventListener("click", function () {
    commands = commands.filter(function (c) {
      return c.state === "queued" || c.state === "processing";
    });
    log("Cleared completed commands");
    render();
  });

  // Keep elapsed timers fresh for in-flight commands.
  setInterval(function () {
    var hasActive = commands.some(function (c) {
      return c.state === "queued" || c.state === "processing";
    });
    if (hasActive) render();
  }, 500);

  // ---- Init ---------------------------------------------------------------
  log("Prototype ready. Send a route override to begin.");
  render();
})();
