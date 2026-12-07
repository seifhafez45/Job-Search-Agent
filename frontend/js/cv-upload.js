requireAuth();
renderNav();

const msgEl = document.getElementById("msg");
const resultCard = document.getElementById("result-card");
const resultEl = document.getElementById("result");
const submitBtn = document.getElementById("submit-btn");
const findJobsBtn = document.getElementById("find-jobs-btn");

findJobsBtn.addEventListener("click", () => {
  sessionStorage.setItem("auto_search_keyword", findJobsBtn.dataset.keyword);
  window.location.href = "job-search.html";
});

document.getElementById("upload-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById("file");
  if (!fileInput.files.length) return;

  hideMsg(msgEl);
  resultCard.classList.add("hidden");
  submitBtn.disabled = true;
  submitBtn.textContent = "Uploading…";

  const formData = new FormData();
  formData.append("file", fileInput.files[0]);

  try {
    const profile = await api("/cv/upload", {
      method: "POST",
      isForm: true,
      body: formData,
    });

    resultEl.textContent = JSON.stringify(profile, null, 2);
    resultCard.classList.remove("hidden");
    showMsg(msgEl, "Resume parsed successfully.", "success");

    // Derive a job-search keyword from the parsed profile (headline, or the
    // most recent job title) so Job Search can auto-run instead of making
    // the user type one in.
    const suggestedTitle = profile.headline || (profile.experiences[0] && profile.experiences[0].title);
    if (suggestedTitle) {
      document.getElementById("find-jobs-btn-text").textContent = suggestedTitle;
      findJobsBtn.dataset.keyword = suggestedTitle;
      findJobsBtn.classList.remove("hidden");
    }
  } catch (err) {
    showMsg(msgEl, err.message, "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Upload & Extract";
  }
});
