<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  files: string[]
  selected: string | null
}>()

const emit = defineEmits<{
  select: [file: string]
}>()

interface TreeNode {
  name: string
  path: string
  children: TreeNode[]
  isFile: boolean
}

const tree = computed(() => {
  const root: TreeNode[] = []
  for (const filePath of props.files) {
    const parts = filePath.split('/')
    let current = root
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]!
      const existing = current.find(n => n.name === part)
      if (existing) {
        current = existing.children
      } else {
        const node: TreeNode = {
          name: part,
          path: parts.slice(0, i + 1).join('/'),
          children: [],
          isFile: i === parts.length - 1,
        }
        current.push(node)
        current = node.children
      }
    }
  }
  return root
})
</script>

<template>
  <div class="file-tree">
    <div class="tree-header">文件列表</div>
    <div class="tree-body">
      <template v-for="node in tree" :key="node.path">
        <div
          v-if="node.isFile"
          class="tree-item file"
          :class="{ active: selected === node.path }"
          @click="emit('select', node.path)"
        >
          <span class="icon">📄</span>
          <span>{{ node.name }}</span>
        </div>
        <div v-else class="tree-folder">
          <div class="tree-item folder">
            <span class="icon">📁</span>
            <span>{{ node.name }}</span>
          </div>
          <div class="tree-children">
            <template v-for="child in node.children" :key="child.path">
              <div
                v-if="child.isFile"
                class="tree-item file nested"
                :class="{ active: selected === child.path }"
                @click="emit('select', child.path)"
              >
                <span class="icon">📄</span>
                <span>{{ child.name }}</span>
              </div>
            </template>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.file-tree {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.tree-header {
  padding: 10px 14px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--color-text-secondary);
  border-bottom: 1px solid var(--color-border);
}

.tree-body {
  padding: 6px 0;
  overflow-y: auto;
  flex: 1;
}

.tree-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.1s;
}

.tree-item:hover {
  background: rgba(67, 97, 238, 0.06);
}

.tree-item.active {
  background: rgba(67, 97, 238, 0.12);
  font-weight: 500;
}

.tree-item.nested {
  padding-left: 32px;
}

.icon {
  font-size: 14px;
  flex-shrink: 0;
}

.tree-folder {
  display: flex;
  flex-direction: column;
}

.tree-children {
  display: flex;
  flex-direction: column;
}
</style>
