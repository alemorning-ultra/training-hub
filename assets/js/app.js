const YOUTUBE_HOST = "www." + "youtube" + ".com";
const YOUTUBE_SHORTS_PATH = "/shorts/";
const YOUTUBE_SEARCH_PATH = "/results?search_query=";
const YOUTUBE_SHORTS_FILTER = "&sp=EgIYAQ%3D%3D";

function ExtractCleanExerciseName(row_element) {
    const title_element = row_element ? row_element.querySelector("td strong") : null;
    if (!title_element) {
        return "";
    }
    let clean = title_element.textContent;
    if (clean.indexOf("—") !== -1 || clean.indexOf("–") !== -1) {
        clean = clean.split(/[—–]/).pop();
    }
    return clean
        .replace(/^\d+[a-z]?\.\s*/i, "")
        .replace(/^[A-Z0-9-]+:\s*/, "")
        .trim();
}

function ResolveYoutubeLinks() {
    const button_list = document.querySelectorAll("a.yt-btn");

    for (let index = 0; index < button_list.length; index++) {
        const current_button = button_list[index];
        const youtube_id = current_button.getAttribute("data-yt");

        if (youtube_id) {
            current_button.href = "https://" + YOUTUBE_HOST + YOUTUBE_SHORTS_PATH + youtube_id;
        } else {
            const row_element = current_button.closest("tr");
            const exercise_name = ExtractCleanExerciseName(row_element);
            if (exercise_name) {
                current_button.href = "https://" + YOUTUBE_HOST + YOUTUBE_SEARCH_PATH + encodeURIComponent(exercise_name + " shorts") + YOUTUBE_SHORTS_FILTER;
            }
        }
    }
}

function SetPdfDocumentTitle() {
    const raw_path = window.location.pathname.split("/").pop();
    const file_name = decodeURIComponent(raw_path.replace(/\.html?$/i, ""));

    if (file_name && file_name !== "index") {
        document.title = file_name;
    }
}

window.addEventListener("DOMContentLoaded", function () {
    ResolveYoutubeLinks();
    SetPdfDocumentTitle();
});
