import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { HeadlessShift } from '../dist/mcp/runtime.js';
import { formatRunMarkdown } from '../dist/mcp/server.js';
import { candidateSnapshot } from '../dist/server/team-arena.js';
import { openWorkSession } from '../dist/server/work-session.js';
import { createMockModelServer } from './helpers/mock-model-server.mjs';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

async function sandbox(t) {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), 'shift-arena-resume-')));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  return root;
}

function start(root, args, env = {}) {
  const child = spawn(process.execPath, [cli, 'arena', '--data-dir', path.join(root,'data'), '--json', ...args], {
    cwd: root, windowsHide: true, stdio: ['ignore','pipe','pipe'],
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_OPTIONS: process.env.NODE_OPTIONS,
      HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root, TMP: root, TEMP: root,
      SHIFT_API_KEY: 'offline-placeholder', SHIFT_MODEL: 'requested', ...env,
    },
  });
  let stdout = '', stderr = '';
  child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  const done = new Promise((resolve,reject) => {
    child.on('error',reject);
    child.on('close',code => resolve({code,stdout,stderr}));
  });
  return {child,done};
}

for (const [tier, seats] of [['fast',5],['full',12]]) {
  test('CLI '+tier+' recovery preserves completed work, model, run ID and policy after an interrupted process', async t => {
    const root = await sandbox(t);
    const dataDir = path.join(root,'data');
    const mock = await createMockModelServer({ models:['requested','other'] });
    const gate = mock.createGate();
    const reply = {text:'Local analysis only',usage:{inputTokens:25,outputTokens:4}};
    mock.setDefault(async req => {
      if (mock.requests.length === seats) await gate.wait(req.signal);
      return reply;
    });
    const first = start(root,['--tier',tier,'--read-only','--no-workspace','Compare two ideas'],{SHIFT_BASE_URL:mock.baseUrl});
    t.after(async () => {
      gate.release();
      if (first.child.exitCode == null && first.child.signalCode == null) first.child.kill();
      await first.done;
      await mock.close();
    });
    await Promise.race([
      mock.waitForRequest(rows => rows.length === seats, 30000),
      first.done.then(r => { throw new Error('CLI exited before interruption: '+r.stderr); }),
    ]);
    await assert.rejects(HeadlessShift.open({dataDir,env:{}}), /Another Shift process/);
    first.child.kill();
    const interrupted = await first.done;
    const id = interrupted.stderr.match(/Arena runId ([0-9a-f-]{36})/)?.[1];
    assert.ok(id,interrupted.stderr);
    gate.release();
    const saved = await HeadlessShift.open({dataDir,env:{}});
    const before = saved.teams.get(id);
    await saved.close();
    assert.equal(before.status,'paused');
    assert.equal(before.tasks.filter(t => t.status === 'completed').length,seats-1);
    const retry = await start(root,['--resume',id],{SHIFT_MODEL:'other'}).done;
    assert.equal(retry.code,0,retry.stderr);
    const result = JSON.parse(retry.stdout);
    assert.equal(result.runId,id);
    assert.equal(result.status,'completed');
    assert.equal(result.arenaReview.status,'read-only');
    assert.equal(result.preset,tier==='full'?'arena':'arena-fast');
    assert.equal(mock.requests.length,seats+1);
    assert.ok(mock.requests.every(r=>r.model==='requested'));
    const reopened = await HeadlessShift.open({dataDir,env:{}});
    try {
      const after = reopened.teams.get(id);
      assert.equal(after.approvalPolicy,before.approvalPolicy);
      assert.equal(after.mode,before.mode);
      assert.deepEqual(after.workers,before.workers);
      assert.equal(after.parentSessionId,before.parentSessionId);
      for (const task of before.tasks.filter(t=>t.status==='completed'))
        assert.deepEqual(after.tasks.find(t=>t.id===task.id).attempts,task.attempts);
      await assert.rejects(reopened.resumeArena(id),/paused/);
    } finally {
      await reopened.close();
    }
  });
}

