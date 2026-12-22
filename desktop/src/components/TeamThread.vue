<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { ArrowUpRight, FileText } from '@lucide/vue';
import AgentPortrait from './AgentPortrait.vue';
import InlineArtifact from './InlineArtifact.vue';
import { isVisualFile } from '@/utils/preview';
import { requestApi } from '@/services/api';
import type { TeamRun } from '@/types/protocol';
import type { PreviewTarget } from '@/utils/preview';
import { getTeamStatusMeta } from '@/utils/format';
import { getPresetBadge, useI18n } from '@/i18n';
const { t } = useI18n();
const props = defineProps<{ id: string; revision: number; reported?:boolean }>();
const emit = defineEmits<{ open: [id: string]; session: [id: string]; preview: [target: PreviewTarget] }>();
const run = ref<TeamRun | null>(null);
const error = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | null = null;
let fetching = false, pending = false, disposed = false;
async function refresh() {
  if (disposed) return;
  if (fetching) { pending=true; return; }
  const id = props.id;
  controller = new AbortController();
  fetching = true;
  try {
    const value = await requestApi<TeamRun>('/api/teams/' + encodeURIComponent(id), {signal:controller.signal});
    if (!disposed && value.id === props.id) { run.value=value; error.value=''; }
  } catch (e) {
    if (!controller.signal.aborted && !disposed) error.value=e instanceof Error ? e.message : String(e);
  } finally {
    fetching=false;
    if (pending && !disposed) {pending=false; queueRefresh();}
  }
}
function queueRefresh() {
  clearTimeout(timer);
  timer=setTimeout(refresh,110);
}
watch(() => props.id, () => { run.value=null; void refresh(); }, {immediate:true});
watch(() => props.revision, queueRefresh);
onBeforeUnmount(() => { disposed=true; clearTimeout(timer); controller?.abort(); });
const statusText = computed(() => ({
  queued: t('等待执行', 'Queued'),
  running: t('执行中', 'Running'),
  completed: t('已交付', 'Done'),
  cancelled: t('已停止', 'Stopped'),
  failed: t('失败', 'Failed'),
  interrupted: t('中断', 'Interrupted'),
}));
const presetBadge = computed(() => getPresetBadge(run.value?.preset));
const children = computed(() => {
  const group=run.value;
  if (!group) return [];
  const roster=new Map(group.workers.map((worker,i)=>[worker.id,{worker,slot:i+1}]));
  return group.tasks.map(task=>({task,seat:roster.get(task.workerId),attempt:task.attempts.at(-1),approval:group.attention?.[task.id]?.approval}));
});
const files = computed(() => (run.value?.tasks ?? []).flatMap(t => {
  const a=t.attempts.at(-1);
  return (a?.artifacts ?? []).map(f => ({sessionId:a!.sessionId,seq:f.seq,path:f.path}));
}));
</script>
<template>
  <section class="team-thread" :aria-label="t('并行工作', 'Parallel work')">
    <header><button type="button" class="thread-heading" @click="emit('open',id)"><b>{{ reported ? t('分工与交付','Assignments and results') : run ? getTeamStatusMeta(run.status).label : t('正在连接团队', 'Connecting team') }}</b><span v-if="presetBadge" class="thread-preset">{{ presetBadge.short }}</span><small v-if="children.length && !reported">{{children.filter(c=>c.task.status==='completed').length}}/{{children.length}} {{ t('项已交付', 'delivered') }}</small><ArrowUpRight :size="14" :aria-label="t('打开像素办公室', 'Open Pixel Office')"/></button></header>
    <p v-if="run?.singleTaskReason" class="thread-reason">{{ run.singleTaskReason }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="run?.planning.at(-1)?.turnId && run.status==='planning'" class="child-link" @click="emit('session',run.planning.at(-1)!.sessionId)"><AgentPortrait :slot="0" :size="26" state="working"/>{{ t('规划模型正在分工', 'Planner splitting work') }}<ArrowUpRight :size="13"/></button>
    <div v-if="children.length" class="child-sessions">
      <button v-for="c in children" :key="c.task.id" type="button" class="child-link" :disabled="!c.attempt?.turnId" @click="c.attempt && emit('session',c.attempt.sessionId)">
        <AgentPortrait v-if="c.seat" :slot="c.seat.slot" :employee-id="c.seat.worker.employeeId || c.seat.worker.avatarSeed" :size="26" :state="c.approval ? 'waiting' : c.task.status==='running' ? 'working' : 'settled'"/>
        <span>{{ c.task.title || c.seat?.worker.name || c.task.instruction }}</span><small>{{c.approval ? t('等待批准', 'Needs approval') : statusText[c.task.status]}}</small>
      </button>
    </div>
    <div v-if="reported && run?.automatic && !run.preset" class="thread-outputs">
      <template v-for="c in children" :key="c.task.id">
        <details v-if="c.task.status==='completed' && c.attempt?.result" :open="children.length <= 3 && c.attempt.result.length < 500">
          <summary>{{ c.task.title || c.seat?.worker.name || c.task.instruction }}</summary>
          <p>{{ c.attempt.result }}</p>
        </details>
      </template>
    </div>
    <template v-if="!reported && files.length && run && ['completed','failed','cancelled'].includes(run.status)">
      <template v-for="f in files" :key="f.sessionId+':'+f.seq">
        <InlineArtifact v-if="isVisualFile(f.path)" :target="f" @expand="t=>emit('preview',t)"/>
        <button v-else class="child-link" @click="emit('preview',f)"><FileText :size="14"/>{{f.path}}</button>
      </template>
    </template>
  </section>
</template>
<style scoped>
.thread-outputs { margin: 6px 0; font-size: 13px; }
.thread-outputs summary { cursor: pointer; color: var(--muted); padding: 4px 0; }
.thread-outputs p { white-space: pre-wrap; overflow-wrap: anywhere; margin: 3px 0 9px; }
.team-thread {align-self:stretch;border-inline-start:2px solid var(--line);padding:3px 0 3px 14px;margin:8px 0 16px}
.thread-heading,.thread-files button {font:inherit;cursor:pointer;background:none;border:0;color:var(--ink);display:inline-flex;align-items:center;gap:8px;padding:5px 3px}
.thread-reason {color:var(--muted);font-size:12px;margin:4px 0 8px}
.thread-heading b {font-size:14px;font-weight:550}.thread-heading span,.thread-heading svg {font-size:12px;color:var(--muted)}
.thread-preset {padding:1px 7px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(56,189,248,0.14);color:#38bdf8!important;border:1px solid rgba(56,189,248,0.3)}
.thread-files {display:flex;flex-wrap:wrap;gap:6px}.thread-files button {border:1px solid var(--line);border-radius:7px;padding:5px 9px;font-size:12px;overflow-wrap:anywhere}
.child-sessions{display:flex;flex-wrap:wrap;gap:3px 10px}.child-link{display:inline-flex;align-items:center;gap:5px;max-width:100%;min-width:0;padding:3px 5px;background:none;border:0;border-radius:6px;color:var(--ink);font:inherit;font-size:12px;text-align:start;cursor:pointer}.child-link:not(:disabled):hover{background:var(--surface-hover)}.child-link:disabled{cursor:default}.child-link span:not(.agent-portrait){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.child-link small,.thread-heading small{color:var(--muted);flex:none}
</style>
