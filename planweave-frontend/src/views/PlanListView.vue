<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useApi, type PlanInfo } from '../composables/useApi'

const { getPlans, loading, error } = useApi()
const plans = ref<PlanInfo[]>([])

onMounted(async () => {
  plans.value = await getPlans()
})
</script>

<template>
  <div class="plan-list-page">
    <header class="page-header">
      <h1>PlanWeave</h1>
      <p class="subtitle">AI与人工协同的计划审查工具</p>
    </header>

    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="plans.length === 0" class="empty">
      <p>暂无已注册的计划。</p>
      <p class="hint">在计划目录中运行 <code>plan-weave start</code> 来注册计划。</p>
    </div>
    <div v-else class="plan-grid">
      <router-link
        v-for="plan in plans"
        :key="plan.id"
        :to="`/${plan.id}`"
        class="plan-card"
      >
        <div class="plan-card-name">{{ plan.id }}</div>
        <div class="plan-card-meta">{{ plan.files.length }} 个文件</div>
        <div class="plan-card-dir">{{ plan.dir }}</div>
      </router-link>
    </div>
  </div>
</template>

<style scoped>
.plan-list-page {
  max-width: 900px;
  margin: 0 auto;
  padding: 48px 24px;
}

.page-header {
  margin-bottom: 32px;
}

.page-header h1 {
  font-size: 28px;
  font-weight: 700;
  margin-bottom: 4px;
}

.subtitle {
  color: var(--color-text-secondary);
  font-size: 15px;
}

.loading, .error, .empty {
  text-align: center;
  padding: 48px 0;
  color: var(--color-text-secondary);
}

.empty code {
  background: var(--color-surface);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 13px;
}

.hint {
  margin-top: 8px;
  font-size: 14px;
}

.plan-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}

.plan-card {
  display: block;
  padding: 20px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-bg);
  transition: box-shadow 0.15s, border-color 0.15s;
}

.plan-card:hover {
  border-color: var(--color-primary);
  box-shadow: 0 2px 12px rgba(67, 97, 238, 0.1);
  text-decoration: none;
}

.plan-card-name {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 8px;
  word-break: break-all;
}

.plan-card-meta {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 4px;
}

.plan-card-dir {
  font-size: 12px;
  color: var(--color-text-secondary);
  opacity: 0.7;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
