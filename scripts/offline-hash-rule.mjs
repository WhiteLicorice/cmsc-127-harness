// One rule for the two hashers of the offline snapshot: the manifest build
// (scripts/build-offline.mjs) and the offline worker
// (src/service-worker.template.js, filled in by renderWorker below). The hash
// of index.html ignores HTML comments, because a host can add a comment to
// the page it serves; Netlify adds one. Every other file hashes its exact
// bytes, so a changed script still fails the check.
export const COMMENT_IGNORED_PATH = "index.html";

export function stripHtmlComments(text) {
  // One line break after the comment goes with it, so a comment the host
  // inserts on its own line leaves no empty line behind.
  return text.replace(/<!--[\s\S]*?-->\r?\n?/g, "");
}
