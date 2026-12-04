requireAuth();
renderNav();

let matchedTitle = null;
let currentJobs = [];

/* ---------- Stepper helpers ---------- */

function setStep(n) {
  for (let i = 1; i <= 3; i++) {
    const indicator = document.getElementById(`step-indicator-${i}`);
    const dot = indicator.querySelector(".dot");
    indicator.classList.remove("active", "done");
    if (i < n) {
      indicator.classList.add("done");
      dot.textContent = "✓";
    } else {
      dot.textContent = i;
    }
    if (i === n) indicator.classList.add("active");
  }
  for (let i = 1; i <= 2; i++) {
    const connector = document.getElementById(`connector-${i}`);
    connector.classList.toggle("done", i < n);
  }
}

function showSection(id) {
  const section = document.getElementById(id);
  section.classList.remove("hidden");
  section.classList.remove("reveal");
  void section.offsetWidth; // restart the animation if this section was shown before
  section.classList.add("reveal");
}

/* ---------- Step 1: CV upload ---------- */

const uploadMsg = document.getElementById("upload-msg");
const uploadBtn = document.getElementById("upload-btn");

document.getElementById("upload-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById("file");
  if (!fileInput.files.length) return;

  hideMsg(uploadMsg);
  uploadBtn.disabled = true;
  uploadBtn.textContent = "Uploading…";

  const formData = new FormData();
  formData.append("file", fileInput.files[0]);

  try {
    const profile = await api("/cv/upload", { method: "POST", isForm: true, body: formData });

    matchedTitle = profile.headline || (profile.experiences[0] && profile.experiences[0].title);
    if (!matchedTitle) {
      showMsg(
        uploadMsg,
        "Resume parsed, but no job title was found in it. Use the Job Search tool directly instead.",
        "info"
      );
      return;
    }

    showMsg(uploadMsg, "Resume parsed. Searching for matching jobs…", "success");
    document.getElementById("matched-title").textContent = matchedTitle;
    setStep(2);
    showSection("step-2");
    document.getElementById("step-2").scrollIntoView({ behavior: "smooth", block: "start" });
    runSearch();
  } catch (err) {
    showMsg(uploadMsg, err.message, "error");
  } finally {
    uploadBtn.disabled = false;
    uploadBtn.textContent = "Upload & Continue";
  }
});

/* ---------- Step 2: job search + pick ---------- */

const jobMsg = document.getElementById("job-msg");
const jobResultsEl = document.getElementById("job-results");

function renderJobs(jobs) {
  currentJobs = jobs;
  if (!jobs.length) {
    jobResultsEl.innerHTML = `<p class="empty-state">No jobs found. Try "Refine search" for a broader location or no remote filter.</p>`;
    return;
  }
  jobResultsEl.innerHTML = jobs
    .map(
      (job, i) => `
      <div class="job-card">
        <h3>${job.title}</h3>
        <div class="meta">
          ${job.company}${job.location ? " · " + job.location : ""}
          ${job.remote ? ' · <span class="pill">remote</span>' : ""}
        </div>
        <p>${(job.description || "").slice(0, 200)}${job.description && job.description.length > 200 ? "…" : ""}</p>
        <div class="inline-actions" style="margin-top:8px;">
          <a href="${job.url}" target="_blank" rel="noopener">View posting →</a>
          <button class="select-prepare-btn" data-index="${i}" style="margin-top:0;">Select &amp; Prepare</button>
        </div>
      </div>`
    )
    .join("");

  jobResultsEl.querySelectorAll(".select-prepare-btn").forEach((btn) => {
    btn.addEventListener("click", () => runApplyAndPrepare(Number(btn.dataset.index)));
  });
}

async function runSearch() {
  hideMsg(jobMsg);
  jobResultsEl.innerHTML = "";

  const params = new URLSearchParams();
  params.set("keyword", matchedTitle);
  const location = document.getElementById("refine-location").value;
  if (location) params.set("location", location);
  params.set("remote", document.getElementById("refine-remote").checked ? "true" : "false");
  params.set("results_per_page", "20");

  try {
    const jobs = await api(`/jobs/search?${params.toString()}`);
    renderJobs(jobs);
  } catch (err) {
    showMsg(jobMsg, err.message, "error");
  }
}

document.getElementById("refine-btn").addEventListener("click", (e) => {
  e.preventDefault();
  runSearch();
});

/* ---------- Step 3: apply-and-prepare ---------- */

const pipelineProgress = document.getElementById("pipeline-progress");
const pipelineResult = document.getElementById("pipeline-result");

async function runApplyAndPrepare(index) {
  const job = currentJobs[index];

  setStep(3);
  showSection("step-3");
  pipelineResult.classList.add("hidden");
  pipelineProgress.classList.remove("hidden");
  document.getElementById("step-3").scrollIntoView({ behavior: "smooth", block: "start" });

  try {
    const result = await api("/pipeline/apply-and-prepare", {
      method: "POST",
      body: {
        job_title: job.title,
        company: job.company,
        job_description: job.description || "",
        job_url: job.url,
      },
    });

    localStorage.setItem(
      "interview_session",
      JSON.stringify({
        id: result.interview_session_id,
        plan: result.interview_plan,
        currentDay: 1,
        completed: false,
      })
    );

    pipelineResult.innerHTML = `
      <h3 style="margin-top:0;">You're all set — application tracked as "<span class="pill success">${result.status}</span>"</h3>
      <p class="subtitle"><a href="applications.html">View in Applications →</a></p>

      <h3 style="margin-bottom:4px;">Fit Analysis</h3>
      <div class="result-box"><strong>Matched:</strong> ${result.matched_skills.join(", ") || "—"}<br>
      <strong>Missing:</strong> ${result.missing_skills.join(", ") || "—"}</div>
      <div class="result-box" id="fit-summary"></div>

      <h3 style="margin-bottom:4px;">Cover Letter</h3>
      <div class="result-box" id="cover-letter"></div>

      <p style="margin-top:16px;"><a href="interview-agent.html"><button>Continue to Interview Prep →</button></a></p>
    `;
    renderMarkdown(document.getElementById("fit-summary"), result.fit_summary);
    renderMarkdown(document.getElementById("cover-letter"), result.cover_letter);

    pipelineProgress.classList.add("hidden");
    pipelineResult.classList.remove("hidden");
    setStep(3);
    const step3 = document.getElementById("step-indicator-3");
    step3.classList.add("done");
    step3.querySelector(".dot").textContent = "✓";
  } catch (err) {
    pipelineProgress.innerHTML = `<div class="msg error">${err.message}</div>`;
  }
}
