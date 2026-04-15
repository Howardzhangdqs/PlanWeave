import { Command } from 'commander'
import * as path from 'node:path'
import * as fs from 'node:fs'
import {
  launchServerDetached,
  registerToRunningServer,
  stopRunningServer,
  readPidFile,
  isProcessAlive,
  runServer,
} from './server/launcher.js'
import { getDeltasForPlan, buildDeltaSummary } from './server/utils/delta.js'
import { createSnapshot, getWeaveDir } from './server/utils/snapshot.js'

const program = new Command()

program
  .name('plan-weave')
  .description(`PlanWeave - AI与人工协同的计划审查与Delta同步工具

工作流程:
  1. AI将Markdown格式的计划文件写入指定目录（如 .planweave/2026-04-14-plan）
  2. 在计划目录内运行 "plan-weave start" 启动本地Web服务
  3. 浏览器打开显示的地址，对计划进行审阅、编辑和批注
  4. 用户提交反馈后，AI运行 "plan-weave delta" 查看变更摘要
  5. AI基于变更重新生成计划，循环迭代直至确认归档

AI Agent使用指引:
  - 先运行 plan-weave --help 了解工具功能
  - 完成计划文件写入后，cd到计划目录并运行 plan-weave start
  - 将输出的URL提供给用户，让用户在浏览器中审阅
  - 用户审阅完成后，在计划目录运行 plan-weave delta 查看变更
  - 根据delta输出重新生成计划文件

目录结构约定:
  .planweave/
  └── 2026-04-14-project-plan/
      ├── .weave/            (版本快照与变更记录，自动创建)
      │   ├── deltas/
      │   └── versions/
      ├── 产品计划/
      │   ├── Q3_计划.md
      │   └── Q4_计划.md
      └── 项目总览.md`)

program
  .command('start')
  .description('启动PlanWeave服务并注册当前计划目录')
  .option('-p, --port <port>', '指定端口号', parseInt)
  .option('--host <host>', '指定主机地址')
  .action(async (options) => {
    const cwd = process.cwd()
    const planId = path.basename(cwd)

    if (!fs.existsSync(cwd)) {
      console.error('错误: 当前目录不存在。')
      process.exit(1)
    }

    const state = readPidFile()
    let port: number

    if (state && isProcessAlive(state.pid)) {
      port = state.port
      console.log(`服务器已在运行 (PID: ${state.pid}, 端口: ${port})`)
    } else {
      console.log(`正在启动 PlanWeave 服务...`)
      port = await launchServerDetached({ port: options.port, host: options.host })
      console.log(`服务已启动 (端口: ${port})`)
    }

    const weaveDir = getWeaveDir(cwd)
    if (!fs.existsSync(weaveDir)) {
      fs.mkdirSync(weaveDir, { recursive: true })
    }

    try {
      createSnapshot(cwd, 'start')
      console.log('  📸 已创建初始版本快照。')
    } catch (err: any) {
      console.warn('  ⚠ 创建快照失败:', err.message)
    }

    const ok = await registerToRunningServer(planId, cwd, port)
    if (ok) {
      console.log(`\n  ✓ 计划已注册: ${planId}`)
      console.log(`  📂 目录: ${cwd}`)
      console.log(`  🌐 访问: http://localhost:${port}/${planId}\n`)
    } else {
      console.error('注册计划失败，请检查服务器状态。')
      process.exit(1)
    }
  })

program
  .command('stop')
  .description('停止正在运行的PlanWeave服务')
  .action(async () => {
    await stopRunningServer()
  })

program
  .command('delta')
  .description('读取当前计划目录的变更记录并输出自然语言摘要')
  .action(() => {
    const cwd = process.cwd()

    try {
      createSnapshot(cwd, 'delta')
    } catch { /* ignore */ }

    const deltas = getDeltasForPlan(cwd)
    if (deltas.length === 0) {
      console.log('暂无审阅记录。')
      return
    }

    const summary = buildDeltaSummary(deltas)
    console.log(summary)
  })

program
  .command('_serve', { hidden: true })
  .description('内部命令：以后台服务模式运行')
  .option('-p, --port <port>', '端口号', parseInt)
  .option('--host <host>', '主机地址')
  .action(async (options) => {
    const port = options.port || 3216
    const host = options.host || 'localhost'
    await runServer(port, host)
    process.title = 'plan-weave-server'
  })

program.parse()
