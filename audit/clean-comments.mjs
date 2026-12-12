import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
let t = fs.readFileSync(p, 'utf8');
// refs
const refsStart = t.indexOf("const communityError = ref('');");
const refsEnd = t.indexOf('const bodyCommentStats = ref({ count: 0, avgRating: 0 });');
if (refsStart >= 0 && refsEnd > refsStart) {
  const lineEnd = t.indexOf('\n', refsEnd) + 1;
  t = t.slice(0, refsStart) + t.slice(lineEnd);
}
// functions block
const fnStart = t.indexOf('async function loadSelectedBodyCommunity');
const fnEnd = t.indexOf('watch(communityAccount, () => {', fnStart);
if (fnStart >= 0 && fnEnd > fnStart) t = t.slice(0, fnStart) + t.slice(fnEnd);
// account watch
const accStart = t.indexOf('watch(communityAccount, () => {');
if (accStart >= 0) {
  const accEnd = t.indexOf('\n});', accStart) + 4;
  t = t.slice(0, accStart) + t.slice(accEnd);
}
t = t.replace('  commentsExpanded.value = showReviews;\n', '  void showReviews;\n');
t = t.replace('function openSearchPlace(body: CelestialBody, showReviews = false) {', 'function openSearchPlace(body: CelestialBody, showReviews = false) {');
t = t.replace('  bodyComments.value = [];\n    bodyCommentStats.value = { count: 0, avgRating: 0 };\n    selectedBodyLikes.value = 0;', '  selectedBodyLikes.value = 0;');
t = t.replace('  void loadSelectedBodyCommunity(b);\n', '');
t = t.replace('  fetchBodyComments,\n', '').replace('  likeBodyComment,\n', '').replace('  postBodyComment,\n', '').replace('  type BodyComment,\n', '');
t = t.replace('  commentAuthor,\n', '');
fs.writeFileSync(p, t);
console.log('cleaned comments', refsStart, fnStart, accStart);