test('Resume rejects any new goal, workspace, model, approval or tier before opening data',async t=>{
  const root = await sandbox(t);
  const id = randomUUID();
  for (const extra of [['different goal'],['--model','other'],['--connection','x'],['--tier','fast'],
                       ['--read-only'],['-w',root],['--no-workspace'],['--approval-policy','auto']]) {
    const r = await start(root,['--resume',id,...extra]).done;
    assert.equal(r.code,1);
    assert.match(r.stderr,/Only --data-dir and --json/);
    assert.equal(r.stdout,'');
  }
});

test('Current selected worktree appears first, other diffs remain visible and an edited patch loses its checks',async t=>{
  const root = await sandbox(t);
  const dir = path.join(root,'repo');
  const git = (...args) => execFileSync('git',args,{cwd:root,windowsHide:true});
  git('init','--quiet','-b','fixture','repo');
  await writeFile(path.join(dir,'file.txt'),'initial\n');
  git('-C',dir,'add','file.txt');
  git('-C',dir,'-c','user.name=Fixture','-c','user.email=fixture@invalid','-c','commit.gpgsign=false','commit','-qm','fixture');
  const runtime = await HeadlessShift.open({dataDir:path.join(root,'data'),env:{}});
  try {
    runtime.teams.prepareClose(); // No dispatch. Persist two isolated candidates as a status fixture.
    const selection = {connectionId:'fixture',model:'local'};
    runtime.store.db.prepare('INSERT INTO connections(id,label,kind,model,baseUrl) VALUES(?,?,?,?,?)')
      .run('fixture','Mock','openai-compatible','local','http://127.0.0.1:1/v1');
    const run = await runtime.teams.create({id:randomUUID(),automatic:true,preset:'arena-fast',goal:'Review',
      workspacePath:dir,selection,mode:'ask'},async p=>p);
    let selectedPath;
    for (const task of run.tasks) {
      task.status='completed';
      if (!task.id.startsWith('candidate_')) continue;
      const session=await openWorkSession(runtime.store,{...selection,mode:'isolated',workspacePath:dir,teamId:run.id,skillId:null});
      const target=path.join(session.executionPath,'file.txt');
      await writeFile(target,task.id+'\n');
      const snapshot=await candidateSnapshot(session);
      task.attempts.push({sessionId:session.id,status:'completed',result:task.id,arenaTree:snapshot.tree});
      if (task.id==='candidate_b') {
        selectedPath=target;
        run.arenaReview={status:'checks-passed',winner:'B',checks:1,patchSha256:snapshot.sha256,
                         deliverySessionId:session.id,summary:'Recorded local test'};
      }
    }
    run.status='completed';
    runtime.store.db.prepare('UPDATE team_runs SET data=? WHERE id=?').run(JSON.stringify(run),run.id);
    const current=await runtime.getRunStatus(run.id);
    assert.equal(current.reviewValidity,'current');
    assert.equal(current.application,'unapplied');
    assert.deepEqual(current.diffs.map(d=>d.taskId),['candidate_b','candidate_a']);
    assert.match(formatRunMarkdown(current),/Not applied/);
    runtime.store.db.prepare('UPDATE sessions SET applied=? WHERE id=?')
      .run(run.arenaBaseline + ':' + run.tasks.find(task=>task.id==='candidate_b').attempts[0].arenaTree,
           run.arenaReview.deliverySessionId);
    const applied = await runtime.getRunStatus(run.id, false);
    assert.equal(applied.application,'applied');
    assert.doesNotMatch(formatRunMarkdown(applied),/before applying/);
    await writeFile(selectedPath,'edited\n');
    const changed=await runtime.getRunStatus(run.id);
    assert.equal(changed.reviewValidity,'changed');
    assert.equal(changed.arenaReview.status,'needs-review');
    assert.equal(changed.arenaReview.checks,0);
    assert.doesNotMatch(formatRunMarkdown(changed),/Recorded local test|checks-passed/);
    delete run.arenaReview;
    runtime.store.db.prepare('UPDATE team_runs SET data=? WHERE id=?').run(JSON.stringify(run),run.id);
    assert.equal((await runtime.getRunStatus(run.id,false)).arenaReview.status,'needs-review');
    run.preset='roast-code';
    run.status='paused';
    runtime.store.db.prepare('UPDATE team_runs SET data=? WHERE id=?').run(JSON.stringify(run),run.id);
    await assert.rejects(runtime.resumeArena(run.id),/Fast or Full/);
  } finally {
    await runtime.close();
  }
});
