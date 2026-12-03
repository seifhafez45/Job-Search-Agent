requireAuth();
renderNav();

const msgEl = document.getElementById("msg");
const resultsEl = document.getElementById("results");
const submitBtn = document.getElementById("submit-btn");

let currentJobs = [];

function renderJobs(jobs) {
  currentJobs = jobs;
  if (!jobs.length) {
    resultsEl.innerHTML = `<p class="empty-state">No jobs found. Try a broader keyword or fewer filters.</p>`;
    return;
  }
  resultsEl.innerHTML = jobs
    .map(
      (job, i) => `
      <div class="job-card" data-index="${i}">
        <h3>${job.title}</h3>
        <div class="meta">
          ${job.company}${job.location ? " · " + job.location : ""}
          ${job.remote ? ' · <span class="pill">remote</span>' : ""}
          ${job.match_score != null ? ` · match ${(job.match_score * 100).toFixed(0)}%` : ""}
        </div>
        <p>${(job.description || "").slice(0, 220)}${job.description && job.description.length > 220 ? "…" : ""}</p>
        <div class="inline-actions" style="margin-top:8px;">
          <a href="${job.url}" target="_blank" rel="noopener">View posting →</a>
          <button class="apply-prepare-btn" data-index="${i}" style="margin-top:0;">Apply &amp; Prepare</button>
        </div>
        <div class="pipeline-msg msg hidden" data-index="${i}"></div>
        <div class="pipeline-result hidden" data-index="${i}"></div>
      </div>`
    )
    .join("");

  resultsEl.querySelectorAll(".apply-prepare-btn").forEach((btn) => {
    btn.addEventListener("click", () => runApplyAndPrepare(Number(btn.dataset.index)));
  });
}

async function runApplyAndPrepare(index) {
  const job = currentJobs[index];
  const card = resultsEl.querySelector(`.job-card[data-index="${index}"]`);
  const btn = card.querySelector(".apply-prepare-btn");
  const pipelineMsg = card.querySelector(".pipeline-msg");
  const pipelineResult = card.querySelector(".pipeline-result");

  btn.disabled = true;
  btn.textContent = "Working…";
  pipelineResult.classList.add("hidden");
  showMsg(
    pipelineMsg,
    "Analyzing fit, writing your cover letter, and building an interview plan — this calls the LLM a few times, so it can take 20-40 seconds…",
    "info"
  );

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

    // Hand the generated interview plan to the Interview Prep page, in the
    // same shape it expects from its own "Start Plan" form, so clicking
    // through resumes it directly instead of generating a second plan.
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
      <h3 style="margin:14px 0 4px;">Application tracked as "${result.status}"</h3>
      <p class="subtitle" style="margin:0 0 10px;">
        <a href="applications.html">View in Applications →</a>
      </p>

      <h3 style="margin-bottom:4px;">Fit Analysis</h3>
      <div class="result-box"><strong>Matched:</strong> ${result.matched_skills.join(", ") || "—"}<br>
      <strong>Missing:</strong> ${result.missing_skills.join(", ") || "—"}</div>
      <div class="result-box" id="fit-summary-${index}"></div>

      <h3 style="margin-bottom:4px;">Cover Letter</h3>
      <div class="result-box" id="cover-letter-${index}"></div>

      <p style="margin-top:14px;"><a href="interview-agent.html"><button style="margin-top:0;">Continue to Interview Prep →</button></a></p>
    `;
    pipelineResult.classList.remove("hidden");
    renderMarkdown(document.getElementById(`fit-summary-${index}`), result.fit_summary);
    renderMarkdown(document.getElementById(`cover-letter-${index}`), result.cover_letter);
    hideMsg(pipelineMsg);
  } catch (err) {
    showMsg(pipelineMsg, err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Apply & Prepare";
  }
}

async function runSearch() {
  hideMsg(msgEl);
  resultsEl.innerHTML = "";
  submitBtn.disabled = true;
  submitBtn.textContent = "Searching…";

  const params = new URLSearchParams();
  params.set("keyword", document.getElementById("keyword").value);

  const location = document.getElementById("location").value;
  if (location) params.set("location", location);

  const country = document.getElementById("country").value;
  if (country) params.set("country", country);

  const datePosted = document.getElementById("date-posted").value;
  if (datePosted) params.set("date_posted", datePosted);

  params.set("results_per_page", document.getElementById("results-per-page").value || "20");
  params.set("remote", document.getElementById("remote").checked ? "true" : "false");
  if (document.getElementById("full-time").checked) params.set("full_time", "true");

  try {
    const jobs = await api(`/jobs/search?${params.toString()}`);
    renderJobs(jobs);
    showMsg(msgEl, `Found ${jobs.length} result(s).`, "success");
  } catch (err) {
    showMsg(msgEl, err.message, "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Search";
  }
}

document.getElementById("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  runSearch();
});

// Auto-search: if CV Upload just suggested a title, use it once and run
// the search immediately instead of waiting for the user to type one in.
const autoKeyword = sessionStorage.getItem("auto_search_keyword");
if (autoKeyword) {
  sessionStorage.removeItem("auto_search_keyword");
  document.getElementById("keyword").value = autoKeyword;
  runSearch();
}
