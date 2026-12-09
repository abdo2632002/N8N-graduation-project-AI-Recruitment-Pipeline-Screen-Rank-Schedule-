const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const dir=process.argv[2]||path.join(__dirname,'workflows');
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort();
assert.equal(files.length,16);let nodes=0,codeCount=0,exprCount=0,sqlCount=0;const workflows={},paths=new Set();
function scan(obj,visit){if(typeof obj==='string')visit(obj);else if(obj&&typeof obj==='object')Object.values(obj).forEach(x=>scan(x,visit));}
for(const f of files){const w=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));workflows[f.split('_')[0]]=w;assert.equal(w.active,false);const names=new Set(w.nodes.map(n=>n.name)),ids=new Set(w.nodes.map(n=>n.id));assert.equal(names.size,w.nodes.length);assert.equal(ids.size,w.nodes.length);nodes+=w.nodes.length;
 for(const [src,outputs] of Object.entries(w.connections)){assert(names.has(src),`${f}: bad source ${src}`);for(const channel of Object.values(outputs))for(const branch of channel)for(const edge of branch)assert(names.has(edge.node),`${f}: missing ${edge.node}`)}
 for(const n of w.nodes){
  if(n.type.endsWith('.webhook')){assert.equal(n.parameters.httpMethod,'POST');const p=n.parameters.path;assert(!paths.has(p),`duplicate webhook ${p}`);paths.add(p);}
  if(n.type.endsWith('.code')){try{new AsyncFunction(n.parameters.jsCode);codeCount++;}catch(e){throw Error(`${f}/${n.name}: ${e.message}`)}}
  if(n.type.endsWith('.postgres')){sqlCount++;const sql=n.parameters.query,nums=[...sql.matchAll(/\$(\d+)/g)].map(m=>Number(m[1]));if(nums.length)assert(n.parameters.options.queryReplacement,`${f}/${n.name}: missing parameters`)}
  scan(n.parameters,s=>{assert(!/\$env\./.test(s),`${f}/${n.name}: blocked env`);if(s.startsWith('={{')&&s.endsWith('}}')){try{new Function('return ('+s.slice(3,-2).trim()+')');exprCount++;}catch(e){throw Error(`${f}/${n.name} expression: ${e.message}`)}}
   for(const hit of s.matchAll(/\$\(['"]([^'"]+)['"]\)/g))assert(names.has(hit[1]),`${f}/${n.name}: missing reference ${hit[1]}`);
  });
 }
}
async function run(w,n,input,lookups={}){const node=workflows[w].nodes.find(x=>x.name===n);const fn=new AsyncFunction('$input','$','$json',node.parameters.jsCode);return fn({first:()=>input[0],all:()=>input},name=>({first:()=>({json:lookups[name]})}),input[0]?.json);}
(async()=>{
 const cid='78ccc173-460a-4014-b0aa-212ce9de2de7', did='2df5f154-9109-434b-ba7d-a0ee7b07cdd4', hr='340925ba-6896-4ecb-8fd2-2fd75ccfe5cf';
 const body={company_id:cid,department_id:did,title:'Data Analyst',description:'Analyze data and build reports in Power BI.',headcount:2,budget:40000,approver_ids:[hr]};
 assert.equal((await run('WF-01','A Validate',[{json:{body}}]))[0].json.headcount,2);
 for(const val of [null,'',true,1.2])await assert.rejects(()=>run('WF-01','A Validate',[{json:{body:{...body,headcount:val}}}]),/INVALID_INPUT/);
 assert.equal((await run('WF-04','B Pack',[{json:{}}]))[0].json.candidates.length,0);
 const keys=['required_skills','experience','education','extra_skills','language','certifications'];const ai={criteria:Object.fromEntries(keys.map(k=>[k,{score:80}])),strengths:[],concerns:[],missing_required_skills:[]};const prep={'Prepare AI Input':{text_ok:true,model:'fixture',prompt_version:'fixture'}};
 const match=()=>run('WF-03','Score & Validate',[{json:{content:[{type:'text',text:JSON.stringify(ai)}]}}],prep);
 assert.equal((await match())[0].json.score,80);ai.criteria.experience.score=null;assert.equal((await match())[0].json.score,null);ai.criteria.experience.score=80;ai.concerns=null;assert.equal((await match())[0].json.score,null);
 const per={company_id:cid,from:'2026-12-01',to:'2026-12-04'};assert.equal((await run('WF-14','M Validate',[{json:{body:per}}]))[0].json.from,per.from);await assert.rejects(()=>run('WF-14','M Validate',[{json:{body:{...per,from:'2026-02-30'}}}]),/INVALID_INPUT/);
 const d={company_id:cid,event:'approval.requested',recipient_kind:'user',recipient_ref:hr,related_id:did,data:{title:'Data Analyst'}};const notices=await run('WF-13','Render Template',[{json:d},{json:d}]);assert.equal(notices[1].pairedItem.item,1);
 assert.equal((await run('WF-01','A Format Error',[{json:{error:'access to env vars denied'}}]))[0].json.error,'CONFIG_ENV_DENIED');
 const prev={'Build Slots & FreeBusy Request':{ctx:{},freebusy:{items:[{id:'primary'}]},slots:[{start:'2026-12-05T12:00:00Z',end:'2026-12-05T13:00:00Z'}]}};assert.equal((await run('WF-05','Pick Slot',[{json:{error:'401'}}],prev))[0].json.found,false);assert.equal((await run('WF-05','Pick Slot',[{json:{calendars:{primary:{busy:[]}}}}],prev))[0].json.found,true);
 console.log(JSON.stringify({workflows:files.length,nodes,code_nodes_compiled:codeCount,expressions_compiled:exprCount,sql_nodes:sqlCount,unique_webhook_paths:paths.size,blocked_env_references:0,fixture_tests:'PASS',scope:'Static graph, JS syntax and selected mocked unit cases; not n8n end-to-end execution'},null,2));
})().catch(e=>{console.error(e);process.exit(1)});
