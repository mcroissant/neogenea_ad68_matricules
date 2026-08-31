// Regression tests for the homepage-map -> search handoff (?dept=NN) and, more
// importantly, for the guard that keeps us off a query the API cannot serve.
//
// The API times out at 15 s on a multi-bureau browse with no name: Finistere's four
// bureaux (440 166 fiches) reliably 500, while the same filter WITH a name returns in
// under two seconds. needsQuery() encodes that; if someone "simplifies" it away, the map
// links to the biggest departments silently break and so does the bureau dropdown.
//
// Pulls the functions straight out of search.html and runs them against the live /meta,
// so it also fails if a department's bureaux change shape.
//   curl -sk https://z7ytu3wp78.execute-api.eu-central-1.amazonaws.com/meta -o /tmp/meta.json
//   node tests/deptfilter.test.js
const fs=require('fs');
const html=fs.readFileSync('/Users/croissam/Documents/Source/neogenea_ad68_matricules/site/search.html','utf8');
const src=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const grab=n=>src.match(new RegExp('function '+n+'[\\s\\S]*?\\n\\}'))[0];
const meta=JSON.parse(fs.readFileSync('/tmp/meta.json','utf8'));
const live=meta.bureaux.filter(b=>b.count>0);
let fail=0; const t=(ok,msg)=>{console.log((ok?'PASS ':'FAIL ')+msg); if(!ok)fail++;};

// ---- applyDeptFromUrl: filters, does NOT refetch, explains itself
function run(query){
  const boxes=live.map(b=>({value:b.bureau,checked:true}));
  const els={}; const mk=()=>{const e={innerHTML:'',shown:false};e.classList={remove:()=>{e.shown=true},add:()=>{e.shown=false}};return e;};
  ['deptScopeNote','emptyState'].forEach(k=>els[k]=mk());
  let refetched=false, SELECTED=new Set();
  const fn=grab('applyDeptFromUrl');
  new Function('location','URLSearchParams','document','onBureauToggle',
    fn+`\napplyDeptFromUrl(${JSON.stringify(live)})`)(
    {search:query}, URLSearchParams,
    {querySelectorAll:()=>boxes, getElementById:id=>els[id]||null},
    (refetch)=>{ if(refetch!==false) refetched=true;
                 boxes.filter(b=>b.checked).forEach(b=>SELECTED.add(b.value)); });
  return {checked:boxes.filter(b=>b.checked).map(b=>b.value).sort(), refetched, els};
}
for (const c of ['29','57','90','21']) {
  const want=live.filter(b=>b.dept_code===c).map(b=>b.bureau).sort();
  const r=run('?dept='+c);
  t(JSON.stringify(r.checked)===JSON.stringify(want), `dept=${c} ticks [${r.checked}]`);
  t(!r.refetched, `dept=${c} does not auto-browse`);
  t(r.els.deptScopeNote.shown && /fiches/.test(r.els.deptScopeNote.innerHTML), `dept=${c} shows scope note w/ count`);
  t(r.els.emptyState.shown, `dept=${c} prompts for a name`);
}
let r=run(''); t(r.checked.length===live.length && !r.refetched, 'no param: untouched, no auto-browse');
r=run('?dept=22'); t(r.checked.length===live.length && !r.refetched, 'dept=22 (en cours, not live): falls back to unfiltered');

// ---- needsQuery: the timeout guard
function nq(sel,q,all){
  const fn=grab('needsQuery');
  return new Function('CURRENT_QUERY','SELECTED','META_LOADED','ALL_BUREAUX',
    fn+'\nreturn needsQuery()')(q,new Set(sel),true,new Array(all).fill(0));
}
t(nq(['brest','quimper'],'',62)===true,  'needsQuery: 2 bureaux, no name  -> block (would time out)');
t(nq(['brest','quimper'],'martin',62)===false,'needsQuery: 2 bureaux + name    -> allow');
t(nq(['belfort'],'',62)===false,          'needsQuery: 1 bureau, no name   -> allow (cheap)');
t(nq(new Array(62).fill(0).map((_,i)=>'b'+i),'',62)===false,'needsQuery: all bureaux, no name-> allow (default page)');
t(nq(['brest','quimper'],'x',62)===true,  'needsQuery: 1-char query counts as no query');
console.log(fail?`\n${fail} FAILURES`:'\nall green');
